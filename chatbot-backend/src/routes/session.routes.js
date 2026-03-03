const express = require('express');
const router = express.Router();
const sessionController = require('../controllers/session.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { validate, schemas } = require('../middleware/validation.middleware');

router.use(authenticate);

// POST /api/v1/sessions - Create session
router.post('/', validate(schemas.createSession), sessionController.createSession);

// GET /api/v1/sessions - List user sessions
router.get('/', sessionController.getSessions);

// GET /api/v1/sessions/:sessionId
router.get('/:sessionId', sessionController.getSession);

// PATCH /api/v1/sessions/:sessionId
router.patch('/:sessionId', validate(schemas.updateSession), sessionController.updateSession);

// DELETE /api/v1/sessions/:sessionId
router.delete('/:sessionId', sessionController.deleteSession);

// DELETE /api/v1/sessions/:sessionId/history
router.delete('/:sessionId/history', sessionController.clearHistory);

module.exports = router;
