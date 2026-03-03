const Joi = require('joi');

const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });
  if (error) {
    const details = error.details.map((d) => d.message.replace(/['"]/g, ''));
    return res.status(400).json({ success: false, error: 'Validation failed', details });
  }
  next();
};

// Auth schemas
const registerSchema = Joi.object({
  username: Joi.string().alphanum().min(3).max(50).required(),
  email: Joi.string().email().required(),
  password: Joi.string()
    .min(8)
    .max(128)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .required()
    .messages({
      'string.pattern.base': 'Password must contain at least one uppercase, one lowercase, and one number',
    }),
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

// Chat schemas
const sendMessageSchema = Joi.object({
  sessionId: Joi.string().hex().length(24).required(),
  content: Joi.string().trim().min(1).max(10000).required(),
  systemPrompt: Joi.string().max(2000).optional(),
});

// Session schemas
const createSessionSchema = Joi.object({
  title: Joi.string().max(200).optional(),
  systemPrompt: Joi.string().max(2000).optional(),
});

const updateSessionSchema = Joi.object({
  title: Joi.string().max(200).optional(),
  systemPrompt: Joi.string().max(2000).allow('').optional(),
  isActive: Joi.boolean().optional(),
}).min(1);

module.exports = {
  validate,
  schemas: {
    register: registerSchema,
    login: loginSchema,
    sendMessage: sendMessageSchema,
    createSession: createSessionSchema,
    updateSession: updateSessionSchema,
  },
};
