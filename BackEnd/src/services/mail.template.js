// Plantilla HTML de los mails de FuthurTech
const COLORES = {
  verde: '#00A859',
  azul: '#0096C7',
  azulOscuro: '#0074A3',
  fondo: '#F4F7FA',
  texto: '#212529',
  gris: '#6C757D',
  borde: '#E3E8EE',
};

const FUENTE = "'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

function escapar(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Convierte los links de un texto (ya escapado) en <a>
function enlazar(textoEscapado) {
  return textoEscapado.replace(/(https?:\/\/[^\s<]+)/g,
    `<a href="$1" style="color:${COLORES.azul};text-decoration:underline;">$1</a>`);
}

function boton(url) {
  const u = escapar(url);
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px;">
      <tr><td bgcolor="${COLORES.verde}" style="border-radius:6px;">
        <a href="${u}" style="display:inline-block;padding:12px 28px;font-family:${FUENTE};font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;">Ver en FuthurTech</a>
      </td></tr>
    </table>`;
}

function recuadroDatos(filas) {
  const celdas = filas.map(([etiqueta, valor]) => `
      <tr>
        <td style="padding:6px 12px 6px 0;font-family:${FUENTE};font-size:14px;color:${COLORES.gris};white-space:nowrap;vertical-align:top;">${escapar(etiqueta)}</td>
        <td style="padding:6px 0;font-family:${FUENTE};font-size:14px;color:${COLORES.texto};font-weight:600;">${enlazar(escapar(valor))}</td>
      </tr>`).join('');
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 20px;background:${COLORES.fondo};border-left:4px solid ${COLORES.verde};border-radius:6px;">
      <tr><td style="padding:12px 16px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0">${celdas}</table>
      </td></tr>
    </table>`;
}

function lista(items) {
  const lis = items.map((i) => `<li style="margin:0 0 6px;">${enlazar(escapar(i))}</li>`).join('');
  return `<ul style="margin:0 0 16px;padding-left:20px;font-family:${FUENTE};font-size:15px;line-height:1.5;color:${COLORES.texto};">${lis}</ul>`;
}

function parrafo(lineas) {
  const html = lineas.map((l) => enlazar(escapar(l))).join('<br>');
  return `<p style="margin:0 0 16px;font-family:${FUENTE};font-size:15px;line-height:1.6;color:${COLORES.texto};">${html}</p>`;
}

// Pasa el texto plano a bloques HTML
function cuerpoHtml(texto) {
  const lineas = String(texto ?? '').replace(/\r\n/g, '\n').split('\n');
  const bloques = [];
  let actual = null; // { tipo, items }

  const cerrar = () => {
    if (!actual) return;
    if (actual.tipo === 'datos') bloques.push(recuadroDatos(actual.items));
    if (actual.tipo === 'lista') bloques.push(lista(actual.items));
    if (actual.tipo === 'parrafo') bloques.push(parrafo(actual.items));
    actual = null;
  };

  for (const cruda of lineas) {
    const linea = cruda.trim();

    if (!linea) { cerrar(); continue; }

    if (/^https?:\/\/\S+$/.test(linea)) { cerrar(); bloques.push(boton(linea)); continue; }

    const item = linea.match(/^[-•]\s+(.+)$/);
    if (item) {
      if (actual?.tipo !== 'lista') { cerrar(); actual = { tipo: 'lista', items: [] }; }
      actual.items.push(item[1]);
      continue;
    }

    const dato = linea.match(/^([^:]{2,30}):\s+(.+)$/);
    if (dato && !/^https?$/i.test(dato[1])) {
      if (actual?.tipo !== 'datos') { cerrar(); actual = { tipo: 'datos', items: [] }; }
      actual.items.push([dato[1], dato[2]]);
      continue;
    }

    if (actual?.tipo !== 'parrafo') { cerrar(); actual = { tipo: 'parrafo', items: [] }; }
    actual.items.push(linea);
  }
  cerrar();
  return bloques.join('\n');
}

function plantillaHtml(asunto, texto) {
  const sitio = process.env.PUBLIC_URL || 'http://localhost:5173';
  const logo = process.env.MAIL_LOGO_URL; // URL pública del logo (opcional)
  const anio = new Date().getFullYear();

  const marca = logo
    ? `<img src="${escapar(logo)}" alt="FuthurTech" height="36" style="display:block;border:0;height:36px;">`
    : `<span style="font-family:${FUENTE};font-size:26px;font-weight:800;color:#ffffff;letter-spacing:0.3px;">Futhur<span style="color:#B8F5D6;">Tech</span></span>`;

  // Texto corto que algunos correos muestran al lado del asunto
  const previa = escapar(String(texto ?? '').replace(/\s+/g, ' ').trim().slice(0, 110));

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="color-scheme" content="light">
<title>${escapar(asunto)}</title>
</head>
<body style="margin:0;padding:0;background:${COLORES.fondo};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${previa}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORES.fondo}">
  <tr><td align="center" style="padding:24px 12px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:#ffffff;border-radius:10px;overflow:hidden;border:1px solid ${COLORES.borde};">

      <tr><td bgcolor="${COLORES.azul}" style="padding:22px 32px;background:${COLORES.azul};background-image:linear-gradient(135deg, ${COLORES.azul} 0%, ${COLORES.azulOscuro} 100%);">
        <a href="${escapar(sitio)}" style="text-decoration:none;">${marca}</a>
      </td></tr>
      <tr><td bgcolor="${COLORES.verde}" style="height:4px;line-height:4px;font-size:0;">&nbsp;</td></tr>

      <tr><td style="padding:32px 32px 8px;">
        <h1 style="margin:0 0 20px;font-family:${FUENTE};font-size:22px;line-height:1.3;font-weight:700;color:${COLORES.azulOscuro};">${escapar(asunto)}</h1>
        ${cuerpoHtml(texto)}
      </td></tr>

      <tr><td style="padding:20px 32px 28px;border-top:1px solid ${COLORES.borde};">
        <p style="margin:0 0 6px;font-family:${FUENTE};font-size:13px;color:${COLORES.gris};">
          <strong style="color:${COLORES.texto};">FuthurTech</strong> · Educación y robótica para el futuro
        </p>
        <p style="margin:0;font-family:${FUENTE};font-size:13px;color:${COLORES.gris};">
          <a href="${escapar(sitio)}" style="color:${COLORES.azul};text-decoration:none;">${escapar(sitio.replace(/^https?:\/\//, ''))}</a> · © ${anio} FUTHUR TECH SA
        </p>
      </td></tr>

    </table>
  </td></tr>
</table>
</body>
</html>`;
}

module.exports = { plantillaHtml };