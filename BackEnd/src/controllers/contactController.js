const { ContactMessage } = require('../models');
const { queueEmail, sendPendingEmails } = require('../services/mail.service');

const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOPICS = new Set(['Cursos', 'Productos', 'Ser instructor', 'Otro']);

const clean = (value, maxLength) => (
  typeof value === 'string' ? value.trim().slice(0, maxLength) : ''
);

exports.create = async (req, res) => {
  const name = clean(req.body?.name, 100);
  const email = clean(req.body?.email, 254).toLowerCase();
  const topic = clean(req.body?.topic, 30);
  const message = clean(req.body?.message, 4000);

  if (!name || !EMAIL_FORMAT.test(email) || !TOPICS.has(topic) || !message) {
    return res.status(400).json({ error: 'Revisá los datos del formulario' });
  }

  await ContactMessage.create({ name, email, topic, message });

  if (process.env.CONTACT_TO) {
    await queueEmail({
      to: process.env.CONTACT_TO,
      replyTo: email,
      subject: `Consulta web (${topic}): ${name.replace(/[\r\n]+/g, ' ')}`,
      body: `Nombre: ${name}\nCorreo: ${email}\nTema: ${topic}\n\n${message}`,
    });
    sendPendingEmails().catch(console.error);
  }

  res.status(201).json({ ok: true });
};

exports.getAll = async (req, res) => {
  const messages = await ContactMessage.findAll({ order: [['createdAt', 'DESC']], limit: 200 });
  res.json(messages);
};