const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chat.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { validate, schemas } = require('../middleware/validation.middleware');

// All chat routes require authentication
router.use(authenticate);

// POST /api/v1/chat/message - Send message, get response
router.post('/message', validate(schemas.sendMessage), chatController.sendMessage);

// POST /api/v1/chat/stream - Stream AI response via SSE
router.post('/stream', validate(schemas.sendMessage), chatController.streamMessage);

// GET /api/v1/chat/history/:sessionId - Get message history
router.get('/history/:sessionId', chatController.getHistory);

module.exports = router;
