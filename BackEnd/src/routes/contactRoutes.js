const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const contactController = require('../controllers/contactController');
const { authenticate, authorize } = require('../middleware/auth');

// Evita que alguien llene la casilla con consultas falsas.
const contactLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados envíos. Probá de nuevo en unos minutos.' },
});

router.post('/', contactLimiter, contactController.create);
router.get('/', authenticate, authorize('admin'), contactController.getAll);

module.exports = router;