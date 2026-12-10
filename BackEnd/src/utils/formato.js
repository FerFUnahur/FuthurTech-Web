function pesos(valor) {
  const numero = Number(valor) || 0;
  const conCentavos = Math.round(numero * 100) % 100 !== 0;
  return `$${numero.toLocaleString('es-AR', {
    minimumFractionDigits: conCentavos ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

module.exports = { pesos };