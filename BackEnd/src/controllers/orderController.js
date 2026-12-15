const sequelize = require('../config/database');
const { Order, OrderItem, Product, User } = require('../models');
const {
  aplicarResultadoDePago, confirmarPago, crearLinkDePago, sincronizarOrden, sipagoConfigurado,
} = require('../services/sipago.service');
const { avisarPedidoPorTransferencia } = require('../services/transferencia.service');
const { envioADomicilioHabilitado, validarEnvio } = require('../utils/envio');
const { validarFacturacion } = require('../utils/facturacion');
const { generarComprobante } = require('../services/comprobante.service');
const {
  METODOS_PAGO, buscarCupon, calcularDescuento, cuotasSinInteres, datosTransferencia, descuentoTransferencia,
} = require('../config/pagos');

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

  const { items, shipping, billing } = req.body ?? {};
  const paymentMethod = req.body?.paymentMethod ?? 'sipago';
  if (!METODOS_PAGO.includes(paymentMethod)) {
    return res.status(400).json({ error: 'Elegí una forma de pago' });
  }
  if (paymentMethod === 'transferencia' && !datosTransferencia()) {
    return res.status(400).json({ error: 'El pago por transferencia no está disponible' });
  }

  let cupon = null;
  if (req.body?.couponCode) {
    if (paymentMethod !== 'transferencia') {
      return res.status(400).json({ error: 'Los cupones son válidos solo pagando por transferencia' });
    }
    cupon = buscarCupon(req.body.couponCode);
    if (!cupon) return res.status(400).json({ error: 'El cupón no es válido' });
  }

  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    return res.status(400).json({ error: 'El carrito está vacío o no es válido' });
  }

  const envio = validarEnvio(shipping);
  if (envio.error) return res.status(400).json({ error: envio.error });
  
  const facturacion = validarFacturacion(billing);
  if (facturacion.error) return res.status(400).json({ error: facturacion.error });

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
  let subtotal = 0;
  for (const [productId, quantity] of quantities) {
    const product = await Product.findByPk(productId);
    if (!product) return res.status(404).json({ error: `Producto ${productId} no encontrado` });
    if (product.stock < quantity) {
      return res.status(409).json({ error: `No hay stock suficiente de ${product.name}` });
    }
    subtotal += product.price * quantity;
    lines.push({ product, quantity });
  }
  subtotal = Math.round(subtotal * 100) / 100;

  const descuento = calcularDescuento(subtotal, paymentMethod, cupon);
  const discount = descuento.monto;
  const total = Math.round((subtotal - discount) * 100) / 100;

  const order = await sequelize.transaction(async (transaction) => {
    const created = await Order.create(
      {
        userId: req.user.id,
        status: 'pendiente',
        paymentMethod,
        subtotal,
        discount,
        discountCode: descuento.codigo,
        total,
        ...envio.datos,
        ...facturacion.datos
      },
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
  let transferencia = null;
  if (paymentMethod === 'transferencia') {
    transferencia = datosTransferencia();
    await avisarPedidoPorTransferencia(order).catch((error) => {
      console.error(`Pedido ${order.id}: no se pudieron preparar los mails de transferencia: ${error.message}`);
    });
  } else if (sipagoConfigurado()) {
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
  res.status(201).json({ ...result.toJSON(), paymentUrl, transferencia });
};

exports.updateStatus = async (req, res) => {
  const order = await Order.findByPk(req.params.id);
  if (!order) return res.status(404).json({ error: 'Pedido no encontrado' });
  const status = req.body?.status;
  if (!ORDER_STATUSES.includes(status)) {
    return res.status(400).json({ error: 'Estado inválido' });
  }

  if (status === 'pagado' && order.status === 'pendiente') {
    return res.json(await confirmarPago(order));
  }

  await order.update({ status });
  res.json(order);
};

exports.paymentOptions = async (req, res) => {
  res.json({
    envioADomicilio: envioADomicilioHabilitado(),
    sipago: sipagoConfigurado(),
    transferencia: Boolean(datosTransferencia()),
    cuotasSinInteres: cuotasSinInteres(),
    descuentoTransferencia: descuentoTransferencia(),
  });
};

// Valida un cupón desde el carrito (no revela la lista de cupones)
exports.checkCoupon = async (req, res) => {
  const cupon = buscarCupon(req.params.code);
  if (!cupon) return res.status(404).json({ error: 'El cupón no es válido' });
  res.json(cupon);
};

// Datos para transferir de un pedido propio que todavía no se pagó
exports.transferInfo = async (req, res) => {
  const order = await Order.findByPk(req.params.id);
  if (!order) return res.status(404).json({ error: 'Pedido no encontrado' });
  if (req.user.role !== 'admin' && order.userId !== req.user.id) {
    return res.status(403).json({ error: 'No autorizado' });
  }
  const datos = datosTransferencia();
  if (order.paymentMethod !== 'transferencia' || !datos) {
    return res.status(409).json({ error: 'Este pedido no se paga por transferencia' });
  }
  res.json({ orderId: order.id, total: order.total, status: order.status, ...datos });
};

exports.receipt = async (req, res) => {
  const order = await Order.findByPk(req.params.id);
  if (!order) return res.status(404).json({ error: 'Pedido no encontrado' });
  if (req.user.role !== 'admin' && order.userId !== req.user.id) {
    return res.status(403).json({ error: 'No autorizado' });
  }
  if (!['pagado', 'enviado', 'entregado'].includes(order.status)) {
    return res.status(409).json({ error: 'El comprobante está disponible cuando el pedido está pagado' });
  }
  const pdf = await generarComprobante(order.id);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="comprobante-pedido-${order.id}.pdf"`);
  res.send(pdf);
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