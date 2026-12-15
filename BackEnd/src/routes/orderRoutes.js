const router = require('express').Router();
const orderController = require('../controllers/orderController');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/payment-options', orderController.paymentOptions);
router.get('/coupon/:code', orderController.checkCoupon);
router.get('/', authenticate, orderController.getAll);
router.get('/:id', authenticate, orderController.getById);
router.get('/:id/transfer-info', authenticate, orderController.transferInfo);
router.get('/:id/receipt', authenticate, orderController.receipt);
router.post('/', authenticate, orderController.create);
router.put('/:id/status', authenticate, authorize('admin'), orderController.updateStatus);
router.post('/:id/sync', authenticate, authorize('admin'), orderController.syncStatus);

if (process.env.NODE_ENV !== 'production') {
  router.post('/:id/simulate', authenticate, authorize('admin'), orderController.simulatePayment);
}

module.exports = router;