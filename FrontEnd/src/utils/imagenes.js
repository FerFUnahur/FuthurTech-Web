// Achica una foto en el navegador antes de subirla: máximo 1600 px de lado y menos de ~900 KB.
// Así las fotos del celular (que pesan 4-10 MB) cargan rápido en la tienda.
const LADO_MAXIMO = 1600
const PESO_MAXIMO = 900 * 1024

function cargarImagen(archivo) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(archivo)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(`No se pudo leer "${archivo.name}". Probá con una foto JPG o PNG.`)) }
    img.src = url
  })
}

function aBlob(canvas, tipo, calidad) {
  return new Promise((resolve) => canvas.toBlob(resolve, tipo, calidad))
}

export async function comprimirImagen(archivo) {
  const img = await cargarImagen(archivo)
  const escala = Math.min(1, LADO_MAXIMO / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * escala)
  canvas.height = Math.round(img.height * escala)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff' // fondo blanco para PNG con transparencia
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

  // WEBP si el navegador lo soporta; si no, JPG
  let tipo = 'image/webp'
  let calidad = 0.85
  let blob = await aBlob(canvas, tipo, calidad)
  if (!blob || blob.type !== 'image/webp') {
    tipo = 'image/jpeg'
    blob = await aBlob(canvas, tipo, calidad)
  }
  while (blob && blob.size > PESO_MAXIMO && calidad > 0.45) {
    calidad -= 0.1
    blob = await aBlob(canvas, tipo, calidad)
  }
  if (!blob) throw new Error(`No se pudo procesar "${archivo.name}"`)
  return blob
}
