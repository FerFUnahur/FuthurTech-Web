const { Order } = require('../models');
const { sincronizarOrden, tokenDeAvisoValido } = require('../services/sipago.service');

exports.sipago = async (req, res) => {
  if (!tokenDeAvisoValido(req.query.token)) {
    return res.status(401).json({ error: 'Token inválido' });
  }

  const uuid = req.body?.data?.order?.uuid;
  if (typeof uuid === 'string') {
    const order = await Order.findOne({ where: { providerOrderId: uuid } });
    if (order) await sincronizarOrden(order);
    else console.warn(`Aviso de SiPago sin pedido asociado: ${uuid}`);
  }
  res.json({ ok: true });
};