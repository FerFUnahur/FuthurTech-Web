import { useState } from 'react'
import { Button, Card } from 'react-bootstrap'
import { pesos } from '../utils/pedidos'

function Fila({ etiqueta, valor, copiable }) {
  const [copiado, setCopiado] = useState(false)
  if (!valor) return null

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(valor)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 1500)
    } catch { /* el navegador no dejó copiar */ }
  }

  return (
    <div className="d-flex justify-content-between align-items-center py-2 border-bottom gap-2">
      <span className="text-muted">{etiqueta}</span>
      <span className="d-flex align-items-center gap-2 text-end">
        <span className="fw-semibold text-break">{valor}</span>
        {copiable && (
          <Button size="sm" variant="outline-secondary" onClick={copiar} aria-label={`Copiar ${etiqueta}`}>
            <i className={`bi ${copiado ? 'bi-check-lg' : 'bi-clipboard'}`}></i>
          </Button>
        )}
      </span>
    </div>
  )
}

// Muestra la cuenta para transferir y el total de un pedido
function DatosTransferencia({ datos, pedidoId, total }) {
  return (
    <Card className="border-0 shadow-sm text-start">
      <Card.Body className="p-4">
        <h5 className="fw-bold mb-3"><i className="bi bi-bank me-2 text-verde"></i>Datos para transferir</h5>
        <Fila etiqueta="Total a transferir" valor={pesos(total)} />
        <Fila etiqueta="Titular" valor={datos.titular} />
        <Fila etiqueta="CUIT" valor={datos.cuit} copiable />
        <Fila etiqueta="Banco" valor={datos.banco} />
        <Fila etiqueta="CBU" valor={datos.cbu} copiable />
        <Fila etiqueta="Alias" valor={datos.alias} copiable />
        <p className="small text-muted mt-3 mb-0">
          Cuando hagas la transferencia, mandanos el comprobante respondiendo el mail que te enviamos e indicá el
          pedido <strong>#{pedidoId}</strong>. Apenas la confirmemos, te avisamos y coordinamos la entrega.
        </p>
      </Card.Body>
    </Card>
  )
}

export default DatosTransferencia