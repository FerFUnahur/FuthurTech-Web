import { CONTACTO, RETIRO } from '../config/sitio'

// Tarjeta destacada con el punto de retiro y el botón de WhatsApp
function AvisoRetiro({ pedidoId = null, className = '' }) {
  const mensaje = pedidoId
    ? `¡Hola! Quiero coordinar el retiro de mi pedido #${pedidoId}.`
    : '¡Hola! Quiero coordinar el retiro de mi pedido.'
  const whatsapp = `https://wa.me/${CONTACTO.whatsapp}?text=${encodeURIComponent(mensaje)}`

  return (
    <div className={`aviso-retiro ${className}`}>
      <div className="d-flex align-items-start gap-3">
        <div className="aviso-retiro-icono"><i className="bi bi-shop"></i></div>
        <div className="flex-grow-1">
          <h5 className="fw-bold mb-1">Retirás tu pedido en Hurlingham</h5>
          <p className="text-muted small mb-3">Por ahora no hacemos envíos a domicilio.</p>

          <div className="d-flex flex-column gap-2 mb-3">
            <a href={RETIRO.mapa} target="_blank" rel="noopener noreferrer" className="text-reset text-decoration-none">
              <i className="bi bi-geo-alt-fill text-verde me-2"></i>
              <strong>{RETIRO.direccion}</strong>, {RETIRO.localidad}
              <span className="small text-azul ms-2">Ver mapa</span>
            </a>
            <div>
              <i className="bi bi-clock-fill text-verde me-2"></i>
              {RETIRO.horario}
            </div>
          </div>

          <div className="d-flex align-items-center gap-3 flex-wrap">
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn btn-success fw-semibold">
              <i className="bi bi-whatsapp me-2"></i>Coordiná el retiro: {CONTACTO.telefono}
            </a>
            <span className="small text-muted">
              {pedidoId ? 'Escribinos con tu número de pedido.' : 'Después de comprar, escribinos para avisarnos cuándo pasás.'}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default AvisoRetiro
