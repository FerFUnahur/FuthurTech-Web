const { OrderItem, Product, User } = require('../models');
const { queueEmail, sendPendingEmails } = require('./mail.service');
const { datosTransferencia, etiquetaDescuento } = require('../config/pagos');
const { resumenEnvio } = require('../utils/envio');
const { resumenFacturacion } = require('../utils/facturacion');
const { pesos } = require('../utils/formato');

function textoCuenta(datos) {
  return [
    datos.titular && `Titular: ${datos.titular}`,
    datos.cuit && `CUIT: ${datos.cuit}`,
    datos.banco && `Banco: ${datos.banco}`,
    datos.cbu && `CBU: ${datos.cbu}`,
    datos.alias && `Alias: ${datos.alias}`,
  ].filter(Boolean).join('\n');
}

function detalle(order, items) {
  const lineas = items
    .map((item) => `- ${item.Product?.name ?? `Producto ${item.productId}`} x${item.quantity}: ${pesos(item.price * item.quantity)}`)
    .join('\n');
  const totales = Number(order.discount) > 0
    ? `Subtotal: ${pesos(order.subtotal)}\n${etiquetaDescuento(order)}: -${pesos(order.discount)}\nTotal: ${pesos(order.total)}`
    : `Total: ${pesos(order.total)}`;
  return `${lineas}\n\n${totales}`;
}

async function avisarPedidoPorTransferencia(order) {
  const datos = datosTransferencia();
  if (!datos) return;

  const [comprador, items] = await Promise.all([
    User.findByPk(order.userId),
    OrderItem.findAll({ where: { orderId: order.id }, include: [Product] }),
  ]);
  const resumen = detalle(order, items);
  const mailComprador = order.billingEmail || comprador?.email;
  if (comprador) {
    await queueEmail({
      to: mailComprador,
      replyTo: process.env.CONTACT_TO || null,
      subject: `Tu pedido #${order.id}: datos para transferir`,
      body: `¡Hola ${comprador?.name ?? order.billingName ?? ''}!\n\nRecibimos tu pedido #${order.id}. Para confirmarlo, transferí el total a esta cuenta:\n\nTotal a transferir: ${pesos(order.total)}\n${textoCuenta(datos)}\n\nCuando hagas la transferencia, respondé este mail con el comprobante e indicá el número de pedido (#${order.id}). Apenas la confirmemos te avisamos y coordinamos la entrega.\n\n${resumen}\n\nFuthurTech`,
    });
  }

  if (process.env.CONTACT_TO) {
    await queueEmail({
      to: process.env.CONTACT_TO,
      subject: `Pedido #${order.id} por transferencia (esperando pago)`,
      body: `Pedido: #${order.id}\nCliente: ${comprador?.name ?? ''} <${comprador?.email ?? ''}>\nTotal a recibir: ${pesos(order.total)}\n\n${resumenFacturacion(order)}\n\n${resumenEnvio(order)}\n\n${resumen}\n\nCuando llegue la transferencia, entrá a Admin → Pedidos y pasá el pedido a "Pagado": se descuenta el stock y se le avisa al cliente.`,
    });
  }

  sendPendingEmails().catch(console.error);
}

module.exports = { avisarPedidoPorTransferencia };