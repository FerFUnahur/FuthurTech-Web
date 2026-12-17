// Deja solo números (y un + inicial) y valida que tenga entre 8 y 15 dígitos
function normalizarTelefono(valor) {
  if (typeof valor !== 'string') return '';
  const limpio = valor.trim().replace(/[^\d+]/g, '');
  return limpio.replace(/(?!^)\+/g, '');
}

function telefonoValido(valor) {
  return /^\+?\d{8,15}$/.test(normalizarTelefono(valor));
}

module.exports = { normalizarTelefono, telefonoValido };
