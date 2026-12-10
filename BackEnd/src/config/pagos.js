const METODOS_PAGO = ['sipago', 'transferencia'];

function descuentoTransferencia() {
  const porcentaje = Number(process.env.DESCUENTO_TRANSFERENCIA ?? 15);
  return Number.isFinite(porcentaje) && porcentaje > 0 && porcentaje < 100 ? porcentaje : 0;
}

function cuotasSinInteres() {
  const cuotas = Number(process.env.CUOTAS_SIN_INTERES || 0);
  return Number.isInteger(cuotas) && cuotas > 1 ? cuotas : 0;
}

function calcularDescuento(subtotal, metodoPago) {
  const porcentaje = metodoPago === 'transferencia' ? descuentoTransferencia() : 0;
  return Math.round(subtotal * porcentaje) / 100;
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

module.exports = { METODOS_PAGO, calcularDescuento, cuotasSinInteres, datosTransferencia, descuentoTransferencia };