const METODOS_PAGO = ['sipago', 'transferencia'];

function descuentoTransferencia() {
  const porcentaje = Number(process.env.DESCUENTO_TRANSFERENCIA ?? 15);
  return Number.isFinite(porcentaje) && porcentaje > 0 && porcentaje < 100 ? porcentaje : 0;
}

function cuotasSinInteres() {
  const cuotas = Number(process.env.CUOTAS_SIN_INTERES || 0);
  return Number.isInteger(cuotas) && cuotas > 1 ? cuotas : 0;
}

const CUPONES = {
  SUDHUR20: 20,
  ATUNH20: 20,
  POLOHUR15: 15,
  UNAHUR15: 15,
  UIO15: 15,
  CREDICOOP15: 15,
  RED15: 15,
};

function normalizarCupon(codigo) {
  return String(codigo ?? '').toUpperCase().replace(/[\s%]/g, '');
}

function buscarCupon(codigo) {
  const normalizado = normalizarCupon(codigo);
  const porcentaje = CUPONES[normalizado];
  return porcentaje ? { codigo: normalizado, porcentaje } : null;
}

function calcularDescuento(subtotal, metodoPago, cupon = null) {
  if (metodoPago !== 'transferencia') return { monto: 0, porcentaje: 0, codigo: null };
  const porcentaje = Math.max(descuentoTransferencia(), cupon?.porcentaje ?? 0);
  return {
    monto: Math.round(subtotal * porcentaje) / 100,
    porcentaje,
    codigo: cupon?.codigo ?? null,
  };
}

function etiquetaDescuento(order) {
  return order.discountCode ? `Descuento con cupón ${order.discountCode}` : 'Descuento por transferencia';
}

function datosTransferencia() {
  const datos = {
    titular: process.env.TRANSFER_TITULAR || '',
    cuit: process.env.TRANSFER_CUIT || '',
    banco: process.env.TRANSFER_BANCO || '',
    cbu: process.env.TRANSFER_CBU || '',
    alias: process.env.TRANSFER_ALIAS || '',
  };
  return datos.titular && (datos.cbu || datos.alias) ? datos : null;
}

module.exports = {
  METODOS_PAGO, buscarCupon, calcularDescuento, cuotasSinInteres, datosTransferencia, descuentoTransferencia, etiquetaDescuento,
};