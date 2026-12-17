const { telefonoValido, normalizarTelefono } = require('../utils/telefono');
const { User, Order, Enrollment, Certificate, Course, LessonProgress } = require('../models');

const ROLES = ['student', 'instructor', 'admin'];

exports.getAll = async (req, res) => {
  const where = {};
  if (req.query.role !== undefined) {
    if (!ROLES.includes(req.query.role)) return res.status(400).json({ error: 'Rol inválido' });
    where.role = req.query.role;
  }
  const users = await User.findAll({
    where,
    attributes: { exclude: ['password'] },
    order: [['name', 'ASC']],
  });
  res.json(users);
};

exports.getById = async (req, res) => {
  const user = await User.findByPk(req.params.id, { attributes: { exclude: ['password'] } });
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
  res.json(user);
};

exports.update = async (req, res) => {
  const user = await User.findByPk(req.params.id);
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
  
  // Solo el admin de la propia sesión y el usuario propietario pueden editar
  if (req.user.id !== user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'No puedes editar este usuario' });
  }

  const { role, active, name, email, avatar, bio, birthDate, phone } = req.body;
  const updates = {};

  // Los usuarios solo pueden editar sus propios datos (excepto email)
  if (req.user.id === user.id) {
    if (name !== undefined) updates.name = name;
    if (avatar !== undefined) updates.avatar = avatar;
    if (bio !== undefined) updates.bio = bio;
    if (birthDate !== undefined) updates.birthDate = birthDate || null;
    if (phone !== undefined) {
      if (phone && !telefonoValido(phone)) {
        return res.status(400).json({ error: 'Ingresá un teléfono válido, con código de área' });
      }
      updates.phone = phone ? normalizarTelefono(phone) : null;
    }
    // No permitir que un admin se desactive a sí mismo
    if (active !== undefined && req.user.id === user.id && !active && req.user.role === 'admin') {
      return res.status(403).json({ error: 'No puedes desactivarte a ti mismo' });
    }
  } else if (req.user.role === 'admin') {
    if (role !== undefined) {
      // Solo un único admin permitido - no permitir crear más admins
      if (role === 'admin') {
        const adminCount = await User.count({ where: { role: 'admin' } });
        if (adminCount >= 1 && user.role !== 'admin') {
          return res.status(403).json({ error: 'Solo puede haber un único administrador en la plataforma' });
        }
      }
      updates.role = role;
    }
    if (active !== undefined) updates.active = active;
    // No permitir desactivar a otro admin
    if (active !== undefined && !active && user.role === 'admin' && req.user.id !== user.id) {
      return res.status(403).json({ error: 'No puedes desactivar a otro administrador' });
    }
  } else {
    return res.status(403).json({ error: 'No tienes permisos para editar este usuario' });
  }

  await user.update(updates);
  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone || '',
      role: user.role,
      avatar: user.avatar,
      bio: user.bio,
      birthDate: user.birthDate,
      active: user.active,
    },
  });
};

exports.remove = async (req, res) => {
  const user = await User.findByPk(req.params.id);
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

  if (user.id === req.user.id) {
    return res.status(400).json({ error: 'No podés eliminar tu propia cuenta' });
  }
  if (user.role === 'admin') {
    return res.status(403).json({ error: 'No se puede eliminar al administrador' });
  }

  const [pedidos, inscripciones, certificados, cursos] = await Promise.all([
    Order.count({ where: { userId: user.id } }),
    Enrollment.count({ where: { userId: user.id } }),
    Certificate.count({ where: { userId: user.id } }),
    Course.count({ where: { instructorId: user.id } }),
  ]);
  if (pedidos || inscripciones || certificados || cursos) {
    return res.status(409).json({
      error: 'Este usuario tiene pedidos, cursos o certificados. Para quitarle el acceso, desactivá la cuenta en lugar de eliminarla.',
    });
  }

  await LessonProgress.destroy({ where: { userId: user.id } });
  await user.destroy();
  res.json({ message: 'Usuario eliminado' });
};
