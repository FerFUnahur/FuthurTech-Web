const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const certificateController = require('../controllers/certificateController');
const { authenticate, authorize } = require('../middleware/auth');

const verifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Demasiadas consultas. Probá de nuevo en unos minutos.' },
});

router.get('/verify/:code', verifyLimiter, certificateController.verify);
router.get('/', authenticate, certificateController.getMyCertificates);
router.get('/all', authenticate, authorize('admin'), certificateController.getAll);
router.get('/:id/download', authenticate, certificateController.downloadPDF);

module.exports = router;