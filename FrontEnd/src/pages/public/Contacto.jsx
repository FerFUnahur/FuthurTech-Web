import { useState } from 'react'
import { Container, Row, Col, Form, Button, Alert, Spinner } from 'react-bootstrap'
import api from '../../services/api'

const EMPTY_FORM = { name: '', email: '', topic: '', message: '' }

function Contacto() {
  const [form, setForm] = useState(EMPTY_FORM)
  const [sent, setSent] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const handleChange = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSending(true)
    try {
      await api.post('/contact', form)
      setSent(true)
      setForm(EMPTY_FORM)
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo enviar el mensaje. Probá de nuevo.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Container className="py-5">
      <h2 className="section-title">Contacto</h2>
      <Row className="g-5">
        <Col lg={7}>
          {sent ? (
            <Alert variant="success">¡Mensaje enviado con éxito! Te responderemos a la brevedad.</Alert>
          ) : (
            <Form onSubmit={handleSubmit}>
              {error && <Alert variant="danger">{error}</Alert>}
              <Row>
                <Col md={6} className="mb-3">
                  <Form.Label>Nombre completo</Form.Label>
                  <Form.Control type="text" required maxLength={100} placeholder="Tu nombre"
                    value={form.name} onChange={handleChange('name')} />
                </Col>
                <Col md={6} className="mb-3">
                  <Form.Label>Email</Form.Label>
                  <Form.Control type="email" required placeholder="tu@email.com"
                    value={form.email} onChange={handleChange('email')} />
                </Col>
              </Row>
              <Form.Group className="mb-3">
                <Form.Label>¿Sobre qué querés consultar?</Form.Label>
                <Form.Select required value={form.topic} onChange={handleChange('topic')}>
                  <option value="">Seleccioná una opción</option>
                  <option>Cursos</option>
                  <option>Productos</option>
                  <option>Ser instructor</option>
                  <option>Otro</option>
                </Form.Select>
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Mensaje</Form.Label>
                <Form.Control as="textarea" rows={5} required maxLength={4000} placeholder="Escribí tu mensaje..."
                  value={form.message} onChange={handleChange('message')} />
              </Form.Group>
              <Button type="submit" className="btn-verde px-4" disabled={sending}>
                {sending ? <Spinner size="sm" animation="border" /> : 'Enviar Mensaje'}
              </Button>
            </Form>
          )}
        </Col>
        <Col lg={5}>
          <div className="bg-light p-4 rounded-3">
            <h5 className="fw-bold mb-3"><i className="bi bi-info-circle text-azul me-2"></i>Información de contacto</h5>
            <div className="d-flex flex-column gap-3">
              <div><i className="bi bi-envelope text-verde me-2"></i> info@futhurtech.com</div>
              <div><i className="bi bi-telephone text-verde me-2"></i> +54 11 5555-0123</div>
              <div><i className="bi bi-geo-alt text-verde me-2"></i> Buenos Aires, Argentina</div>
              <div><i className="bi bi-clock text-verde me-2"></i> Lun a Vie: 9:00 - 18:00</div>
            </div>
            <hr />
            <p className="text-muted small mb-0">Respondemos todos los mensajes en menos de 24 horas hábiles.</p>
          </div>
        </Col>
      </Row>
    </Container>
  )
}

export default Contacto