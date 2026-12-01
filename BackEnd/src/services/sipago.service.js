const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { literal, Op } = require('sequelize');
const sequelize = require('../config/database');
const { Order, OrderItem, Product } = require('../models');

const MONEDA_PESOS = '032'; // Pesos argentinos (código ISO 4217)
const ESTADOS_FALLIDOS = ['EXPIRED', 'FAILED', 'FAILED_CHECKOUT'];
const VENTANA_DE_SINCRONIZACION = 2 * 24 * 60 * 60 * 1000;
let tokenGuardado = null;

const sinBarraFinal = (url) => String(url || '').replace(/\/$/, '');
const urlPublica = () => sinBarraFinal(process.env.PUBLIC_URL || 'http://localhost:5173');
// SiPago trabaja en centavos.
const pesosACentavos = (pesos) => Math.round(Number(pesos) * 100);

function sipagoConfigurado() {
  return ['SIPAGO_AUTH_URL', 'SIPAGO_API_URL', 'SIPAGO_CLIENT_ID', 'SIPAGO_CLIENT_SECRET', 'SIPAGO_WEBHOOK_TOKEN']
    .every((name) => process.env[name]);
}

// SiPago usa tokens que vencen: se reutiliza el mismo hasta un minuto antes.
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
  // La documentación recomienda tomar el vencimiento del campo exp del token.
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

// Crea la orden en SiPago para un pedido ya guardado y devuelve el link de pago.
async function crearLinkDePago(order, items) {
  const sitio = urlPublica();
  const attributes = {
    currency: MONEDA_PESOS,
    items: items.map(({ product, quantity }) => ({
      name: product.name,
      unitPrice: { currency: MONEDA_PESOS, amount: pesosACentavos(product.price) },
      quantity,
    })),
    webhookUrl: `${sitio}/api/webhooks/sipago?token=${encodeURIComponent(process.env.SIPAGO_WEBHOOK_TOKEN)}`,
  };
  // SiPago solo acepta direcciones de retorno con https.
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

async function marcarPagado(order, { amountCents, paymentId }) {
  if (order.status !== 'pendiente') return;

  if (amountCents !== pesosACentavos(order.total)) {
    await order.update({ status: 'revision', paymentId });
    console.warn(`Pedido ${order.id}: SiPago cobró ${amountCents} centavos y el pedido es de ${order.total}. Revisar.`);
    return;
  }

  await sequelize.transaction(async (transaction) => {
    // SiPago puede repetir avisos: solo el primero cambia el pedido.
    const [claimed] = await Order.update(
      { status: 'pagado', paymentId, paidAt: new Date() },
      { where: { id: order.id, status: 'pendiente' }, transaction },
    );
    if (claimed === 0) return;

    const items = await OrderItem.findAll({ where: { orderId: order.id }, transaction });
    for (const item of items) {
      const [updated] = await Product.update(
        { stock: literal(`stock - ${Number(item.quantity)}`) },
        { where: { id: item.productId, stock: { [Op.gte]: item.quantity } }, transaction },
      );
      if (updated === 0) console.warn(`Pedido ${order.id}: sin stock suficiente del producto ${item.productId}`);
    }
  });
}

async function aplicarResultadoDePago(order, { status, amountCents, paymentId }) {
  if (status === 'SUCCESS') {
    await marcarPagado(order, { amountCents, paymentId });
  } else if (ESTADOS_FALLIDOS.includes(status) && order.status === 'pendiente') {
    await order.update({ status: 'cancelado' });
  }
  return order.reload();
}

// El estado siempre se confirma consultando a SiPago: el aviso no viene firmado.
async function sincronizarOrden(order) {
  const { data } = await llamarSipago(`/api/v2/orders/${encodeURIComponent(order.providerOrderId)}`);
  const attributes = data.attributes;
  return aplicarResultadoDePago(order, {
    status: attributes.status,
    amountCents: Number(attributes.price?.amount),
    paymentId: attributes.payment?.id ? String(attributes.payment.id) : null,
  });
}

// Respaldo del aviso de SiPago: consulta los pedidos que siguen pendientes.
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
  crearLinkDePago,
  sincronizarOrden,
  sincronizarOrdenesPendientes,
  sipagoConfigurado,
  tokenDeAvisoValido,
};