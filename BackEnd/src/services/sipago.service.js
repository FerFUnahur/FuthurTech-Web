const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { literal, Op } = require('sequelize');
const sequelize = require('../config/database');
const { Order, OrderItem, Product, User } = require('../models');
const { queueEmail, sendPendingEmails } = require('./mail.service');
const { resumenEnvio } = require('../utils/envio');
const { resumenFacturacion } = require('../utils/facturacion');
const { pesos } = require('../utils/formato');
const { etiquetaDescuento } = require('../config/pagos');
const MONEDA_PESOS = '032'; 
const ESTADOS_FALLIDOS = ['EXPIRED', 'FAILED', 'FAILED_CHECKOUT'];
const VENTANA_DE_SINCRONIZACION = 2 * 24 * 60 * 60 * 1000;
let tokenGuardado = null;

const sinBarraFinal = (url) => String(url || '').replace(/\/$/, '');
const urlPublica = () => sinBarraFinal(process.env.PUBLIC_URL || 'http://localhost:5173');
const pesosACentavos = (pesos) => Math.round(Number(pesos) * 100);

function sipagoConfigurado() {
  return ['SIPAGO_AUTH_URL', 'SIPAGO_API_URL', 'SIPAGO_CLIENT_ID', 'SIPAGO_CLIENT_SECRET', 'SIPAGO_WEBHOOK_TOKEN']
    .every((name) => process.env[name]);
}

async function obtenerTokenSipago() {
  if (tokenGuardado && tokenGuardado.expiresAt > Date.now() + 60000) return tokenGuardado.value;

  const response = await fetch(`${sinBarraFinal(process.env.SIPAGO_AUTH_URL)}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'client_credentials',
      client_id: process.env.SIPAGO_CLIENT_ID,
      client_secret: process.env.SIPAGO_CLIENT_SECRET,
      scope: '*',
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`SiPago (auth) respondió ${response.status}`);

  const { access_token: token, expires_in: expiresIn } = await response.json();
  const exp = jwt.decode(token)?.exp;
  tokenGuardado = {
    value: token,
    expiresAt: exp ? exp * 1000 : Date.now() + Number(expiresIn || 0) * 1000,
  };
  return token;
}

async function llamarSipago(path, options = {}) {
  const response = await fetch(`${sinBarraFinal(process.env.SIPAGO_API_URL)}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${await obtenerTokenSipago()}`,
      'Content-Type': 'application/vnd.api+json',
      Accept: 'application/vnd.api+json',
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`SiPago respondió ${response.status} en ${path}`);
  return response.json();
}

async function crearLinkDePago(order, items) {
  const sitio = urlPublica();
  const lineas = Number(order.discount) > 0
    ? [{
      name: `Pedido #${order.id} FuthurTech`,
      unitPrice: { currency: MONEDA_PESOS, amount: pesosACentavos(order.total) },
      quantity: 1,
    }]
    : items.map(({ product, quantity }) => ({
      name: product.name,
      unitPrice: { currency: MONEDA_PESOS, amount: pesosACentavos(product.price) },
      quantity,
    }));

  const attributes = {
    currency: MONEDA_PESOS,
    items: lineas,
    webhookUrl: `${sitio}/api/webhooks/sipago?token=${encodeURIComponent(process.env.SIPAGO_WEBHOOK_TOKEN)}`,
  };
  if (sitio.startsWith('https://')) {
    attributes.redirect_urls = {
      success: `${sitio}/dashboard?pedido=${order.id}&pago=aprobado`,
      failed: `${sitio}/carrito?pedido=${order.id}&pago=rechazado`,
    };
  }

  const { data } = await llamarSipago('/api/v2/orders', {
    method: 'POST',
    body: JSON.stringify({ data: { attributes } }),
  });
  const providerOrderId = data?.attributes?.uuid;
  const url = data?.attributes?.links?.checkout;
  if (!providerOrderId || !url) throw new Error('SiPago no devolvió la orden o el link de pago');

  await order.update({ providerOrderId });
  return url;
}

function tokenDeAvisoValido(token) {
  const secret = process.env.SIPAGO_WEBHOOK_TOKEN;
  if (!secret || typeof token !== 'string') return false;
  const hash = (value) => crypto.createHash('sha256').update(value).digest();
  return crypto.timingSafeEqual(hash(token), hash(secret));
}

function detalleDelPedido(order, items) {
  const lineas = items
    .map((item) => `- ${item.Product?.name ?? `Producto ${item.productId}`} x${item.quantity}: ${pesos(item.price * item.quantity)}`)
    .join('\n');
  const totales = Number(order.discount) > 0
    ? `Subtotal: ${pesos(order.subtotal)}\n${etiquetaDescuento(order)}: -${pesos(order.discount)}\nTotal: ${pesos(order.total)}`
    : `Total: ${pesos(order.total)}`;
  return `${lineas}\n\n${totales}`;
}

function textoFormaDePago(order, paymentId) {
  if (order.paymentMethod === 'transferencia') return 'Transferencia bancaria';
  if (paymentId === 'manual') return 'Marcado como pagado a mano';
  return `SiPago (${paymentId ?? 'sin ID'})`;
}

async function marcarPagado(order, { amountCents, paymentId }) {
  if (order.status !== 'pendiente') return;

  if (amountCents !== pesosACentavos(order.total)) {
    await order.update({ status: 'revision', paymentId });
    console.warn(`Pedido ${order.id}: se cobraron ${amountCents} centavos y el pedido es de ${order.total}. Revisar.`);
    await avisarAVentas(
      `Revisar pago del pedido #${order.id}`,
      `Se cobró un monto distinto al del pedido #${order.id}, así que no se marcó como pagado.\n\nCobrado: ${pesos(amountCents / 100)}\nTotal del pedido: ${pesos(order.total)}\nPago: ${paymentId ?? 'sin ID'}`,
    );
    sendPendingEmails().catch(console.error);
    return;
  }

  await sequelize.transaction(async (transaction) => {
    const [claimed] = await Order.update(
      { status: 'pagado', paymentId, paidAt: new Date() },
      { where: { id: order.id, status: 'pendiente' }, transaction },
    );
    if (claimed === 0) return;

    const items = await OrderItem.findAll({ where: { orderId: order.id }, include: [Product], transaction });
    const faltantes = [];
    for (const item of items) {
      const [updated] = await Product.update(
        { stock: literal(`stock - ${Number(item.quantity)}`) },
        { where: { id: item.productId, stock: { [Op.gte]: item.quantity } }, transaction },
      );
      if (updated === 0) faltantes.push(item.Product?.name ?? `producto ${item.productId}`);
    }

    const detalle = detalleDelPedido(order, items);
    const comprador = await User.findByPk(order.userId, { transaction });
    const mailComprador = order.billingEmail || comprador?.email;
    if (mailComprador) {
      await queueEmail({
        to: mailComprador,
        replyTo: process.env.CONTACT_TO || null,
        subject: `Recibimos tu pago - Pedido #${order.id}`,
        body: `¡Hola ${comprador?.name ?? order.billingName ?? ''}!\n\nRecibimos el pago de tu pedido #${order.id}. Te adjuntamos el comprobante de compra; la factura te la enviamos por separado.\n\n${detalle}\n\nTe vamos a escribir para coordinar la entrega.\n\n${urlPublica()}/dashboard\n\nFuthurTech`,
        attachment: 'comprobante',
        orderId: order.id,
      }, { transaction });
    }
    await avisarAVentas(
      `${faltantes.length ? 'SIN STOCK - ' : ''}Nueva venta: pedido #${order.id}`,
      `Pedido: #${order.id}\nCliente: ${comprador?.name ?? ''} <${comprador?.email ?? ''}>\nPago: ${textoFormaDePago(order, paymentId)}\n\n${resumenFacturacion(order)}\n\n${resumenEnvio(order)}\n\n${detalle}`
        + (faltantes.length ? `\n\nSe vendió sin stock registrado de: ${faltantes.join(', ')}` : '')
        + '\n\nEmitir la factura en ARCA con los datos de facturación y enviarla al cliente.',
      { transaction },
      { attachment: 'comprobante', orderId: order.id },
    );
  });
  sendPendingEmails().catch(console.error);
}

async function confirmarPago(order) {
  const paymentId = order.paymentMethod === 'transferencia' ? 'transferencia' : 'manual';
  await marcarPagado(order, { amountCents: pesosACentavos(order.total), paymentId });
  return order.reload();
}

async function avisarAVentas(subject, body, options, extra = {}) {
  if (process.env.CONTACT_TO) {
    await queueEmail({ to: process.env.CONTACT_TO, subject, body, ...extra }, options);
  }
}

async function cancelarPorPagoNoCompletado(order, status) {
  let avisado = false;

  await sequelize.transaction(async (transaction) => {
    const [claimed] = await Order.update(
      { status: 'cancelado' },
      { where: { id: order.id, status: 'pendiente' }, transaction },
    );
    if (claimed === 0) return;

    const comprador = await User.findByPk(order.userId, { transaction });
    if (!comprador) return;

    const items = await OrderItem.findAll({ where: { orderId: order.id }, include: [Product], transaction });
    const detalle = items
      .map((item) => `- ${item.Product?.name ?? `Producto ${item.productId}`} x${item.quantity}`)
      .join('\n');
    const total = Number(order.total).toLocaleString('es-AR');
    const sitio = urlPublica();
    const vencido = status === 'EXPIRED';

    const subject = vencido
      ? `Tu pedido #${order.id} quedó pendiente de pago`
      : `No pudimos completar tu pago - Pedido #${order.id}`;

    const intro = vencido
      ? `Vimos que empezaste una compra pero el pago no se completó, así que el pedido #${order.id} quedó sin efecto. No se realizó ningún cobro.`
      : `No pudimos completar el pago de tu pedido #${order.id}. No se realizó ningún cobro.\nPuede haber sido un dato mal cargado o que la operación se interrumpió.`;

    const invitacion = vencido
      ? 'Si todavía te interesa, podés volver a hacer el pedido cuando quieras.'
      : 'Podés volver a intentarlo cuando quieras, con la misma tarjeta o con otra.';

    await queueEmail({
      to: comprador.email,
      replyTo: process.env.CONTACT_TO || null,
      subject,
      body: `¡Hola ${comprador.name}!\n\n${intro}\n\nPedido: #${order.id}\nTotal: $${total}\n\n${detalle}\n\n${invitacion}\n\n${sitio}/productos\n\nSi tenés alguna duda, respondé este mail y te ayudamos.\n\nFuthurTech`,
    }, { transaction });
    avisado = true;
  });

  if (avisado) sendPendingEmails().catch(console.error);
}

async function aplicarResultadoDePago(order, { status, amountCents, paymentId }) {
  if (status === 'SUCCESS') {
    await marcarPagado(order, { amountCents, paymentId });
  } else if (ESTADOS_FALLIDOS.includes(status) && order.status === 'pendiente') {
    await cancelarPorPagoNoCompletado(order, status);
  }
  return order.reload();
}

async function sincronizarOrden(order) {
  const { data } = await llamarSipago(`/api/v2/orders/${encodeURIComponent(order.providerOrderId)}`);
  const attributes = data.attributes;
  return aplicarResultadoDePago(order, {
    status: attributes.status,
    amountCents: Number(attributes.price?.amount),
    paymentId: attributes.payment?.id ? String(attributes.payment.id) : null,
  });
}

async function sincronizarOrdenesPendientes() {
  if (!sipagoConfigurado()) return;
  const orders = await Order.findAll({
    where: {
      status: 'pendiente',
      providerOrderId: { [Op.not]: null },
      createdAt: { [Op.gte]: new Date(Date.now() - VENTANA_DE_SINCRONIZACION) },
    },
    limit: 50,
  });
  for (const order of orders) {
    try {
      await sincronizarOrden(order);
    } catch (error) {
      console.error(`No se pudo sincronizar el pedido ${order.id}: ${error.message}`);
    }
  }
}

module.exports = {
  aplicarResultadoDePago,
  confirmarPago,
  crearLinkDePago,
  sincronizarOrden,
  sincronizarOrdenesPendientes,
  sipagoConfigurado,
  tokenDeAvisoValido,
};