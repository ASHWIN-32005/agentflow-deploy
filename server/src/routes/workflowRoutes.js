const express = require('express');
const { body, query } = require('express-validator');
const workflowController = require('../controllers/workflowController');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/dashboard', workflowController.dashboard);

router.get(
  '/',
  [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
  ],
  validate,
  workflowController.list
);

router.post(
  '/',
  [body('name').trim().notEmpty().withMessage('Workflow name is required')],
  validate,
  workflowController.create
);

router.post(
  '/generate',
  [body('prompt').trim().notEmpty().withMessage('A prompt is required')],
  validate,
  workflowController.generate
);

router.get('/:id', workflowController.getOne);

router.put(
  '/:id',
  [
    body('name').optional().trim().notEmpty().withMessage('Workflow name cannot be empty'),
    body('status').optional().isIn(['draft', 'active', 'paused', 'archived']),
    body('nodes').optional().isArray(),
    body('edges').optional().isArray(),
  ],
  validate,
  workflowController.update
);

router.post('/:id/duplicate', workflowController.duplicate);

router.post('/:id/execute', workflowController.execute);

router.delete('/:id', workflowController.remove);

module.exports = router;
