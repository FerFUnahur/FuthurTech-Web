const { Lesson, Module, Course } = require('../models');

const EDITABLE_FIELDS = ['title', 'content', 'videoUrl', 'duration', 'order'];
const pick = (body) => Object.fromEntries(
  EDITABLE_FIELDS.filter((field) => body?.[field] !== undefined).map((field) => [field, body[field]]),
);

// Admin, o el instructor dueño del curso al que pertenece el módulo.
async function canManageModule(user, moduleId) {
  if (user.role === 'admin') return true;
  const mod = await Module.findByPk(moduleId);
  if (!mod) return false;
  const course = await Course.findByPk(mod.courseId);
  return Boolean(course && course.instructorId === user.id);
}

exports.create = async (req, res) => {
  const mod = await Module.findByPk(req.params.moduleId);
  if (!mod) return res.status(404).json({ error: 'Módulo no encontrado' });
  if (!await canManageModule(req.user, mod.id)) {
    return res.status(403).json({ error: 'No autorizado' });
  }
  const lesson = await Lesson.create({ ...pick(req.body), moduleId: mod.id });
  res.status(201).json(lesson);
};

exports.update = async (req, res) => {
  const lesson = await Lesson.findByPk(req.params.id);
  if (!lesson) return res.status(404).json({ error: 'Lección no encontrada' });
  if (!await canManageModule(req.user, lesson.moduleId)) {
    return res.status(403).json({ error: 'No autorizado' });
  }
  await lesson.update(pick(req.body));
  res.json(lesson);
};

exports.remove = async (req, res) => {
  const lesson = await Lesson.findByPk(req.params.id);
  if (!lesson) return res.status(404).json({ error: 'Lección no encontrada' });
  if (!await canManageModule(req.user, lesson.moduleId)) {
    return res.status(403).json({ error: 'No autorizado' });
  }
  await lesson.destroy();
  res.json({ message: 'Lección eliminada' });
};