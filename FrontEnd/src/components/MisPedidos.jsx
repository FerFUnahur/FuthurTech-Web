import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Alert, Badge, Button, Card, Modal, Spinner, Table } from 'react-bootstrap'
import api from '../services/api'
import { useCart } from '../context/CartContext'
import { ESTADOS_PEDIDO, METODOS_PAGO, borrarPedidoEnCurso, descargarComprobante } from '../utils/pedidos'
import DatosTransferencia from './DatosTransferencia'

function MisPedidos() {
  const [pedidos, setPedidos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [aviso, setAviso] = useState('')
  const [searchParams, setSearchParams] = useSearchParams()
  const { clearCart } = useCart()
  const [transferencia, setTransferencia] = useState(null) 

  const verDatosTransferencia = (pedido) => {
    api.get(`/orders/${pedido.id}/transfer-info`)
      .then(res => setTransferencia(res.data))
      .catch(() => setTransferencia(null))
  }

  useEffect(() => {
    const pedido = searchParams.get('pedido')
    if (searchParams.get('pago') === 'aprobado' && pedido) {
      borrarPedidoEnCurso()
      clearCart()
      setAviso(`¡Gracias por tu compra! Recibimos el pago del pedido #${pedido}. Te vamos a escribir para coordinar la entrega.`)
      setSearchParams({}, { replace: true })
    }

    api.get('/orders')
      .then(res => setPedidos(res.data))
      .catch(() => setPedidos([]))
      .finally(() => setCargando(false))
  }, [])

  return (
    <>
      {aviso && (
        <Alert variant="success" dismissible onClose={() => setAviso('')} className="d-flex align-items-center">
          <i className="bi bi-check-circle-fill me-2"></i>{aviso}
        </Alert>
      )}

      <h4 className="fw-bold mb-3">Mis Pedidos</h4>
      {cargando ? (
        <div className="text-center py-3"><Spinner animation="border" variant="primary" /></div>
      ) : pedidos.length === 0 ? (
        <p className="text-muted mb-4">Todavía no hiciste ningún pedido.</p>
      ) : (
        <Card className="border-0 shadow-sm mb-4">
          <Table responsive className="align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Pedido</th>
                <th>Fecha</th>
                <th>Productos</th>
                <th>Total</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {pedidos.map(p => {
                const estado = ESTADOS_PEDIDO[p.status] || { texto: p.status, color: 'secondary' }
                return (
                  <tr key={p.id}>
                    <td className="fw-semibold">#{p.id}</td>
                    <td className="small">{new Date(p.createdAt).toLocaleDateString('es-AR')}</td>
                    <td className="small">
                      {p.OrderItems?.map(item => <div key={item.id}>{item.Product?.name} x{item.quantity}</div>)}
                    </td>
                    <td className="fw-bold">${Number(p.total).toLocaleString('es-AR')}</td>
                    <td>
                      <Badge bg={estado.color} text={estado.color === 'warning' ? 'dark' : undefined}>{estado.texto}</Badge>
                      <div className="small text-muted mt-1">{METODOS_PAGO[p.paymentMethod] || ''}</div>
                      {['pagado', 'enviado', 'entregado'].includes(p.status) && (
                        <Button size="sm" variant="link" className="p-0 d-block" onClick={() => descargarComprobante(api, p.id).catch(() => {})}>
                          <i className="bi bi-file-earmark-pdf me-1"></i>Comprobante
                        </Button>
                      )}                      
                      {p.paymentMethod === 'transferencia' && p.status === 'pendiente' && (
                        <Button size="sm" variant="link" className="p-0" onClick={() => verDatosTransferencia(p)}>
                          Ver datos para transferir
                        </Button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </Table>
        </Card>
      )}

      <Modal show={!!transferencia} onHide={() => setTransferencia(null)}>
        <Modal.Header closeButton><Modal.Title>Pedido #{transferencia?.orderId}</Modal.Title></Modal.Header>
        <Modal.Body>
          {transferencia && <DatosTransferencia datos={transferencia} pedidoId={transferencia.orderId} total={transferencia.total} />}
        </Modal.Body>
      </Modal>
    </>
  )
}

export default MisPedidos