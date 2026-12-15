import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Container, Row, Col, Card, Form, Button, Spinner } from 'react-bootstrap'
import api from '../../services/api'
import { useToast } from '../../context/ToastContext'
import { useAuth } from '../../context/AuthContext'
import { useCart } from '../../context/CartContext'

function ProductList() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [loading, setLoading] = useState(true)
  const { success, warning, error: toastError } = useToast()
  const { user } = useAuth()
  const { items, addItem } = useCart()
  const navigate = useNavigate()

  const agregarAlCarrito = (p) => {
    if (user?.role === 'admin') {
      warning('Los administradores no pueden comprar productos')
      return
    }
    addItem({ id: p.id, name: p.name, price: p.price, image: p.image })
    success(`${p.name} se agregó al carrito`)
  }

  // Lo suma al carrito (si todavía no está) y lleva directo a pagar
  const comprarAhora = (p) => {
    if (user?.role === 'admin') {
      warning('Los administradores no pueden comprar productos')
      return
    }
    if (!items.some(i => i.id === p.id)) {
      addItem({ id: p.id, name: p.name, price: p.price, image: p.image })
    }
    navigate('/carrito')
  }

  useEffect(() => {
    api.get('/categories').then(res => setCategories(res.data)).catch(() => {
      toastError('Error al cargar las categorías')
    })
  }, [])

  useEffect(() => {
    setLoading(true)
    const params = {}
    if (search) params.search = search
    if (categoryId) params.categoryId = categoryId
    api.get('/products', { params }).then(res => {
      setProducts(res.data)
    }).catch(() => {
      toastError('Error al cargar los productos')
    }).finally(() => setLoading(false))
  }, [search, categoryId])

  return (
    <Container className="py-5">
      <h2 className="section-title">Productos</h2>

      <Row className="mb-4 g-2">
        <Col md={6}>
          <Form.Control type="search" placeholder="Buscar productos..." value={search} onChange={e => setSearch(e.target.value)} />
        </Col>
        <Col md={4}>
          <Form.Select value={categoryId} onChange={e => setCategoryId(e.target.value)}>
            <option value="">Todas las categorías</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Form.Select>
        </Col>
      </Row>

      {loading ? (
        <div className="text-center py-5"><Spinner animation="border" variant="primary" /></div>
      ) : products.length === 0 ? (
        <p className="text-muted text-center py-5">No se encontraron productos.</p>
      ) : (
        <Row className="g-4">
          {products.map(p => (
            <Col md={4} lg={3} key={p.id}>
              <Card className="product-card h-100">
                {p.image
                  ? <img src={p.image} alt={p.name} className="card-img-top product-card-foto" loading="lazy" />
                  : <div className="card-img-top-placeholder"><i className="bi bi-cpu"></i></div>}
                <Card.Body className="d-flex flex-column">
                  <small className="text-muted">{p.Category?.name || 'General'}</small>
                  <Card.Title className="fw-bold mt-1">
                    {/* stretched-link: toda la card lleva al detalle */}
                    <Link to={`/productos/${p.id}`} className="stretched-link text-reset text-decoration-none">{p.name}</Link>
                  </Card.Title>
                  <Card.Text className="text-muted small flex-grow-1">{p.description.slice(0, 80)}...</Card.Text>
                  <div className="fw-bold text-azul fs-5 mb-2">${p.price.toLocaleString('es-AR')}</div>
                  {p.stock === 0 ? (
                    <Button variant="secondary" size="sm" disabled>Sin stock</Button>
                  ) : (
                    <div className="d-flex gap-2 position-relative" style={{ zIndex: 2 }}>
                      <Button className="btn-verde flex-grow-1" size="sm" onClick={() => comprarAhora(p)}
                        aria-label={`Comprar ${p.name}`}>
                        <i className="bi bi-bag-check me-1"></i>Comprar
                      </Button>
                      <Button variant="outline-success" size="sm" onClick={() => agregarAlCarrito(p)}
                        title="Agregar al carrito" aria-label={`Agregar ${p.name} al carrito`}>
                        <i className="bi bi-cart-plus"></i>
                      </Button>
                    </div>
                  )}
                </Card.Body>
              </Card>
            </Col>
          ))}
        </Row>
      )}
    </Container>
  )
}

export default ProductList