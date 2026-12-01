const { fn, col } = require('sequelize');
const { Course, Module, Lesson, Category, User, Enrollment } = require('../models');

function normalizeText(text) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

const canManage = (user, course) => Boolean(
  user && (user.role === 'admin' || (user.role === 'instructor' && course.instructorId === user.id))
);


const EDITABLE_FIELDS = ['title', 'description', 'image', 'categoryId', 'accessCode', 'status'];
const pick = (body, fields) => Object.fromEntries(
  fields.filter((field) => body?.[field] !== undefined).map((field) => [field, body[field]]),
);

exports.getAll = async (req, res) => {
  const where = {};
  if (req.query.categoryId) where.categoryId = req.query.categoryId;
  if (req.query.instructorId) where.instructorId = req.query.instructorId;

  const isAdmin = req.user?.role === 'admin';
  const ownList = req.user?.role === 'instructor' && String(req.query.instructorId) === String(req.user.id);
  if (!isAdmin && !ownList) where.status = 'publicado';

  const courses = await Course.findAll({
    where,
    attributes: {
      include: [
        [fn('COUNT', col('Enrollments.id')), 'studentCount'],
        'instructorId'
      ]
    },
    include: [
      { model: User, as: 'instructor', attributes: ['id', 'name'] },
      Category,
      { model: Enrollment, attributes: [], required: false }
    ],
    group: ['Course.id', 'instructor.id', 'Category.id'],
  });

  let result = courses.map((course) => {
    const data = course.toJSON();
    if (!canManage(req.user, course)) delete data.accessCode;
    return data;
  });

  if (req.query.search) {
    const term = normalizeText(req.query.search);
    result = result.filter(course => normalizeText(course.title).includes(term));
  }
  res.json(result);
};

exports.getById = async (req, res) => {
  const course = await Course.findByPk(req.params.id, {
    include: [
      { model: User, as: 'instructor', attributes: ['id', 'name'] },
      Category,
      { model: Module, include: [Lesson] },
    ],
    order: [[Module, 'order', 'ASC'], [Module, Lesson, 'order', 'ASC']],
  });
  if (!course) return res.status(404).json({ error: 'Curso no encontrado' });

  const manager = canManage(req.user, course);
  if (course.status !== 'publicado' && !manager) {
    return res.status(404).json({ error: 'Curso no encontrado' });
  }

  const enrolled = req.user
    ? Boolean(await Enrollment.findOne({ where: { userId: req.user.id, courseId: course.id } }))
    : false;

  const data = course.toJSON();
  if (!manager) delete data.accessCode;
  // Sin inscripción, se muestra el temario pero no el contenido ni los videos.
  if (!manager && !enrolled) {
    for (const mod of data.Modules ?? []) {
      for (const lesson of mod.Lessons ?? []) {
        delete lesson.content;
        delete lesson.videoUrl;
      }
    }
  }
  res.json(data);
};

exports.create = async (req, res) => {
  const data = pick(req.body, EDITABLE_FIELDS);
  data.instructorId = req.user.role === 'admin' && req.body?.instructorId
    ? req.body.instructorId
    : req.user.id;
  const course = await Course.create(data);
  res.status(201).json(course);
};

exports.update = async (req, res) => {
  const course = await Course.findByPk(req.params.id);
  if (!course) return res.status(404).json({ error: 'Curso no encontrado' });
  if (!canManage(req.user, course)) {
    return res.status(403).json({ error: 'No autorizado' });
  }
  const data = pick(req.body, EDITABLE_FIELDS);
  if (req.user.role === 'admin' && req.body?.instructorId !== undefined) {
    data.instructorId = req.body.instructorId || null;
  }
  await course.update(data);
  res.json(course);
};

exports.remove = async (req, res) => {
  const course = await Course.findByPk(req.params.id);
  if (!course) return res.status(404).json({ error: 'Curso no encontrado' });
  await course.destroy();
  res.json({ message: 'Curso eliminado' });
};

exports.getCategories = async (req, res) => {
  const categories = await Category.findAll({
    include: [{ model: Course, attributes: [], required: true }],
    distinct: true,
  });
  res.json(categories);
};

exports.getStudents = async (req, res) => {
  const course = await Course.findByPk(req.params.id);
  if (!course) return res.status(404).json({ error: 'Curso no encontrado' });
  if (!canManage(req.user, course)) {
    return res.status(403).json({ error: 'No autorizado' });
  }
  const enrollments = await Enrollment.findAll({
    where: { courseId: req.params.id },
    include: [{ model: User, attributes: ['id', 'name', 'email', 'avatar'] }],
  });
  res.json(enrollments);
};