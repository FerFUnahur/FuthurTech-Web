const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { JWT_SECRET } = require('../middleware/auth');
const { normalizarTelefono, telefonoValido } = require('../utils/telefono');

const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const publicUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  phone: user.phone || '',
  role: user.role,
  avatar: user.avatar,
  bio: user.bio,
  birthDate: user.birthDate,
});

exports.register = async (req, res) => {
  try {
    const { name, password, birthDate } = req.body ?? {};
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';

    if (typeof name !== 'string' || name.trim().length < 3) {
      return res.status(400).json({ error: 'El nombre debe tener al menos 3 caracteres' });
    }
    if (!EMAIL_FORMAT.test(email)) {
      return res.status(400).json({ error: 'Ingresá un email válido' });
    }
    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
    }
    if (!telefonoValido(req.body?.phone)) {
      return res.status(400).json({ error: 'Ingresá un teléfono válido, con código de área' });
    }

    const exists = await User.findOne({ where: { email } });
    if (exists) return res.status(400).json({ error: 'El email ya está registrado' });

    const hashed = await bcrypt.hash(password, 10);
    // El rol NUNCA se toma del pedido: toda cuenta nueva es de estudiante.
    // Los instructores los asigna un administrador desde el panel.
    const user = await User.create({
      name: name.trim(), email, phone: normalizarTelefono(req.body.phone), password: hashed, role: 'student', birthDate: birthDate || null,
    });
    const token = jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ token, user: publicUser(user) });
  } catch (error) {
    if (error.name === 'SequelizeValidationError') {
      return res.status(400).json({ error: error.errors[0].message });
    }
    res.status(500).json({ error: 'Error al registrar usuario' });
  }
};

exports.login = async (req, res) => {
  try {
    const { password } = req.body ?? {};
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email || typeof password !== 'string') {
      return res.status(400).json({ error: 'Credenciales inválidas' });
    }
    const user = await User.findOne({ where: { email } });
    if (!user) return res.status(400).json({ error: 'Credenciales inválidas' });
    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).json({ error: 'Credenciales inválidas' });
    if (!user.active) return res.status(403).json({ error: 'Tu cuenta está desactivada' });
    const token = jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: publicUser(user) });
  } catch (error) {
    res.status(500).json({ error: 'Error al iniciar sesión' });
  }
};

exports.me = async (req, res) => {
  res.json({ user: publicUser(req.user) });
};