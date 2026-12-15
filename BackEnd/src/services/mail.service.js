const { Op } = require('sequelize');
const { Email } = require('../models');
const { plantillaHtml } = require('./mail.template');

const MAX_ATTEMPTS = 10;
const MAX_DELAY = 6 * 60 * 60 * 1000;
let sending = false;

async function queueEmail({ to, subject, body, replyTo = null, attachment = null, orderId = null }, options = {}) {
  return Email.create({ recipient: to, subject, body, replyTo, attachment, orderId }, options);
}

async function adjuntos(email) {
  if (email.attachment === 'comprobante' && email.orderId) {
    const { generarComprobante } = require('./comprobante.service');
    const pdf = await generarComprobante(email.orderId);
    return [{ filename: `comprobante-pedido-${email.orderId}.pdf`, content: pdf.toString('base64') }];
  }
  return [];
}

async function deliver(email) {
  const attachments = await adjuntos(email);
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      // Evita que un reintento mande el mismo correo dos veces.
      'Idempotency-Key': `email-${email.id}`,
    },
    body: JSON.stringify({
      html: plantillaHtml(email.subject, email.body),
      from: process.env.MAIL_FROM,
      to: [email.recipient],
      subject: email.subject,
      text: email.body,
      ...(email.replyTo ? { reply_to: email.replyTo } : {}),
      ...(attachments.length ? { attachments } : {}),
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Resend respondió ${response.status} ${detail.slice(0, 200)}`);
  }
}

async function sendPendingEmails() {
  if (sending || !process.env.RESEND_API_KEY || !process.env.MAIL_FROM) return;
  sending = true;
  try {
    const pending = await Email.findAll({
      where: {
        sentAt: null,
        attempts: { [Op.lt]: MAX_ATTEMPTS },
        nextAttemptAt: { [Op.lte]: new Date() },
      },
      order: [['id', 'ASC']],
      limit: 20,
    });

    for (const email of pending) {
      try {
        await deliver(email);
        await email.update({ sentAt: new Date() });
      } catch (error) {
        // Cada fallo espera el doble que el anterior, hasta 6 horas.
        const attempts = email.attempts + 1;
        const delay = Math.min(2 ** attempts * 60000, MAX_DELAY);
        await email.update({ attempts, nextAttemptAt: new Date(Date.now() + delay) });
        console.error(`Correo ${email.id} no enviado (intento ${attempts}): ${error.message}`);
      }
    }
  } finally {
    sending = false;
  }
}

module.exports = { queueEmail, sendPendingEmails };