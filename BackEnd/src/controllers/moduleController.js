const { Module, Course } = require('../models');

const EDITABLE_FIELDS = ['title', 'description', 'order'];
const pick = (body) => Object.fromEntries(
  EDITABLE_FIELDS.filter((field) => body?.[field] !== undefined).map((field) => [field, body[field]]),
);

const canManage = (user, course) => Boolean(
  course && (user.role === 'admin' || course.instructorId === user.id)
);

exports.create = async (req, res) => {
  const course = await Course.findByPk(req.params.courseId);
  if (!course) return res.status(404).json({ error: 'Curso no encontrado' });
  if (!canManage(req.user, course)) {
    return res.status(403).json({ error: 'No autorizado' });
  }
  const mod = await Module.create({ ...pick(req.body), courseId: course.id });
  res.status(201).json(mod);
};

exports.update = async (req, res) => {
  const mod = await Module.findByPk(req.params.id);
  if (!mod) return res.status(404).json({ error: 'Módulo no encontrado' });
  if (!canManage(req.user, await Course.findByPk(mod.courseId))) {
    return res.status(403).json({ error: 'No autorizado' });
  }
  await mod.update(pick(req.body));
  res.json(mod);
};

exports.remove = async (req, res) => {
  const mod = await Module.findByPk(req.params.id);
  if (!mod) return res.status(404).json({ error: 'Módulo no encontrado' });
  if (!canManage(req.user, await Course.findByPk(mod.courseId))) {
    return res.status(403).json({ error: 'No autorizado' });
  }
  await mod.destroy();
  res.json({ message: 'Módulo eliminado' });
};