// Validacion de los datos de entrega de un pedido
const PROVINCIAS = [
  'Buenos Aires', 'CABA', 'Catamarca', 'Chaco', 'Chubut', 'Córdoba', 'Corrientes',
  'Entre Ríos', 'Formosa', 'Jujuy', 'La Pampa', 'La Rioja', 'Mendoza', 'Misiones',
  'Neuquén', 'Río Negro', 'Salta', 'San Juan', 'San Luis', 'Santa Cruz', 'Santa Fe',
  'Santiago del Estero', 'Tierra del Fuego', 'Tucumán',
];

const METODOS = ['envio', 'retiro'];
const texto = (valor) => String(valor ?? '').trim();

function envioADomicilioHabilitado() {
  return process.env.ENVIO_A_DOMICILIO === 'true';
}

function validarEnvio(envio) {
  if (!envio || typeof envio !== 'object') return { error: 'Faltan los datos de entrega' };

  const deliveryMethod = texto(envio.deliveryMethod);
  if (!METODOS.includes(deliveryMethod)) return { error: 'Elegí cómo querés recibir el pedido' };

  if (deliveryMethod === 'envio' && !envioADomicilioHabilitado()) {
    return { error: 'Por ahora no hacemos envíos: el pedido se retira en Hurlingham' };
  }

  // Para retiro, nombre, teléfono y DNI son opcionales (el cliente coordina por WhatsApp)
  const opcional = deliveryMethod === 'retiro';

  const recipientName = texto(envio.recipientName);
  if ((recipientName || !opcional) && (recipientName.length < 3 || recipientName.length > 100)) {
    return { error: 'Ingresá el nombre y apellido de quien recibe' };
  }

  const phone = texto(envio.phone).replace(/[^\d+]/g, '');
  if ((phone || !opcional) && !/^\+?\d{8,15}$/.test(phone)) return { error: 'Ingresá un teléfono válido, con código de área' };

  const dni = texto(envio.dni).replace(/\D/g, '');
  if ((dni || !opcional) && !/^\d{7,8}$/.test(dni)) return { error: 'Ingresá un DNI válido (7 u 8 números)' };

  const notes = texto(envio.notes);
  if (notes.length > 500) return { error: 'Las indicaciones son demasiado largas (máximo 500 caracteres)' };

  const datos = {
    deliveryMethod,
    recipientName: recipientName || null,
    phone: phone || null,
    dni: dni || null,
    notes: notes || null,
    address: null, city: null, province: null, postalCode: null,
  };

  if (deliveryMethod === 'envio') {
    const address = texto(envio.address);
    if (address.length < 5 || address.length > 200) return { error: 'Ingresá la dirección completa (calle, número, piso)' };

    const city = texto(envio.city);
    if (city.length < 2 || city.length > 100) return { error: 'Ingresá la localidad' };

    const province = texto(envio.province);
    if (!PROVINCIAS.includes(province)) return { error: 'Elegí una provincia' };

    const postalCode = texto(envio.postalCode).toUpperCase().replace(/\s/g, '');
    if (!/^[A-Z]?\d{4}[A-Z]{0,3}$/.test(postalCode)) return { error: 'Ingresá un código postal válido (ej: 1686)' };

    Object.assign(datos, { address, city, province, postalCode });
  }

  return { datos };
}

function resumenEnvio(order) {
  if (!order?.deliveryMethod) return 'Entrega: sin datos';
  const lineas = [
    `Entrega: ${order.deliveryMethod === 'retiro' ? 'Retiro en Hurlingham' : 'Envío a domicilio'}`,
    order.recipientName && `Recibe: ${order.recipientName}`,
    order.phone && `Teléfono: ${order.phone}`,
    order.dni && `DNI: ${order.dni}`,
  ].filter(Boolean);
  if (order.deliveryMethod === 'envio') {
    lineas.push(`Dirección: ${order.address}`);
    lineas.push(`Localidad: ${order.city}, ${order.province} (${order.postalCode})`);
  }
  if (order.notes) lineas.push(`Indicaciones: ${order.notes}`);
  return lineas.join('\n');
}

module.exports = { PROVINCIAS, envioADomicilioHabilitado, validarEnvio, resumenEnvio };