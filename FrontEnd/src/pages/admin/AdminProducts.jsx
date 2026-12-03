import { useState, useEffect } from 'react'
import { Table, Button, Modal, Form, Spinner, Badge, Alert, InputGroup } from 'react-bootstrap'
import api from '../../services/api'
import TablePagination from '../../components/TablePagination'
import { useToast } from '../../context/ToastContext'

const ROWS_PER_PAGE = 10
const FORM_VACIO = { name: '', description: '', price: '', stock: '', image: '', categoryId: '' }

function AdminProducts() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [show, setShow] = useState(false)
  const [editProduct, setEditProduct] = useState(null)
  const [form, setForm] = useState(FORM_VACIO)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const { success, error: toastError } = useToast()

  const loadData = () => {
    Promise.all([api.get('/products'), api.get('/categories')])
      .then(([p, cat]) => {
        setProducts(p.data)
        setCategories(cat.data)
      })
      .catch(() => toastError('Error al cargar los productos'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { loadData() }, [])

  const openNew = () => {
    setEditProduct(null)
    setForm(FORM_VACIO)
    setError('')
    setShow(true)
  }

  const openEdit = (product) => {
    setEditProduct(product)
    setForm({
      name: product.name,
      description: product.description || '',
      price: String(product.price),
      stock: String(product.stock),
      image: product.image || '',
      categoryId: product.categoryId || '',
    })
    setError('')
    setShow(true)
  }

  const handleSave = async () => {
    setError('')
    if (form.name.trim().length < 3) return setError('El nombre debe tener al menos 3 caracteres')
    if (!(Number(form.price) > 0)) return setError('El precio debe ser mayor a 0')
    if (!Number.isInteger(Number(form.stock)) || Number(form.stock) < 0) return setError('El stock debe ser un número entero de 0 en adelante')

    setSaving(true)
    try {
      const data = {
        name: form.name.trim(),
        description: form.description.trim(),
        price: Number(form.price),
        stock: Number(form.stock),
        image: form.image.trim(),
        categoryId: form.categoryId ? Number(form.categoryId) : null,
      }
      if (editProduct) {
        await api.put(`/products/${editProduct.id}`, data)
        success('Producto actualizado')
      } else {
        await api.post('/products', data)
        success('Producto creado')
      }
      setShow(false)
      loadData()
    } catch (err) {
      setError(err.response?.data?.error || 'Error al guardar')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (product) => {
    if (!confirm(`¿Eliminar "${product.name}"?`)) return
    try {
      await api.delete(`/products/${product.id}`)
      success('Producto eliminado')
      loadData()
    } catch (err) {
      toastError(err.response?.data?.error || 'Error al eliminar el producto')
    }
  }

  const filtrados = products.filter(p =>
    p.name.toLowerCase().includes(search.trim().toLowerCase())
  )

  if (loading) return <div className="text-center py-5"><Spinner animation="border" /></div>

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
        <h4 className="fw-bold mb-0"><i className="bi bi-box-seam me-2"></i>Gestionar Productos</h4>
        <Button className="btn-verde" onClick={openNew}>
          <i className="bi bi-plus-lg me-2"></i>Nuevo Producto
        </Button>
      </div>

      <Form.Control
        className="mb-3"
        placeholder="Buscar por nombre..."
        value={search}
        onChange={e => { setSearch(e.target.value); setPage(1) }}
      />

      {filtrados.length === 0 ? (
        <Alert variant="light" className="text-center">No hay productos para mostrar</Alert>
      ) : (
        <Table responsive striped hover>
          <thead className="table-dark">
            <tr>
              <th>ID</th>
              <th>Imagen</th>
              <th>Nombre</th>
              <th>Categoría</th>
              <th>Precio</th>
              <th>Stock</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.slice((page - 1) * ROWS_PER_PAGE, page * ROWS_PER_PAGE).map(p => (
              <tr key={p.id}>
                <td>{p.id}</td>
                <td>
                  {p.image
                    ? <img src={p.image} alt="" style={{ width: 48, height: 48, objectFit: 'cover' }} className="rounded" />
                    : <i className="bi bi-image text-muted fs-4"></i>}
                </td>
                <td>{p.name}</td>
                <td>{p.Category?.name || '-'}</td>
                <td>${Number(p.price).toLocaleString('es-AR')}</td>
                <td>
                  <Badge bg={p.stock === 0 ? 'danger' : p.stock <= 5 ? 'warning' : 'success'}>
                    {p.stock === 0 ? 'Sin stock' : p.stock}
                  </Badge>
                </td>
                <td>
                  <Button variant="outline-primary" size="sm" className="me-2" onClick={() => openEdit(p)}><i className="bi bi-pencil"></i></Button>
                  <Button variant="outline-danger" size="sm" onClick={() => handleDelete(p)}><i className="bi bi-trash"></i></Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <TablePagination
        currentPage={page}
        totalPages={Math.ceil(filtrados.length / ROWS_PER_PAGE)}
        onPageChange={setPage}
      />

      <Modal show={show} onHide={() => setShow(false)} size="lg">
        <Modal.Header closeButton><Modal.Title>{editProduct ? 'Editar Producto' : 'Nuevo Producto'}</Modal.Title></Modal.Header>
        <Modal.Body>
          {error && <Alert variant="danger">{error}</Alert>}
          <Form>
            <Form.Group className="mb-3">
              <Form.Label>Nombre *</Form.Label>
              <Form.Control value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} maxLength={150} />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Descripción</Form.Label>
              <Form.Control as="textarea" rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} maxLength={5000} />
            </Form.Group>
            <div className="row">
              <Form.Group className="mb-3 col-md-6">
                <Form.Label>Precio (ARS) *</Form.Label>
                <InputGroup>
                  <InputGroup.Text>$</InputGroup.Text>
                  <Form.Control type="number" min="0" step="0.01" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} />
                </InputGroup>
              </Form.Group>
              <Form.Group className="mb-3 col-md-6">
                <Form.Label>Stock *</Form.Label>
                <Form.Control type="number" min="0" step="1" value={form.stock} onChange={e => setForm({ ...form, stock: e.target.value })} />
              </Form.Group>
            </div>
            <Form.Group className="mb-3">
              <Form.Label>Categoría</Form.Label>
              <Form.Select value={form.categoryId} onChange={e => setForm({ ...form, categoryId: e.target.value })}>
                <option value="">Sin categoría</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>URL de la imagen</Form.Label>
              <Form.Control type="url" placeholder="https://..." value={form.image} onChange={e => setForm({ ...form, image: e.target.value })} />
              {form.image.trim() && (
                <img src={form.image.trim()} alt="Vista previa" className="mt-2 rounded border" style={{ maxHeight: 150 }} />
              )}
            </Form.Group>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShow(false)}>Cancelar</Button>
          <Button className="btn-verde" onClick={handleSave} disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</Button>
        </Modal.Footer>
      </Modal>
    </div>
  )
}

export default AdminProducts