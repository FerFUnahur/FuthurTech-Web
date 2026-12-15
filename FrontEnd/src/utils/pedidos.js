export const PROVINCIAS = [
  'Buenos Aires', 'CABA', 'Catamarca', 'Chaco', 'Chubut', 'Córdoba', 'Corrientes',
  'Entre Ríos', 'Formosa', 'Jujuy', 'La Pampa', 'La Rioja', 'Mendoza', 'Misiones',
  'Neuquén', 'Río Negro', 'Salta', 'San Juan', 'San Luis', 'Santa Cruz', 'Santa Fe',
  'Santiago del Estero', 'Tierra del Fuego', 'Tucumán',
]

export const ESTADOS_PEDIDO = {
  pendiente: { texto: 'Pendiente de pago', color: 'warning' },
  pagado: { texto: 'Pagado', color: 'info' },
  enviado: { texto: 'Enviado', color: 'primary' },
  entregado: { texto: 'Entregado', color: 'success' },
  cancelado: { texto: 'Cancelado', color: 'secondary' },
  revision: { texto: 'En revisión', color: 'danger' },
}

const CLAVE_PEDIDO = 'pedidoEnCurso'

export function guardarPedidoEnCurso(pedido) {
  try { localStorage.setItem(CLAVE_PEDIDO, JSON.stringify(pedido)) } catch { /* sin almacenamiento */ }
}

export function leerPedidoEnCurso() {
  try { return JSON.parse(localStorage.getItem(CLAVE_PEDIDO)) || null } catch { return null }
}

export function borrarPedidoEnCurso() {
  try { localStorage.removeItem(CLAVE_PEDIDO) } catch { /* sin almacenamiento */ }
}


export const METODOS_PAGO = {
  sipago: 'Tarjeta (SiPago)',
  transferencia: 'Transferencia',
}

export function pesos(valor) {
  const numero = Number(valor) || 0
  const conCentavos = Math.round(numero * 100) % 100 !== 0
  return `$${numero.toLocaleString('es-AR', { minimumFractionDigits: conCentavos ? 2 : 0, maximumFractionDigits: 2 })}`
}

export const CONDICIONES_IVA = {
  consumidor_final: 'Consumidor final',
  monotributista: 'Monotributista',
  responsable_inscripto: 'Responsable inscripto',
  exento: 'Exento',
}

export async function descargarComprobante(api, pedidoId) {
  const { data } = await api.get(`/orders/${pedidoId}/receipt`, { responseType: 'blob' })
  const url = URL.createObjectURL(data)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = `comprobante-pedido-${pedidoId}.pdf`
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}