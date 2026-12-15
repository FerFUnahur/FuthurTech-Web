const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/', productController.getAll);
router.get('/:id', productController.getById);
router.post('/', authenticate, authorize('admin'), productController.create);
router.put('/:id', authenticate, authorize('admin'), productController.update);
router.delete('/:id', authenticate, authorize('admin'), productController.remove);

// Fotos: el panel manda cada foto como archivo binario (ya achicada en el navegador)
const recibirFoto = express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '8mb' });
router.post('/:id/images', authenticate, authorize('admin'), recibirFoto, productController.addImage);
router.put('/:id/images/:imageId/principal', authenticate, authorize('admin'), productController.setMainImage);
router.delete('/:id/images/:imageId', authenticate, authorize('admin'), productController.removeImage);

module.exports = router;
