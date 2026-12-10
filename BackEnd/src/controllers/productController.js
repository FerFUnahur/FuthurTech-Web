const { Product, Category, OrderItem } = require('../models');

function normalizeText(text) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

async function validarProducto(body, esNuevo) {
  const datos = {};

  if (esNuevo || body.name !== undefined) {
    const name = String(body.name ?? '').trim();
    if (name.length < 3 || name.length > 150) return { error: 'El nombre debe tener entre 3 y 150 caracteres' };
    datos.name = name;
  }

  if (body.description !== undefined) {
    const description = String(body.description ?? '').trim();
    if (description.length > 5000) return { error: 'La descripción es demasiado larga (máximo 5000 caracteres)' };
    datos.description = description;
  }

  if (esNuevo || body.price !== undefined) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price <= 0 || price > 100000000) return { error: 'El precio debe ser un número mayor a 0' };
    datos.price = Math.round(price * 100) / 100; // máximo 2 decimales
  }

  if (esNuevo || body.stock !== undefined) {
    const stock = Number(body.stock ?? 0);
    if (!Number.isInteger(stock) || stock < 0 || stock > 1000000) return { error: 'El stock debe ser un número entero de 0 en adelante' };
    datos.stock = stock;
  }

  if (body.image !== undefined) {
    const image = String(body.image ?? '').trim();
    if (image && !/^https?:\/\/\S+$/i.test(image)) return { error: 'La imagen debe ser una URL que empiece con http:// o https://' };
    if (image.length > 500) return { error: 'La URL de la imagen es demasiado larga' };
    datos.image = image;
  }

  if (body.categoryId !== undefined) {
    if (body.categoryId === null || body.categoryId === '') {
      datos.categoryId = null;
    } else {
      const categoryId = Number(body.categoryId);
      if (!Number.isInteger(categoryId)) return { error: 'Categoría inválida' };
      const existe = await Category.findByPk(categoryId);
      if (!existe) return { error: 'La categoría no existe' };
      datos.categoryId = categoryId;
    }
  }

  return { datos };
}

exports.getAll = async (req, res) => {
  const { search, categoryId } = req.query;
  const where = {};
  if (categoryId) {where.categoryId = categoryId;}
  let products = await Product.findAll({
    where,
    include: [Category],
    order: [['name', 'ASC']],
  });

  if (search) {
    const term = normalizeText(search);
    products = products.filter(product =>
      normalizeText(product.name).includes(term)
    );
  }
  res.json(products);
};

exports.getById = async (req, res) => {
  const product = await Product.findByPk(req.params.id, { include: [Category] });
  if (!product) return res.status(404).json({ error: 'Producto no encontrado' });
  res.json(product);
};

exports.create = async (req, res) => {
  const { datos, error } = await validarProducto(req.body, true);
  if (error) return res.status(400).json({ error });
  const product = await Product.create(datos);
  res.status(201).json(product);
};

exports.update = async (req, res) => {
  const product = await Product.findByPk(req.params.id);
  if (!product) return res.status(404).json({ error: 'Producto no encontrado' });
  const { datos, error } = await validarProducto(req.body, false);
  if (error) return res.status(400).json({ error });
  await product.update(datos);
  res.json(product);
};

exports.remove = async (req, res) => {
  const product = await Product.findByPk(req.params.id);
  if (!product) return res.status(404).json({ error: 'Producto no encontrado' });
  const ventas = await OrderItem.count({ where: { productId: product.id } });
  if (ventas > 0) {
    return res.status(409).json({ error: 'Este producto ya tiene pedidos. Para dejar de venderlo, poné el stock en 0.' });
  }

  await product.destroy();
  res.json({ message: 'Producto eliminado' });
};