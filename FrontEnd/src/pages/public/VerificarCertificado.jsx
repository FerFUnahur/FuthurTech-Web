import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Container, Card, Form, Button, Alert, Spinner } from 'react-bootstrap'
import api from '../../services/api'

function VerificarCertificado() {
  const { code: codigoUrl } = useParams()
  const navigate = useNavigate()
  const [codigo, setCodigo] = useState(codigoUrl || '')
  const [resultado, setResultado] = useState(null)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)

  useEffect(() => {
    if (!codigoUrl) return
    setCargando(true)
    setError('')
    setResultado(null)
    api.get(`/certificates/verify/${encodeURIComponent(codigoUrl)}`)
      .then(res => setResultado(res.data))
      .catch(err => setError(err.response?.data?.error || 'No se pudo verificar el certificado'))
      .finally(() => setCargando(false))
  }, [codigoUrl])

  const handleSubmit = (e) => {
    e.preventDefault()
    const limpio = codigo.trim().toUpperCase()
    if (limpio) navigate(`/verificar/${encodeURIComponent(limpio)}`)
  }

  return (
    <Container className="py-5" style={{ maxWidth: 640 }}>
      <h1 className="fw-bold mb-2">
        <i className="bi bi-patch-check me-2 text-verde"></i>Verificar certificado
      </h1>
      <p className="text-muted mb-4">Ingresá el código que figura en el certificado para comprobar que es válido.</p>

      <Form onSubmit={handleSubmit} className="d-flex gap-2 mb-4">
        <Form.Control
          value={codigo}
          onChange={e => setCodigo(e.target.value)}
          placeholder="Ej: 3F9A21BC"
          maxLength={40}
          aria-label="Código del certificado"
        />
        <Button type="submit" className="btn-verde px-4" disabled={!codigo.trim()}>Verificar</Button>
      </Form>

      {cargando && <div className="text-center py-3"><Spinner animation="border" /></div>}

      {error && (
        <Alert variant="danger" className="d-flex align-items-center">
          <i className="bi bi-x-circle-fill me-2"></i>{error}
        </Alert>
      )}

      {resultado && (
        <Card className="border-0 shadow-sm">
          <Card.Body className="p-4">
            <div className="d-flex align-items-center mb-3 text-success fw-bold">
              <i className="bi bi-check-circle-fill fs-4 me-2"></i>Certificado válido
            </div>
            <p className="mb-1 text-muted small">Otorgado a</p>
            <h4 className="fw-bold">{resultado.name}</h4>
            <p className="mb-1 text-muted small mt-3">Por completar el curso</p>
            <h5 className="fw-bold text-azul">{resultado.course}</h5>
            <p className="mb-0 text-muted small mt-3">
              Emitido el {new Date(resultado.issuedAt).toLocaleDateString('es-AR')} · Código <code>{resultado.code}</code>
            </p>
          </Card.Body>
        </Card>
      )}
    </Container>
  )
}

export default VerificarCertificado