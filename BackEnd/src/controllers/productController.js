const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const { Product, Category, OrderItem, ProductImage } = require('../models');
const { CARPETA_PRODUCTOS, asegurarCarpetas } = require('../config/uploads');

const MAX_FOTOS = 10;
const CON_FOTOS = { model: ProductImage, as: 'images', attributes: ['id', 'url', 'position'] };
const ORDEN_FOTOS = [{ model: ProductImage, as: 'images' }, 'position', 'ASC'];

// Reconoce el formato por los primeros bytes del archivo (no confía en lo que diga el navegador)
function tipoDeImagen(buffer) {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

async function borrarArchivo(url) {
  if (!url?.startsWith('/uploads/productos/')) return;
  await fs.unlink(path.join(CARPETA_PRODUCTOS, path.basename(url))).catch(() => {});
}

// Deja las posiciones en 0, 1, 2... y copia la primera foto como imagen principal del producto
async function ordenarFotos(product, primeraId = null) {
  const fotos = await ProductImage.findAll({ where: { productId: product.id }, order: [['position', 'ASC'], ['id', 'ASC']] });
  if (primeraId) fotos.sort((a, b) => (b.id === primeraId) - (a.id === primeraId));
  for (const [i, foto] of fotos.entries()) {
    if (foto.position !== i) await foto.update({ position: i });
  }
  await product.update({ image: fotos[0]?.url || '' });
  return fotos.map(({ id, url, position }) => ({ id, url, position }));
}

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
    include: [Category, CON_FOTOS],
    order: [['name', 'ASC'], ORDEN_FOTOS],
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
  const product = await Product.findByPk(req.params.id, { include: [Category, CON_FOTOS], order: [ORDEN_FOTOS] });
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

  const fotos = await ProductImage.findAll({ where: { productId: product.id } });
  await ProductImage.destroy({ where: { productId: product.id } });
  await product.destroy();
  await Promise.all(fotos.map((foto) => borrarArchivo(foto.url)));
  res.json({ message: 'Producto eliminado' });
};

exports.addImage = async (req, res) => {
  const product = await Product.findByPk(req.params.id);
  if (!product) return res.status(404).json({ error: 'Producto no encontrado' });
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    return res.status(400).json({ error: 'Elegí una foto en formato JPG, PNG o WEBP' });
  }
  const extension = tipoDeImagen(req.body);
  if (!extension) return res.status(400).json({ error: 'El archivo no es una foto JPG, PNG o WEBP' });

  const cantidad = await ProductImage.count({ where: { productId: product.id } });
  if (cantidad >= MAX_FOTOS) return res.status(400).json({ error: `Cada producto puede tener hasta ${MAX_FOTOS} fotos` });

  asegurarCarpetas();
  const nombre = `${product.id}-${crypto.randomUUID()}.${extension}`;
  await fs.writeFile(path.join(CARPETA_PRODUCTOS, nombre), req.body);
  await ProductImage.create({ productId: product.id, url: `/uploads/productos/${nombre}`, position: cantidad });

  res.status(201).json(await ordenarFotos(product));
};

exports.setMainImage = async (req, res) => {
  const product = await Product.findByPk(req.params.id);
  if (!product) return res.status(404).json({ error: 'Producto no encontrado' });
  const foto = await ProductImage.findOne({ where: { id: req.params.imageId, productId: product.id } });
  if (!foto) return res.status(404).json({ error: 'Foto no encontrada' });
  res.json(await ordenarFotos(product, foto.id));
};

exports.removeImage = async (req, res) => {
  const product = await Product.findByPk(req.params.id);
  if (!product) return res.status(404).json({ error: 'Producto no encontrado' });
  const foto = await ProductImage.findOne({ where: { id: req.params.imageId, productId: product.id } });
  if (!foto) return res.status(404).json({ error: 'Foto no encontrada' });
  await foto.destroy();
  await borrarArchivo(foto.url);
  res.json(await ordenarFotos(product));
};