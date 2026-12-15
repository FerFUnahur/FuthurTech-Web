import { useState } from 'react'
import { Carousel } from 'react-bootstrap'

// Carrusel de fotos del producto con miniaturas debajo
function GaleriaProducto({ fotos = [], nombre = '' }) {
  const [activa, setActiva] = useState(0)

  if (fotos.length === 0) {
    return (
      <div className="card-img-top-placeholder rounded-3" style={{ height: 350 }}>
        <i className="bi bi-cpu" style={{ fontSize: '5rem' }}></i>
      </div>
    )
  }

  return (
    <div>
      <Carousel
        activeIndex={activa}
        onSelect={setActiva}
        interval={null}
        indicators={fotos.length > 1}
        controls={fotos.length > 1}
        variant="dark"
        className="galeria-producto rounded-3 overflow-hidden"
      >
        {fotos.map((foto, i) => (
          <Carousel.Item key={foto.id}>
            <img src={foto.url} alt={`${nombre} - foto ${i + 1}`} className="galeria-producto-foto" />
          </Carousel.Item>
        ))}
      </Carousel>

      {fotos.length > 1 && (
        <div className="d-flex gap-2 mt-2 flex-wrap">
          {fotos.map((foto, i) => (
            <button key={foto.id} type="button" onClick={() => setActiva(i)}
              className={`galeria-miniatura ${i === activa ? 'activa' : ''}`}
              aria-label={`Ver foto ${i + 1}`}>
              <img src={foto.url} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default GaleriaProducto
