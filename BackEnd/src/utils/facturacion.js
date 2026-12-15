// Datos de facturación del comprador
const { PROVINCIAS } = require('./envio');

const TIPOS_DOCUMENTO = ['DNI', 'CUIT', 'CUIL'];
const CONDICIONES_IVA = {
  consumidor_final: 'Consumidor final',
  monotributista: 'Monotributista',
  responsable_inscripto: 'Responsable inscripto',
  exento: 'Exento',
};
const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const texto = (valor) => String(valor ?? '').trim();

// Digito verificador de CUIT/CUIL
function cuitValido(numero) {
  if (!/^\d{11}$/.test(numero)) return false;
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce((total, peso, i) => total + peso * Number(numero[i]), 0);
  let digito = 11 - (suma % 11);
  if (digito === 11) digito = 0;
  if (digito === 10) digito = 9;
  return digito === Number(numero[10]);
}

// Devuelve { datos } listos para guardar en el pedido, o { error }
function validarFacturacion(f) {
  if (!f || typeof f !== 'object') return { error: 'Faltan los datos de facturación' };

  const billingName = texto(f.name);
  if (billingName.length < 3 || billingName.length > 100) {
    return { error: 'Ingresá el nombre y apellido (o la razón social) para la factura' };
  }

  const billingDocType = texto(f.docType).toUpperCase();
  if (!TIPOS_DOCUMENTO.includes(billingDocType)) return { error: 'Elegí el tipo de documento' };

  const billingDocNumber = texto(f.docNumber).replace(/\D/g, '');
  if (billingDocType === 'DNI' && !/^\d{7,8}$/.test(billingDocNumber)) {
    return { error: 'Ingresá un DNI válido (7 u 8 números)' };
  }
  if (billingDocType !== 'DNI' && !cuitValido(billingDocNumber)) {
    return { error: `Ingresá un ${billingDocType} válido (11 números)` };
  }

  const billingTaxCondition = texto(f.taxCondition) || 'consumidor_final';
  if (!CONDICIONES_IVA[billingTaxCondition]) return { error: 'Elegí la condición frente al IVA' };
  if (billingTaxCondition !== 'consumidor_final' && billingDocType !== 'CUIT') {
    return { error: 'Para esa condición frente al IVA, ingresá el CUIT' };
  }

  const billingAddress = texto(f.address);
  if (billingAddress.length < 5 || billingAddress.length > 200) {
    return { error: 'Ingresá el domicilio de facturación (calle y número)' };
  }
  const billingCity = texto(f.city);
  if (billingCity.length < 2 || billingCity.length > 100) return { error: 'Ingresá la localidad de facturación' };

  const billingProvince = texto(f.province);
  if (!PROVINCIAS.includes(billingProvince)) return { error: 'Elegí la provincia de facturación' };

  const billingPostalCode = texto(f.postalCode).toUpperCase().replace(/\s/g, '');
  if (!/^[A-Z]?\d{4}[A-Z]{0,3}$/.test(billingPostalCode)) {
    return { error: 'Ingresá un código postal válido (ej: 1686)' };
  }

  const billingEmail = texto(f.email).toLowerCase();
  if (!EMAIL_VALIDO.test(billingEmail) || billingEmail.length > 150) {
    return { error: 'Ingresá un correo válido para enviarte la factura' };
  }

  return {
    datos: {
      billingName, billingDocType, billingDocNumber, billingTaxCondition,
      billingAddress, billingCity, billingProvince, billingPostalCode, billingEmail,
    },
  };
}

// CUIT/CUIL con guiones
function formatoDocumento(tipo, numero) {
  if (tipo !== 'DNI' && /^\d{11}$/.test(numero || '')) {
    return `${numero.slice(0, 2)}-${numero.slice(2, 10)}-${numero.slice(10)}`;
  }
  return numero || '';
}

// Texto con los datos de facturación, para los mails
function resumenFacturacion(order) {
  if (!order?.billingName) return 'Facturación: sin datos';
  return [
    `Facturar a: ${order.billingName}`,
    `${order.billingDocType}: ${formatoDocumento(order.billingDocType, order.billingDocNumber)}`,
    `Condición IVA: ${CONDICIONES_IVA[order.billingTaxCondition] ?? order.billingTaxCondition}`,
    `Domicilio fiscal: ${order.billingAddress}, ${order.billingCity}, ${order.billingProvince} (${order.billingPostalCode})`,
    `Mail para la factura: ${order.billingEmail}`,
  ].join('\n');
}

module.exports = { CONDICIONES_IVA, TIPOS_DOCUMENTO, cuitValido, formatoDocumento, resumenFacturacion, validarFacturacion };