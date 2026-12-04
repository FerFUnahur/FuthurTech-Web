const sequelize = require('../config/database');
const { Order, OrderItem, Product, User } = require('../models');
const {
  aplicarResultadoDePago, crearLinkDePago, sincronizarOrden, sipagoConfigurado,
} = require('../services/sipago.service');
const { validarEnvio } = require('../utils/envio');

const ORDER_STATUSES = ['pendiente', 'pagado', 'enviado', 'entregado', 'cancelado', 'revision'];
const DATOS_COMPRADOR = { model: User, attributes: ['id', 'name', 'email'] };

exports.getAll = async (req, res) => {
  const orders = await Order.findAll({
    where: req.user.role === 'admin' ? {} : { userId: req.user.id },
    include: [{ model: OrderItem, include: [Product] }, DATOS_COMPRADOR],
    order: [['createdAt', 'DESC']],
  });
  res.json(orders);
};

exports.getById = async (req, res) => {
  const order = await Order.findByPk(req.params.id, {
    include: [{ model: OrderItem, include: [Product] }, DATOS_COMPRADOR],
  });
  if (!order) return res.status(404).json({ error: 'Pedido no encontrado' });
  if (req.user.role !== 'admin' && order.userId !== req.user.id) {
    return res.status(403).json({ error: 'No autorizado' });
  }
  res.json(order);
};

exports.create = async (req, res) => {
  if (req.user.role === 'admin') {
    return res.status(403).json({ error: 'Los administradores no pueden realizar compras' });
  }

  const { items, shipping } = req.body ?? {};
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    return res.status(400).json({ error: 'El carrito está vacío o no es válido' });
  }

  const envio = validarEnvio(shipping);
  if (envio.error) return res.status(400).json({ error: envio.error });

  const quantities = new Map();
  for (const item of items) {
    const productId = Number(item?.productId);
    const quantity = Number(item?.quantity);
    if (!Number.isInteger(productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      return res.status(400).json({ error: 'Cantidad inválida en el carrito' });
    }
    quantities.set(productId, (quantities.get(productId) || 0) + quantity);
  }

  const lines = [];
  let total = 0;
  for (const [productId, quantity] of quantities) {
    const product = await Product.findByPk(productId);
    if (!product) return res.status(404).json({ error: `Producto ${productId} no encontrado` });
    if (product.stock < quantity) {
      return res.status(409).json({ error: `No hay stock suficiente de ${product.name}` });
    }
    total += product.price * quantity;
    lines.push({ product, quantity });
  }

  const order = await sequelize.transaction(async (transaction) => {
    const created = await Order.create(
      { userId: req.user.id, total: Math.round(total * 100) / 100, status: 'pendiente', ...envio.datos },
      { transaction },
    );
    for (const { product, quantity } of lines) {
      await OrderItem.create(
        { orderId: created.id, productId: product.id, quantity, price: product.price },
        { transaction },
      );
    }
    return created;
  });

  let paymentUrl = null;
  if (sipagoConfigurado()) {
    try {
      paymentUrl = await crearLinkDePago(order, lines);
    } catch (error) {
      console.error(`Pedido ${order.id}: no se pudo crear el pago en SiPago: ${error.message}`);
      await order.update({ status: 'cancelado' });
      return res.status(502).json({ error: 'No se pudo iniciar el pago. Probá de nuevo en unos minutos.' });
    }
  }

  const result = await Order.findByPk(order.id, {
    include: [{ model: OrderItem, include: [Product] }],
  });
  res.status(201).json({ ...result.toJSON(), paymentUrl });
};

exports.updateStatus = async (req, res) => {
  const order = await Order.findByPk(req.params.id);
  if (!order) return res.status(404).json({ error: 'Pedido no encontrado' });
  if (!ORDER_STATUSES.includes(req.body?.status)) {
    return res.status(400).json({ error: 'Estado inválido' });
  }
  await order.update({ status: req.body.status });
  res.json(order);
};

exports.syncStatus = async (req, res) => {
  const order = await Order.findByPk(req.params.id);
  if (!order) return res.status(404).json({ error: 'Pedido no encontrado' });
  if (!order.providerOrderId) {
    return res.status(409).json({ error: 'El pedido no se creó en SiPago' });
  }
  if (!sipagoConfigurado()) return res.status(503).json({ error: 'SiPago no está configurado' });
  const updated = await sincronizarOrden(order);
  res.json({ orderId: updated.id, status: updated.status });
};

exports.simulatePayment = async (req, res) => {
  const order = await Order.findByPk(req.params.id);
  if (!order) return res.status(404).json({ error: 'Pedido no encontrado' });
  const { status = 'SUCCESS', amount } = req.body ?? {};
  const updated = await aplicarResultadoDePago(order, {
    status,
    amountCents: Math.round(Number(amount ?? order.total) * 100),
    paymentId: `sim-${order.id}`,
  });
  res.json({ orderId: updated.id, status: updated.status });
};