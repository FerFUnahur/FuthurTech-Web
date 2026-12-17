import { useEffect, useState } from 'react'
import { Container, Row, Col, Card, Form, Button } from 'react-bootstrap'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import api from '../../services/api'

function Profile() {
  const { user, setUser } = useAuth()
  const { success, error: toastError } = useToast()
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    birthDate: user?.birthDate || '',
    bio: user?.bio || '',
  })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setForm({
      name: user?.name || '',
      email: user?.email || '',
      phone: user?.phone || '',
      birthDate: user?.birthDate || '',
      bio: user?.bio || '',
    })
  }, [user])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await api.put(`/users/${user.id}`, form)
      setUser(res.data.user)
      success('Perfil actualizado correctamente')
    } catch (err) {
      toastError(err?.response?.data?.error || 'Error al guardar el perfil')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Container className="py-5">
      <h2 className="section-title">Mi Perfil</h2>
      <Row className="justify-content-center">
        <Col md={6}>
          <Card className="border-0 shadow-sm">
            <Card.Body className="p-4">
              <Form onSubmit={handleSubmit}>
                <div className="text-center mb-4">
                  <div className="rounded-circle bg-azul text-white d-inline-flex align-items-center justify-content-center" style={{ width: 80, height: 80, fontSize: '2rem' }}>
                    <i className="bi bi-person-fill"></i>
                  </div>
                </div>
                <Form.Group className="mb-3">
                  <Form.Label>Nombre</Form.Label>
                  <Form.Control type="text" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Email</Form.Label>
                  <Form.Control type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} required />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Teléfono celular</Form.Label>
                  <Form.Control type="tel" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})}
                    placeholder="11 5555-1234" maxLength={20} autoComplete="tel" />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Fecha de nacimiento</Form.Label>
                  <Form.Control type="date" value={form.birthDate} onChange={e => setForm({...form, birthDate: e.target.value})} />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Sobre vos</Form.Label>
                  <Form.Control as="textarea" rows={4} value={form.bio} onChange={e => setForm({...form, bio: e.target.value})} placeholder="Contá algo sobre vos..." />
                </Form.Group>
                <Button type="submit" className="btn-verde w-100" disabled={saving}>
                  {saving ? 'Guardando...' : 'Guardar Cambios'}
                </Button>
              </Form>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  )
}

export default Profile
