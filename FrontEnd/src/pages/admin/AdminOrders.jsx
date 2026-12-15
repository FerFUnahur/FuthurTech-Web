import { useState, useEffect } from 'react'
import { Table, Button, Badge, Spinner, Form, Modal } from 'react-bootstrap'
import api from '../../services/api'
import TablePagination from '../../components/TablePagination'
import { useToast } from '../../context/ToastContext'
import { ESTADOS_PEDIDO, METODOS_PAGO, pesos } from '../../utils/pedidos'

const ROWS_PER_PAGE = 10

function Dato({ etiqueta, valor }) {
  if (!valor) return null
  return (
    <div className="d-flex mb-1">
      <span className="text-muted me-2" style={{ minWidth: 110 }}>{etiqueta}</span>
      <span className="fw-semibold">{valor}</span>
    </div>
  )
}

function AdminOrders() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [filtro, setFiltro] = useState('')
  const [detalle, setDetalle] = useState(null)
  const { success, error: toastError } = useToast()

  const loadOrders = () => {
    api.get('/orders').then(res => setOrders(res.data)).catch(() => {
      toastError('Error al cargar los pedidos')
    }).finally(() => setLoading(false))
  }

  useEffect(() => { loadOrders() }, [])

  const updateStatus = async (order, status) => {
    if (status === order.status) return
    const texto = ESTADOS_PEDIDO[status]?.texto || status
    const aviso = status === 'pagado' && order.status === 'pendiente'
      ? '\n\nSe va a descontar el stock y se le va a avisar al cliente por mail.'
      : ''
    if (!confirm(`¿Cambiar el pedido #${order.id} a "${texto}"?${aviso}`)) return
    try {
      await api.put(`/orders/${order.id}/status`, { status })
      success('Estado actualizado correctamente')
      loadOrders()
    } catch (err) {
      toastError(err.response?.data?.error || 'Error al actualizar el estado')
    }
  }

  const filtrados = filtro ? orders.filter(o => o.status === filtro) : orders

  if (loading) return <div className="text-center py-5"><Spinner animation="border" /></div>

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
        <h4 className="fw-bold mb-0"><i className="bi bi-cart me-2"></i>Gestionar Pedidos</h4>
        <Form.Select style={{ maxWidth: 220 }} value={filtro} onChange={e => { setFiltro(e.target.value); setPage(1) }}>
          <option value="">Todos los estados</option>
          {Object.entries(ESTADOS_PEDIDO).map(([valor, e]) => <option key={valor} value={valor}>{e.texto}</option>)}
        </Form.Select>
      </div>

      {filtrados.length === 0 ? (
        <p className="text-muted">No hay pedidos para mostrar.</p>
      ) : (
      <>
        <Table responsive striped hover className="align-middle">
          <thead className="table-dark">
            <tr>
              <th>ID</th>
              <th>Cliente</th>
              <th>Items</th>
              <th>Total</th>
              <th>Entrega</th>
              <th>Estado</th>
              <th>Fecha</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtrados.slice((page - 1) * ROWS_PER_PAGE, page * ROWS_PER_PAGE).map(o => {
              const estado = ESTADOS_PEDIDO[o.status] || { texto: o.status, color: 'secondary' }
              return (
                <tr key={o.id}>
                  <td>#{o.id}</td>
                  <td>
                    <div className="fw-semibold">{o.User?.name || `Usuario ${o.userId}`}</div>
                    <div className="small text-muted">{o.User?.email}</div>
                  </td>
                  <td>
                    {o.OrderItems?.map(item => (
                      <div key={item.id} className="small">{item.Product?.name} x{item.quantity}</div>
                    ))}
                  </td>
                  <td>
                    <div className="fw-bold">{pesos(o.total)}</div>
                    <div className="small text-muted">
                      {METODOS_PAGO[o.paymentMethod] || ''}{Number(o.discount) > 0 ? ` · -${pesos(o.discount)}` : '' }{o.discountCode ? ` (${o.discountCode})` : ''}
                    </div>
                  </td>
                  <td className="small">
                    {o.deliveryMethod === 'retiro' ? 'Retiro' : o.deliveryMethod === 'envio' ? `Envío · ${o.city}` : '-'}
                  </td>
                  <td>
                    <Form.Select size="sm" value={o.status} onChange={e => updateStatus(o, e.target.value)}
                      className={`border-${estado.color}`} style={{ minWidth: 150 }} aria-label={`Estado del pedido ${o.id}`}>
                      {Object.entries(ESTADOS_PEDIDO).map(([valor, e]) => <option key={valor} value={valor}>{e.texto}</option>)}
                    </Form.Select>
                  </td>
                  <td className="small">{new Date(o.createdAt).toLocaleDateString('es-AR')}</td>
                  <td>
                    <Button variant="outline-primary" size="sm" onClick={() => setDetalle(o)} aria-label={`Ver pedido ${o.id}`}>
                      <i className="bi bi-eye"></i>
                    </Button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </Table>
        <TablePagination
          currentPage={page}
          totalPages={Math.ceil(filtrados.length / ROWS_PER_PAGE)}
          onPageChange={setPage}
        />
      </>
      )}

      <Modal show={!!detalle} onHide={() => setDetalle(null)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Pedido #{detalle?.id}</Modal.Title>
        </Modal.Header>
        {detalle && (
          <Modal.Body>
            <Badge bg={(ESTADOS_PEDIDO[detalle.status] || {}).color || 'secondary'} className="mb-3">
              {(ESTADOS_PEDIDO[detalle.status] || {}).texto || detalle.status}
            </Badge>

            <h6 className="fw-bold">Cliente</h6>
            <Dato etiqueta="Nombre" valor={detalle.User?.name} />
            <Dato etiqueta="Email" valor={detalle.User?.email} />
                        <h6 className="fw-bold mt-3">Facturación</h6>
            {detalle.billingName ? (
              <>
                <Dato etiqueta="Facturar a" valor={detalle.billingName} />
                <Dato etiqueta={detalle.billingDocType} valor={detalle.billingDocNumber} />
                <Dato etiqueta="Condición IVA" valor={CONDICIONES_IVA[detalle.billingTaxCondition] || detalle.billingTaxCondition} />
                <Dato etiqueta="Domicilio" valor={`${detalle.billingAddress}, ${detalle.billingCity}, ${detalle.billingProvince} (${detalle.billingPostalCode})`} />
                <Dato etiqueta="Mail factura" valor={detalle.billingEmail} />
              </>
            ) : (
              <p className="text-muted small">Este pedido no tiene datos de facturación.</p>
            )}

            <h6 className="fw-bold mt-3">Entrega</h6>
            {detalle.deliveryMethod ? (
              <>
                <Dato etiqueta="Modalidad" valor={detalle.deliveryMethod === 'retiro' ? 'Retiro en Hurlingham' : 'Envío a domicilio'} />
                <Dato etiqueta="Recibe" valor={detalle.recipientName} />
                <Dato etiqueta="Teléfono" valor={detalle.phone} />
                <Dato etiqueta="DNI" valor={detalle.dni} />
                <Dato etiqueta="Dirección" valor={detalle.address} />
                <Dato etiqueta="Localidad" valor={detalle.city && `${detalle.city}, ${detalle.province} (${detalle.postalCode})`} />
                <Dato etiqueta="Indicaciones" valor={detalle.notes} />
              </>
            ) : (
              <p className="text-muted small">Este pedido no tiene datos de entrega.</p>
            )}

            <h6 className="fw-bold mt-3">Productos</h6>
            <Table size="sm" className="mb-2">
              <tbody>
                {detalle.OrderItems?.map(item => (
                  <tr key={item.id}>
                    <td>{item.Product?.name}</td>
                    <td className="text-end">x{item.quantity}</td>
                    <td className="text-end">${(item.price * item.quantity).toLocaleString('es-AR')}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
            {Number(detalle.discount) > 0 && (
              <div className="text-end text-muted">
                Subtotal: {pesos(detalle.subtotal)} · {detalle.discountCode ? `Cupón ${detalle.discountCode}` : 'Descuento por transferencia'}: -{pesos(detalle.discount)}
              </div>
            )}
            <div className="text-end fw-bold fs-5">Total: {pesos(detalle.total)}</div>

            <h6 className="fw-bold mt-3">Pago</h6>
            <Dato etiqueta="Forma de pago" valor={METODOS_PAGO[detalle.paymentMethod]} />
            <Dato etiqueta="ID de pago" valor={detalle.paymentId} />
            <Dato etiqueta="Pagado el" valor={detalle.paidAt && new Date(detalle.paidAt).toLocaleString('es-AR')} />
            <Dato etiqueta="Creado el" valor={new Date(detalle.createdAt).toLocaleString('es-AR')} />
          </Modal.Body>
        )}
        <Modal.Footer>
          {detalle && ['pagado', 'enviado', 'entregado'].includes(detalle.status) && (
            <Button variant="outline-primary" onClick={() => descargarComprobante(api, detalle.id).catch(() => toastError('No se pudo descargar el comprobante'))}>
              <i className="bi bi-file-earmark-pdf me-2"></i>Comprobante PDF
            </Button>
          )}
          <Button variant="secondary" onClick={() => setDetalle(null)}>Cerrar</Button>
        </Modal.Footer>
      </Modal>
    </div>
  )
}

export default AdminOrders