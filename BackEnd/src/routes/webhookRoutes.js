const router = require('express').Router();
const webhookController = require('../controllers/webhookController');

router.post('/sipago', webhookController.sipago);

module.exports = router;