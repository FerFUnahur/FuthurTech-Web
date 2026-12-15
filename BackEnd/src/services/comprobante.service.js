// Comprobante de compra de un pedido
const PDFDocument = require('pdfkit');
const { Order, OrderItem, Product } = require('../models');
const { CONDICIONES_IVA, formatoDocumento } = require('../utils/facturacion');
const { etiquetaDescuento } = require('../config/pagos');

const COLORES = {
  verde: '#00A859',
  azul: '#0096C7',
  azulOscuro: '#0074A3',
  fondo: '#F4F7FA',
  texto: '#212529',
  gris: '#6C757D',
  borde: '#E3E8EE',
};

const ANCHO = 595.28; 
const MARGEN = 50;
const UTIL = ANCHO - MARGEN * 2;

function pesos(valor) {
  const numero = Number(valor) || 0;
  const conCentavos = Math.round(numero * 100) % 100 !== 0;
  return `$${numero.toLocaleString('es-AR', { minimumFractionDigits: conCentavos ? 2 : 0, maximumFractionDigits: 2 })}`;
}

function fecha(valor) {
  return valor ? new Date(valor).toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' }) : '';
}

function formaDePago(order) {
  if (order.paymentMethod === 'transferencia') return 'Transferencia bancaria';
  return 'Tarjeta (SiPago)';
}

// Recuadro gris con borde verde a la izquierda y pares etiqueta / valor. Devuelve dónde termina.
function recuadro(doc, x, y, ancho, titulo, filas) {
  const anchoValor = ancho - 24;
  let alto = 34;
  for (const [, valor] of filas) {
    alto += 12 + doc.font('Helvetica-Bold').fontSize(10).heightOfString(String(valor || '-'), { width: anchoValor }) + 6;
  }
  doc.rect(x, y, ancho, alto).fill(COLORES.fondo);
  doc.rect(x, y, 4, alto).fill(COLORES.verde);

  doc.font('Helvetica-Bold').fontSize(11).fillColor(COLORES.azulOscuro).text(titulo, x + 14, y + 12, { width: anchoValor });
  let cursor = y + 32;
  for (const [etiqueta, valor] of filas) {
    doc.font('Helvetica').fontSize(8).fillColor(COLORES.gris).text(etiqueta.toUpperCase(), x + 14, cursor, { width: anchoValor });
    cursor += 11;
    doc.font('Helvetica-Bold').fontSize(10).fillColor(COLORES.texto).text(String(valor || '-'), x + 14, cursor, { width: anchoValor });
    cursor += doc.heightOfString(String(valor || '-'), { width: anchoValor }) + 7;
  }
  return y + alto;
}

function dibujar(doc, order, items) {
  const sitio = (process.env.PUBLIC_URL || '').replace(/^https?:\/\//, '').replace(/\/$/, '');

  // Encabezado
  doc.rect(0, 0, ANCHO, 92).fill(COLORES.azul);
  doc.font('Helvetica-Bold').fontSize(26).fillColor('#FFFFFF').text('Futhur', MARGEN, 32, { continued: true })
    .fillColor('#B8F5D6').text('Tech');
  doc.font('Helvetica').fontSize(10).fillColor('#FFFFFF').text('COMPROBANTE DE COMPRA', MARGEN, 30, { width: UTIL, align: 'right' });
  doc.font('Helvetica-Bold').fontSize(18).text(`Pedido #${order.id}`, MARGEN, 46, { width: UTIL, align: 'right' });
  doc.rect(0, 92, ANCHO, 5).fill(COLORES.verde);

  // Título
  doc.font('Helvetica-Bold').fontSize(18).fillColor(COLORES.azulOscuro).text('¡Gracias por tu compra!', MARGEN, 122);
  doc.font('Helvetica').fontSize(9).fillColor(COLORES.gris)
    .text('Documento no válido como factura. La factura electrónica se envía por separado.', MARGEN, 146);

  // Recuadros: comprador y pedido
  const mitad = (UTIL - 16) / 2;
  const facturacion = order.billingName
    ? [
      ['Nombre o razón social', order.billingName],
      [order.billingDocType || 'Documento', formatoDocumento(order.billingDocType, order.billingDocNumber)],
      ['Condición frente al IVA', CONDICIONES_IVA[order.billingTaxCondition] || order.billingTaxCondition],
      ['Domicilio', `${order.billingAddress}, ${order.billingCity}, ${order.billingProvince} (${order.billingPostalCode})`],
      ['Correo', order.billingEmail],
    ]
    : [['Datos', 'Sin datos de facturación']];
  const entrega = order.deliveryMethod === 'envio'
    ? `Envío a ${order.address}, ${order.city}`
    : 'Retiro en Hurlingham';
  const pedido = [
    ['Fecha de compra', fecha(order.createdAt)],
    ['Fecha de pago', fecha(order.paidAt) || 'Pendiente'],
    ['Forma de pago', formaDePago(order)],
    ['ID de pago', order.paymentId || '-'],
    ['Entrega', entrega],
  ];
  const finIzq = recuadro(doc, MARGEN, 172, mitad, 'Datos del comprador', facturacion);
  const finDer = recuadro(doc, MARGEN + mitad + 16, 172, mitad, 'Datos del pedido', pedido);
  let y = Math.max(finIzq, finDer) + 24;

  // Tabla de productos
  const col = { producto: MARGEN + 10, cant: MARGEN + 290, precio: MARGEN + 340, subtotal: MARGEN + 415 };
  doc.rect(MARGEN, y, UTIL, 24).fill(COLORES.azulOscuro);
  doc.font('Helvetica-Bold').fontSize(9).fillColor('#FFFFFF');
  doc.text('PRODUCTO', col.producto, y + 8);
  doc.text('CANT.', col.cant, y + 8, { width: 40, align: 'center' });
  doc.text('PRECIO UNIT.', col.precio, y + 8, { width: 70, align: 'right' });
  doc.text('SUBTOTAL', col.subtotal, y + 8, { width: UTIL - 425, align: 'right' });
  y += 24;

  items.forEach((item, i) => {
    const nombre = item.Product?.name ?? `Producto ${item.productId}`;
    const alto = Math.max(24, doc.font('Helvetica').fontSize(10).heightOfString(nombre, { width: 270 }) + 14);
    if (i % 2 === 1) doc.rect(MARGEN, y, UTIL, alto).fill(COLORES.fondo);
    doc.font('Helvetica').fontSize(10).fillColor(COLORES.texto);
    doc.text(nombre, col.producto, y + 7, { width: 270 });
    doc.text(String(item.quantity), col.cant, y + 7, { width: 40, align: 'center' });
    doc.text(pesos(item.price), col.precio, y + 7, { width: 70, align: 'right' });
    doc.text(pesos(item.price * item.quantity), col.subtotal, y + 7, { width: UTIL - 425, align: 'right' });
    y += alto;
  });
  doc.moveTo(MARGEN, y).lineTo(MARGEN + UTIL, y).lineWidth(1).strokeColor(COLORES.borde).stroke();
  y += 12;

  // Totales
  const totalX = MARGEN + UTIL - 220;
  const lineaTotal = (etiqueta, valor, opciones = {}) => {
    doc.font(opciones.negrita ? 'Helvetica-Bold' : 'Helvetica').fontSize(opciones.tamano || 10)
      .fillColor(opciones.color || COLORES.texto);
    doc.text(etiqueta, totalX, y, { width: 120 });
    doc.text(valor, totalX + 120, y, { width: 100, align: 'right' });
    y += (opciones.tamano || 10) + 8;
  };
  if (Number(order.discount) > 0) {
    lineaTotal('Subtotal', pesos(order.subtotal), { color: COLORES.gris });
    lineaTotal(etiquetaDescuento(order), `-${pesos(order.discount)}`, { color: COLORES.verde });
  }
  y += 4;
  doc.rect(totalX - 10, y - 6, 230, 30).fill(COLORES.fondo);
  lineaTotal('TOTAL', pesos(order.total), { negrita: true, tamano: 14, color: COLORES.azulOscuro });

  // Pie
  const pieY = 770;
  doc.moveTo(MARGEN, pieY).lineTo(MARGEN + UTIL, pieY).lineWidth(1).strokeColor(COLORES.borde).stroke();
  doc.font('Helvetica-Bold').fontSize(9).fillColor(COLORES.texto)
    .text('FUTHUR TECH SA', MARGEN, pieY + 10, { continued: true })
    .font('Helvetica').fillColor(COLORES.gris)
    .text(`${process.env.TRANSFER_CUIT ? ` · CUIT ${process.env.TRANSFER_CUIT}` : ''} · Educación y robótica para el futuro`);
  doc.font('Helvetica').fontSize(8).fillColor(COLORES.gris)
    .text(`${sitio ? `${sitio} · ` : ''}Comprobante interno de la compra. No válido como factura.`, MARGEN, pieY + 24);
}

// Arma el PDF de un pedido y lo devuelve como Buffer
async function generarComprobante(orderId) {
  const order = await Order.findByPk(orderId);
  if (!order) throw new Error(`Pedido ${orderId} no encontrado`);
  const items = await OrderItem.findAll({ where: { orderId: order.id }, include: [Product], order: [['id', 'ASC']] });

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 0,
      info: { Title: `Comprobante pedido #${order.id} - FuthurTech`, Author: 'FUTHUR TECH SA' },
    });
    const partes = [];
    doc.on('data', (parte) => partes.push(parte));
    doc.on('end', () => resolve(Buffer.concat(partes)));
    doc.on('error', reject);
    dibujar(doc, order, items);
    doc.end();
  });
}

module.exports = { generarComprobante };