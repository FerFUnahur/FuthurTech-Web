import { useState, useEffect } from 'react'
import { Table, Button, Modal, Form, Spinner, Badge, Alert, InputGroup } from 'react-bootstrap'
import api from '../../services/api'
import TablePagination from '../../components/TablePagination'
import { useToast } from '../../context/ToastContext'
import { comprimirImagen } from '../../utils/imagenes'

const ROWS_PER_PAGE = 10
const FORM_VACIO = { name: '', description: '', price: '', stock: '', categoryId: '' }
const MAX_FOTOS = 10
const EXTENSIONES_FOTO = /\.(jpe?g|jfif|png|webp|gif|bmp)$/i
const esFoto = (f) => f.type.startsWith('image/') || EXTENSIONES_FOTO.test(f.name)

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
  const [fotos, setFotos] = useState([])           // fotos ya guardadas del producto
  const [pendientes, setPendientes] = useState([]) // fotos elegidas que se suben al guardar
  const [progreso, setProgreso] = useState('')
  const { success, warning, error: toastError } = useToast()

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

  const limpiarPendientes = () => {
    pendientes.forEach(f => URL.revokeObjectURL(f.preview))
    setPendientes([])
  }

  const cerrarModal = () => {
    setShow(false)
    limpiarPendientes()
    loadData()
  }

  const elegirFotos = (e) => {
    const archivos = Array.from(e.target.files || [])
    e.target.value = ''
    const validos = archivos.filter(esFoto)
    if (validos.length < archivos.length) warning('Algunos archivos no son fotos y no se agregaron')
    const lugar = MAX_FOTOS - fotos.length - pendientes.length
    if (validos.length > lugar) warning(`Cada producto puede tener hasta ${MAX_FOTOS} fotos`)
    const nuevas = validos.slice(0, Math.max(lugar, 0)).map(file => ({
      id: `${file.name}-${file.size}-${Math.random()}`,
      file,
      preview: URL.createObjectURL(file),
    }))
    setPendientes(prev => [...prev, ...nuevas])
  }

  const quitarPendiente = (id) => {
    setPendientes(prev => {
      const foto = prev.find(f => f.id === id)
      if (foto) URL.revokeObjectURL(foto.preview)
      return prev.filter(f => f.id !== id)
    })
  }

  const hacerPrincipal = async (foto) => {
    try {
      const { data } = await api.put(`/products/${editProduct.id}/images/${foto.id}/principal`)
      setFotos(data)
    } catch (err) {
      toastError(err.response?.data?.error || 'No se pudo cambiar la foto principal')
    }
  }

  const borrarFoto = async (foto) => {
    if (!confirm('¿Borrar esta foto?')) return
    try {
      const { data } = await api.delete(`/products/${editProduct.id}/images/${foto.id}`)
      setFotos(data)
    } catch (err) {
      toastError(err.response?.data?.error || 'No se pudo borrar la foto')
    }
  }

  const subirPendientes = async (productId) => {
    const errores = []
    for (const [i, foto] of pendientes.entries()) {
      setProgreso(`Subiendo fotos ${i + 1} de ${pendientes.length}...`)
      try {
        const blob = await comprimirImagen(foto.file)
        await api.post(`/products/${productId}/images`, blob, { headers: { 'Content-Type': blob.type } })
      } catch (err) {
        const motivo = err.response?.status === 413
          ? 'es demasiado grande para el servidor'
          : err.response?.data?.error || err.message
        errores.push(`${foto.file.name}: ${motivo}`)
      }
    }
    setProgreso('')
    return errores
  }

  const openNew = () => {
    setEditProduct(null)
    setForm(FORM_VACIO)
    setFotos([])
    limpiarPendientes()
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
      categoryId: product.categoryId || '',
    })
    setFotos(product.images || [])
    limpiarPendientes()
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
        categoryId: form.categoryId ? Number(form.categoryId) : null,
      }
      let productId
      if (editProduct) {
        await api.put(`/products/${editProduct.id}`, data)
        productId = editProduct.id
      } else {
        const res = await api.post('/products', data)
        productId = res.data.id
      }
      const errores = pendientes.length ? await subirPendientes(productId) : []
      if (errores.length) {
        toastError(`El producto se guardó, pero algunas fotos no se subieron: ${errores.join(' · ')}`, 8000)
      } else {
        success(editProduct ? 'Producto actualizado' : 'Producto creado')
      }
      cerrarModal()
    } catch (err) {
      setError(err.response?.data?.error || 'Error al guardar')
    } finally {
      setSaving(false)
      setProgreso('')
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

      <Modal show={show} onHide={cerrarModal} size="lg">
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
              <Form.Label>Fotos <span className="text-muted small">(hasta {MAX_FOTOS}; la primera es la principal)</span></Form.Label>
              <div className="d-flex flex-wrap gap-2 mb-2">
                {fotos.map((foto, i) => (
                  <div key={foto.id} className="position-relative border rounded" style={{ width: 110, height: 110 }}>
                    <img src={foto.url} alt="" className="w-100 h-100 rounded" style={{ objectFit: 'cover' }} />
                    {i === 0 ? (
                      <Badge bg="success" className="position-absolute top-0 start-0 m-1">Principal</Badge>
                    ) : (
                      <Button size="sm" variant="light" className="position-absolute top-0 start-0 m-1 py-0 px-1"
                        title="Usar como principal" onClick={() => hacerPrincipal(foto)}>
                        <i className="bi bi-star"></i>
                      </Button>
                    )}
                    <Button size="sm" variant="danger" className="position-absolute top-0 end-0 m-1 py-0 px-1"
                      title="Borrar foto" onClick={() => borrarFoto(foto)}>
                      <i className="bi bi-trash"></i>
                    </Button>
                  </div>
                ))}
                {pendientes.map(foto => (
                  <div key={foto.id} className="position-relative border border-primary rounded" style={{ width: 110, height: 110 }}>
                    <img src={foto.preview} alt="" className="w-100 h-100 rounded" style={{ objectFit: 'cover', opacity: 0.75 }} />
                    <Badge bg="primary" className="position-absolute bottom-0 start-0 m-1">Nueva</Badge>
                    <Button size="sm" variant="danger" className="position-absolute top-0 end-0 m-1 py-0 px-1"
                      title="Quitar" onClick={() => quitarPendiente(foto.id)}>
                      <i className="bi bi-x-lg"></i>
                    </Button>
                  </div>
                ))}
                {fotos.length + pendientes.length < MAX_FOTOS && (
                  <label className="border rounded d-flex flex-column align-items-center justify-content-center text-muted"
                    style={{ width: 110, height: 110, borderStyle: 'dashed', cursor: 'pointer' }}>
                    <i className="bi bi-camera fs-3"></i>
                    <span className="small">Agregar fotos</span>
                    <input type="file" accept="image/*,.jfif" multiple hidden onChange={elegirFotos} />
                  </label>
                )}
              </div>
              {pendientes.length > 0 && (
                <Form.Text className="text-muted">Las fotos nuevas se suben cuando tocás <strong>Guardar</strong>.</Form.Text>
              )}
            </Form.Group>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          {progreso && <span className="text-muted small me-auto">{progreso}</span>}
          <Button variant="secondary" onClick={cerrarModal} disabled={saving}>Cancelar</Button>
          <Button className="btn-verde" onClick={handleSave} disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</Button>
        </Modal.Footer>
      </Modal>
    </div>
  )
}

export default AdminProducts