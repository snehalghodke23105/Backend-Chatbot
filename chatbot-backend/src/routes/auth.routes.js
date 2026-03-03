const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { validate, schemas } = require('../middleware/validation.middleware');

// POST /api/v1/auth/register
router.post('/register', validate(schemas.register), authController.register);

// POST /api/v1/auth/login
router.post('/login', validate(schemas.login), authController.login);

// GET /api/v1/auth/me (protected)
router.get('/me', authenticate, authController.getMe);

module.exports = router;
