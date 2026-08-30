const express = require('express');
const { body } = require('express-validator');
const integrationController = require('../controllers/integrationController');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

// Hit directly by the browser after the provider redirects back — no Bearer
// token is available here, so these stay public. The user is identified via
// the signed `state` param minted by oauthStart.
router.get('/oauth/error', integrationController.oauthError);
router.get('/oauth/:provider/callback', integrationController.oauthCallback);

router.get('/', protect, integrationController.list);
router.get('/status', protect, integrationController.status);
router.get('/oauth/:provider/start', protect, integrationController.oauthStart);

router.post(
  '/',
  protect,
  [body('provider').notEmpty(), body('accessToken').notEmpty()],
  validate,
  integrationController.manualConnect
);

module.exports = router;
