import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Container, Button, Table, Form, Card, Row, Col, Alert } from 'react-bootstrap'
import { useAuth } from '../../context/AuthContext'
import { useCart } from '../../context/CartContext'
import { useToast } from '../../context/ToastContext'
import api from '../../services/api'
import { useState, useEffect } from 'react'
import { PROVINCIAS, CONDICIONES_IVA, guardarPedidoEnCurso, leerPedidoEnCurso, borrarPedidoEnCurso, pesos } from '../../utils/pedidos'
import DatosTransferencia from '../../components/DatosTransferencia'
import AvisoRetiro from '../../components/AvisoRetiro'

const ENVIO_VACIO = {
  deliveryMethod: 'retiro', recipientName: '', phone: '', dni: '',
  address: '', city: '', province: '', postalCode: '', notes: '',
}

const FACTURACION_VACIA = {
  name: '', phone: '', docType: 'DNI', docNumber: '', taxCondition: 'consumidor_final',
  address: '', city: '', province: '', postalCode: '', email: '',
}

// Dígito verificador de CUIT/CUIL (misma cuenta que el backend)
function cuitValido(n) {
  if (!/^\d{11}$/.test(n)) return false
  const pesosCuit = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
  let digito = 11 - (pesosCuit.reduce((t, p, i) => t + p * Number(n[i]), 0) % 11)
  if (digito === 11) digito = 0
  if (digito === 10) digito = 9
  return digito === Number(n[10])
}

// Mismas reglas que el backend, para avisar antes de enviar
function validarFacturacion(f) {
  if (f.name.trim().length < 3) return 'Ingresá el nombre y apellido (o la razón social) para la factura'
  if (!/^\+?\d{8,15}$/.test(f.phone.replace(/[^\d+]/g, ''))) return 'Ingresá un teléfono válido, con código de área'
  const numero = f.docNumber.replace(/\D/g, '')
  if (f.docType === 'DNI' && !/^\d{7,8}$/.test(numero)) return 'Ingresá un DNI válido (7 u 8 números)'
  if (f.docType !== 'DNI' && !cuitValido(numero)) return `Ingresá un ${f.docType} válido (11 números)`
  if (f.taxCondition !== 'consumidor_final' && f.docType !== 'CUIT') return 'Para esa condición frente al IVA, ingresá el CUIT'
  if (f.address.trim().length < 5) return 'Ingresá el domicilio de facturación (calle y número)'
  if (f.city.trim().length < 2) return 'Ingresá la localidad de facturación'
  if (!f.province) return 'Elegí la provincia de facturación'
  if (!/^[A-Z]?\d{4}[A-Z]{0,3}$/.test(f.postalCode.toUpperCase().replace(/\s/g, ''))) return 'Ingresá un código postal válido (ej: 1686)'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return 'Ingresá un correo válido para enviarte la factura'
  return ''
}

function validarEnvio(e) {
  if (e.recipientName.trim().length < 3) return 'Ingresá el nombre y apellido de quien recibe'
  if (!/^\+?\d{8,15}$/.test(e.phone.replace(/[^\d+]/g, ''))) return 'Ingresá un teléfono válido, con código de área'
  if (!/^\d{7,8}$/.test(e.dni.replace(/\D/g, ''))) return 'Ingresá un DNI válido (7 u 8 números)'
  if (e.deliveryMethod === 'envio') {
    if (e.address.trim().length < 5) return 'Ingresá la dirección completa (calle, número, piso)'
    if (e.city.trim().length < 2) return 'Ingresá la localidad'
    if (!e.province) return 'Elegí una provincia'
    if (!/^[A-Z]?\d{4}[A-Z]{0,3}$/.test(e.postalCode.toUpperCase().replace(/\s/g, ''))) return 'Ingresá un código postal válido (ej: 1686)'
  }
  return ''
}

function Cart() {
  const { user } = useAuth()
  const { items, updateQuantity, removeItem, clearCart, total, count } = useCart()
  const { success, error: toastError, warning } = useToast()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [ordering, setOrdering] = useState(false)
  const [orderSuccess, setOrderSuccess] = useState(null) 
  const [envio, setEnvio] = useState({ ...ENVIO_VACIO, recipientName: user?.name || '', phone: user?.phone || '' })
  const [errorEnvio, setErrorEnvio] = useState('')
  const [facturacion, setFacturacion] = useState({ ...FACTURACION_VACIA, name: user?.name || '', phone: user?.phone || '', email: user?.email || '' })
  const [errorFacturacion, setErrorFacturacion] = useState('')
  const cambiarFacturacion = (campo) => (e) => setFacturacion({ ...facturacion, [campo]: e.target.value })

  // Si la sesión carga después, completa con los datos de la cuenta (sin pisar lo que ya escribió)
  useEffect(() => {
    if (!user) return
    setFacturacion(f => ({
      ...f,
      name: f.name || user.name || '',
      phone: f.phone || user.phone || '',
      email: f.email || user.email || '',
    }))
  }, [user])
  const [aviso, setAviso] = useState(null) 
  const [opciones, setOpciones] = useState({ envioADomicilio: false, sipago: true, transferencia: false, cuotasSinInteres: 0, descuentoTransferencia: 0 })
  const [metodoPago, setMetodoPago] = useState('sipago')
  const [pedidoTransferencia, setPedidoTransferencia] = useState(null) 

  const [codigoCupon, setCodigoCupon] = useState('')
  const [cupon, setCupon] = useState(null) // { codigo, porcentaje }
  const [errorCupon, setErrorCupon] = useState('')
  const [validandoCupon, setValidandoCupon] = useState(false)

  // Con transferencia se aplica el mayor: descuento por transferencia o cupón
  const porcentajeTransferencia = Math.max(opciones.descuentoTransferencia, cupon?.porcentaje || 0)
  const totalTransferencia = Math.round(total * (100 - porcentajeTransferencia)) / 100
  const montoDescuento = metodoPago === 'transferencia' ? Math.round((total - totalTransferencia) * 100) / 100 : 0
  const totalFinal = Math.round((total - montoDescuento) * 100) / 100
  const cuotas = opciones.cuotasSinInteres

  useEffect(() => {
    api.get('/orders/payment-options')
      .then(({ data }) => {
        setOpciones(data)
        if (!data.sipago && data.transferencia) setMetodoPago('transferencia')
      })
      .catch(() => { /* se queda con tarjeta */ })
  }, [])

  const cambiar = (campo) => (e) => setEnvio({ ...envio, [campo]: e.target.value })

  const aplicarCupon = async () => {
    const codigo = codigoCupon.trim()
    if (!codigo) return
    setValidandoCupon(true)
    setErrorCupon('')
    try {
      const { data } = await api.get(`/orders/coupon/${encodeURIComponent(codigo)}`)
      setCupon(data)
      setCodigoCupon(data.codigo)
    } catch {
      setCupon(null)
      setErrorCupon('El cupón no es válido')
    } finally {
      setValidandoCupon(false)
    }
  }

  const quitarCupon = () => {
    setCupon(null)
    setCodigoCupon('')
    setErrorCupon('')
  }

  useEffect(() => {
    if (!user) return

    if (searchParams.get('pago') === 'rechazado') {
      borrarPedidoEnCurso()
      setAviso({ variante: 'danger', texto: 'El pago no se pudo completar y no se te cobró nada. Tu carrito sigue acá: podés intentarlo de nuevo.' })
      setSearchParams({}, { replace: true })
      return
    }

    const enCurso = leerPedidoEnCurso()
    if (!enCurso?.id) return

    api.get(`/orders/${enCurso.id}`)
      .then(({ data }) => {
        if (['pagado', 'enviado', 'entregado'].includes(data.status)) {
          borrarPedidoEnCurso()
          clearCart()
          setOrderSuccess(data.id)
        } else if (data.status === 'pendiente') {
          setAviso({
            variante: 'warning',
            texto: `Tenés un pago sin terminar para el pedido #${data.id}.`,
            pagoUrl: enCurso.paymentUrl,
          })
        } else if (data.status === 'revision') {
          borrarPedidoEnCurso()
          clearCart()
          setAviso({ variante: 'info', texto: `Recibimos tu pago del pedido #${data.id} y lo estamos revisando. Te vamos a escribir.` })
        } else {
          borrarPedidoEnCurso()
        }
      })
      .catch(() => borrarPedidoEnCurso())
  }, [user])

  const handleCheckout = async () => {
    if (!user) { navigate('/login'); return }
    if (user.role === 'admin') {
      warning('Los administradores no pueden realizar compras')
      return
    }
    // Sin envíos a domicilio no se piden datos de entrega: se retira en Hurlingham
    const problema = opciones.envioADomicilio ? validarEnvio(envio) : ''
    setErrorEnvio(problema)
    const problemaFacturacion = validarFacturacion(facturacion)
    setErrorFacturacion(problemaFacturacion)
    if (problema || problemaFacturacion) return

    setOrdering(true)
    try {
      const res = await api.post('/orders', {
        items: items.map(i => ({ productId: i.id, quantity: i.quantity })),
        shipping: opciones.envioADomicilio ? envio : { deliveryMethod: 'retiro', recipientName: facturacion.name.trim(), phone: facturacion.phone.trim() },
        billing: (({ phone, ...resto }) => resto)(facturacion),
        paymentMethod: metodoPago,
        ...(metodoPago === 'transferencia' && cupon ? { couponCode: cupon.codigo } : {}),
      })
      if (res.data.transferencia) {
        clearCart()
        setPedidoTransferencia({ id: res.data.id, total: res.data.total, datos: res.data.transferencia })
        return
      }
      if (res.data.paymentUrl) {
        // El carrito se vacía recién cuando el pago se confirma
        guardarPedidoEnCurso({ id: res.data.id, paymentUrl: res.data.paymentUrl })
        window.location.href = res.data.paymentUrl
        return
      }
      clearCart()
      setOrderSuccess(res.data.id)
      success('¡Pedido realizado con éxito!')
    } catch (err) {
      toastError(err?.response?.data?.error || 'Error al crear el pedido', 4000)
    } finally {
      setOrdering(false)
    }
  }

  if (pedidoTransferencia) {
    return (
      <Container className="py-5" style={{ maxWidth: 640 }}>
        <div className="text-center mb-4">
          <i className="bi bi-receipt text-verde" style={{ fontSize: '4rem' }}></i>
          <h3 className="fw-bold mt-3">¡Recibimos tu pedido #{pedidoTransferencia.id}!</h3>
          <p className="text-muted">Para confirmarlo, transferí el total a esta cuenta. También te mandamos estos datos por mail.</p>
        </div>
        <DatosTransferencia datos={pedidoTransferencia.datos} pedidoId={pedidoTransferencia.id} total={pedidoTransferencia.total} />
        <AvisoRetiro pedidoId={pedidoTransferencia.id} className="mt-4 text-start" />
        <div className="d-flex gap-2 justify-content-center mt-4">
          <Button as={Link} to="/dashboard" variant="outline-primary">Ver mis pedidos</Button>
          <Button as={Link} to="/productos" className="btn-verde">Seguir comprando</Button>
        </div>
      </Container>
    )
  }

  if (orderSuccess) {
    return (
      <Container className="py-5 text-center">
        <div className="py-5">
          <i className="bi bi-check-circle-fill text-verde" style={{ fontSize: '4rem' }}></i>
          <h3 className="fw-bold mt-3">¡Gracias por tu compra!</h3>
          <p className="text-muted">Recibimos tu pedido #{orderSuccess}.</p>
          <div className="mx-auto my-4 text-start" style={{ maxWidth: 640 }}><AvisoRetiro pedidoId={orderSuccess} /></div>
          <div className="d-flex gap-2 justify-content-center">
            <Button as={Link} to="/dashboard" variant="outline-primary">Ver mis pedidos</Button>
            <Button as={Link} to="/productos" className="btn-verde">Seguir comprando</Button>
          </div>
        </div>
      </Container>
    )
  }

  return (
    <Container className="py-5">
      <h2 className="section-title">Carrito de Compras {count > 0 && <span className="fs-5 text-muted">({count} items)</span>}</h2>

      {aviso && (
        <Alert variant={aviso.variante} dismissible onClose={() => setAviso(null)}>
          {aviso.texto}
          {aviso.pagoUrl && (
            <div className="mt-2 d-flex gap-2 flex-wrap">
              <Button size="sm" variant="warning" href={aviso.pagoUrl}>Continuar con el pago</Button>
              <Button size="sm" variant="outline-secondary" onClick={() => { borrarPedidoEnCurso(); setAviso(null) }}>
                Descartar y empezar de nuevo
              </Button>
            </div>
          )}
        </Alert>
      )}

      {items.length === 0 ? (
        <div className="text-center py-5">
          <i className="bi bi-cart3" style={{ fontSize: '4rem', color: '#ccc' }}></i>
          <p className="text-muted fs-5 mt-3">Tu carrito está vacío</p>
          <Button as={Link} to="/productos" className="btn-verde">Ver productos</Button>
        </div>
      ) : (
        <>
          <Table responsive className="align-middle">
            <thead className="table-light">
              <tr>
                <th>Producto</th>
                <th>Precio</th>
                <th>Cantidad</th>
                <th>Subtotal</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map(i => (
                <tr key={i.id}>
                  <td><span className="fw-semibold">{i.name}</span></td>
                  <td>${i.price.toLocaleString('es-AR')}</td>
                  <td style={{ width: 120 }}>
                    <Form.Control type="number" min={1} max={99} value={i.quantity} onChange={e => updateQuantity(i.id, Math.min(parseInt(e.target.value) || 1, 99))} />
                  </td>
                  <td className="fw-bold">${(i.price * i.quantity).toLocaleString('es-AR')}</td>
                  <td>
                    <Button variant="outline-danger" size="sm" onClick={() => removeItem(i.id)} aria-label={`Quitar ${i.name}`}>
                      <i className="bi bi-trash"></i>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>

          {user?.role !== 'admin' && !opciones.envioADomicilio && <AvisoRetiro className="mb-4" />}

          {user?.role !== 'admin' && opciones.envioADomicilio && (
            <Card className="border-0 shadow-sm mb-4">
              <Card.Body className="p-4">
                <h5 className="fw-bold mb-3"><i className="bi bi-truck me-2 text-verde"></i>Datos de entrega</h5>

                {opciones.envioADomicilio ? (
                  <div className="d-flex gap-4 mb-3 flex-wrap">
                    <Form.Check type="radio" id="entrega-retiro" name="entrega" label="Retiro en Hurlingham"
                      checked={envio.deliveryMethod === 'retiro'} onChange={() => setEnvio({ ...envio, deliveryMethod: 'retiro' })} />
                    <Form.Check type="radio" id="entrega-envio" name="entrega" label="Envío a domicilio"
                      checked={envio.deliveryMethod === 'envio'} onChange={() => setEnvio({ ...envio, deliveryMethod: 'envio' })} />
                  </div>
                ) : (
                  <Alert variant="info" className="py-2">
                    <i className="bi bi-shop me-2"></i>Por ahora los pedidos se <strong>retiran en Hurlingham</strong>. No hacemos envíos a domicilio.
                  </Alert>
                )}

                <Row className="g-3">
                  <Col md={6}>
                    <Form.Label>Nombre y apellido de quien recibe *</Form.Label>
                    <Form.Control value={envio.recipientName} onChange={cambiar('recipientName')} maxLength={100} autoComplete="name" />
                  </Col>
                  <Col md={3}>
                    <Form.Label>Teléfono *</Form.Label>
                    <Form.Control type="tel" value={envio.phone} onChange={cambiar('phone')} placeholder="11 5555-1234" maxLength={20} autoComplete="tel" />
                  </Col>
                  <Col md={3}>
                    <Form.Label>DNI *</Form.Label>
                    <Form.Control inputMode="numeric" value={envio.dni} onChange={cambiar('dni')} placeholder="Sin puntos" maxLength={10} />
                  </Col>

                  {envio.deliveryMethod === 'envio' && (
                    <>
                      <Col md={6}>
                        <Form.Label>Dirección *</Form.Label>
                        <Form.Control value={envio.address} onChange={cambiar('address')} placeholder="Calle, número, piso y depto." maxLength={200} autoComplete="street-address" />
                      </Col>
                      <Col md={6}>
                        <Form.Label>Localidad *</Form.Label>
                        <Form.Control value={envio.city} onChange={cambiar('city')} maxLength={100} autoComplete="address-level2" />
                      </Col>
                      <Col md={6}>
                        <Form.Label>Provincia *</Form.Label>
                        <Form.Select value={envio.province} onChange={cambiar('province')}>
                          <option value="">Elegí una provincia</option>
                          {PROVINCIAS.map(p => <option key={p} value={p}>{p}</option>)}
                        </Form.Select>
                      </Col>
                      <Col md={6}>
                        <Form.Label>Código postal *</Form.Label>
                        <Form.Control value={envio.postalCode} onChange={cambiar('postalCode')} placeholder="1686" maxLength={10} autoComplete="postal-code" />
                      </Col>
                    </>
                  )}

                  <Col xs={12}>
                    <Form.Label>Indicaciones (opcional)</Form.Label>
                    <Form.Control as="textarea" rows={2} value={envio.notes} onChange={cambiar('notes')} maxLength={500}
                      placeholder={envio.deliveryMethod === 'envio' ? 'Ej: tocar timbre B, horario de entrega...' : 'Ej: día y horario en que pensás retirar'} />
                  </Col>
                </Row>

                <p className="text-muted small mt-3 mb-0">
                  <i className="bi bi-info-circle me-1"></i>
                  {envio.deliveryMethod === 'envio'
                    ? 'El costo y la fecha de envío se coordinan después de la compra.'
                    : 'Te vamos a escribir para coordinar el día y horario de retiro.'}
                </p>
                {errorEnvio && <Alert variant="danger" className="mt-3 mb-0 py-2">{errorEnvio}</Alert>}
              </Card.Body>
            </Card>
          )}

          {user?.role !== 'admin' && (
            <Card className="border-0 shadow-sm mb-4">
              <Card.Body className="p-4">
                <h5 className="fw-bold mb-1"><i className="bi bi-receipt me-2 text-verde"></i>Datos de facturación</h5>
                <p className="text-muted small mb-3">Los usamos para emitir tu factura y enviártela por correo.</p>
                <Row className="g-3">
                  <Col md={6}>
                    <Form.Label>Nombre y apellido o razón social *</Form.Label>
                    <Form.Control value={facturacion.name} onChange={cambiarFacturacion('name')} maxLength={100} autoComplete="name" />
                  </Col>
                  <Col md={6}>
                    <Form.Label>Teléfono celular *</Form.Label>
                    <Form.Control type="tel" value={facturacion.phone} onChange={cambiarFacturacion('phone')}
                      placeholder="11 5555-1234" maxLength={20} autoComplete="tel" />
                  </Col>
                  <Col md={6}>
                    <Form.Label>Condición frente al IVA *</Form.Label>
                    <Form.Select value={facturacion.taxCondition} onChange={cambiarFacturacion('taxCondition')}>
                      {Object.entries(CONDICIONES_IVA).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
                    </Form.Select>
                  </Col>
                  <Col md={3}>
                    <Form.Label>Tipo de documento *</Form.Label>
                    <Form.Select value={facturacion.docType} onChange={cambiarFacturacion('docType')}>
                      <option value="DNI">DNI</option>
                      <option value="CUIT">CUIT</option>
                      <option value="CUIL">CUIL</option>
                    </Form.Select>
                  </Col>
                  <Col md={3}>
                    <Form.Label>Número *</Form.Label>
                    <Form.Control inputMode="numeric" value={facturacion.docNumber} onChange={cambiarFacturacion('docNumber')}
                      placeholder={facturacion.docType === 'DNI' ? 'Sin puntos' : 'Sin guiones'} maxLength={13} />
                  </Col>
                  <Col md={6}>
                    <Form.Label>Correo para recibir la factura *</Form.Label>
                    <Form.Control type="email" value={facturacion.email} onChange={cambiarFacturacion('email')} maxLength={150} autoComplete="email" />
                  </Col>
                  <Col md={6}>
                    <Form.Label>Domicilio (calle y número) *</Form.Label>
                    <Form.Control value={facturacion.address} onChange={cambiarFacturacion('address')} maxLength={200} autoComplete="street-address" />
                  </Col>
                  <Col md={6}>
                    <Form.Label>Localidad *</Form.Label>
                    <Form.Control value={facturacion.city} onChange={cambiarFacturacion('city')} maxLength={100} autoComplete="address-level2" />
                  </Col>
                  <Col md={6}>
                    <Form.Label>Provincia *</Form.Label>
                    <Form.Select value={facturacion.province} onChange={cambiarFacturacion('province')}>
                      <option value="">Elegí una provincia</option>
                      {PROVINCIAS.map(p => <option key={p} value={p}>{p}</option>)}
                    </Form.Select>
                  </Col>
                  <Col md={6}>
                    <Form.Label>Código postal *</Form.Label>
                    <Form.Control value={facturacion.postalCode} onChange={cambiarFacturacion('postalCode')} placeholder="1686" maxLength={10} autoComplete="postal-code" />
                  </Col>
                </Row>
                {errorFacturacion && <Alert variant="danger" className="mt-3 mb-0 py-2">{errorFacturacion}</Alert>}
              </Card.Body>
            </Card>
          )}

          {user?.role !== 'admin' && (
            <Card className="border-0 shadow-sm mb-4">
              <Card.Body className="p-4">
                <h5 className="fw-bold mb-3"><i className="bi bi-credit-card me-2 text-verde"></i>Forma de pago</h5>

                <Form.Check type="radio" id="pago-sipago" name="pago" className="mb-3"
                  checked={metodoPago === 'sipago'} onChange={() => setMetodoPago('sipago')}
                  label={
                    <span>
                      <span className="fw-semibold">Tarjeta de crédito o débito (SiPago)</span>
                      <span className="d-block small text-muted">
                        {pesos(total)}
                        {cuotas > 1 && <> · o <span className="text-verde fw-semibold">{cuotas} cuotas sin interés de {pesos(total / cuotas)}</span></>}
                      </span>
                    </span>
                  } />
                {opciones.transferencia && (
                  <Form.Check type="radio" id="pago-transferencia" name="pago"
                    checked={metodoPago === 'transferencia'} onChange={() => setMetodoPago('transferencia')}
                    label={
                      <span>
                        <span className="fw-semibold">Transferencia bancaria</span>
                        {porcentajeTransferencia > 0 && (
                          <span className="badge bg-success ms-2">{porcentajeTransferencia}% OFF</span>
                        )}
                        <span className="d-block small text-muted">{pesos(totalTransferencia)}</span>
                      </span>
                    } />
                )}

                {opciones.transferencia && metodoPago === 'transferencia' && (
                  <div className="mt-3 ms-4" style={{ maxWidth: 360 }}>
                    <Form.Label className="small fw-semibold mb-1">¿Tenés un cupón de descuento?</Form.Label>
                    {cupon ? (
                      <div className="d-flex align-items-center gap-2">
                        <span className="badge bg-success fs-6">
                          <i className="bi bi-tag-fill me-1"></i>{cupon.codigo} · {cupon.porcentaje}% OFF
                        </span>
                        <Button variant="link" size="sm" className="p-0" onClick={quitarCupon}>Quitar</Button>
                      </div>
                    ) : (
                      <div className="d-flex gap-2">
                        <Form.Control size="sm" placeholder="Ingresá el código" value={codigoCupon}
                          isInvalid={Boolean(errorCupon)}
                          onChange={(e) => { setCodigoCupon(e.target.value); setErrorCupon('') }}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); aplicarCupon() } }} />
                        <Button size="sm" variant="outline-success" onClick={aplicarCupon} disabled={validandoCupon || !codigoCupon.trim()}>
                          {validandoCupon ? '...' : 'Aplicar'}
                        </Button>
                      </div>
                    )}
                    {errorCupon && <div className="small text-danger mt-1">{errorCupon}</div>}
                    {cupon && cupon.porcentaje <= opciones.descuentoTransferencia && (
                      <div className="small text-muted mt-1">
                        Ya tenés {opciones.descuentoTransferencia}% OFF por transferencia; los descuentos no se suman.
                      </div>
                    )}
                    {!cupon && (
                      <div className="small text-muted mt-1">
                        Válido solo pagando por transferencia.
                        {opciones.descuentoTransferencia > 0 && ' No se suma al descuento por transferencia: se aplica el mayor.'}
                      </div>
                    )}
                  </div>
                )}
              </Card.Body>
            </Card>
          )}

          <div className="d-flex justify-content-between align-items-center border-top pt-3">
            <Button variant="outline-secondary" onClick={clearCart}>Vaciar carrito</Button>
            <div className="text-end">
              {montoDescuento > 0 && (
                <>
                  <div className="text-muted">Subtotal: {pesos(total)}</div>
                  <div className="text-verde fw-semibold">{cupon && cupon.porcentaje > opciones.descuentoTransferencia ? `Cupón ${cupon.codigo}` : 'Descuento por transferencia'} ({porcentajeTransferencia}%): -{pesos(montoDescuento)}</div>
                </>
              )}
              <h4 className="fw-bold text-azul mb-1">Total: {pesos(totalFinal)}</h4>
              {metodoPago === 'sipago' && cuotas > 1 && (
                <div className="small text-muted mb-2">o {cuotas} cuotas sin interés de {pesos(totalFinal / cuotas)}</div>
              )}
              {user?.role === 'admin' ? (
                <Button className="btn-lg" disabled style={{ backgroundColor: '#ccc', color: '#666' }}>
                  <i className="bi bi-ban me-2"></i>Admin no puede comprar
                </Button>
              ) : (
                <Button className="btn-verde btn-lg" onClick={handleCheckout} disabled={ordering}>
                  {ordering ? 'Procesando...' : metodoPago === 'transferencia' ? 'Confirmar pedido' : 'Ir a pagar'}
                </Button>
              )}
            </div>
          </div>
        </>
      )}
    </Container>
  )
}

export default Cart