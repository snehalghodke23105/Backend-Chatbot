const authService = require('../services/auth.service');
const { successResponse, errorResponse } = require('../utils/response');

class AuthController {
  async register(req, res) {
    try {
      const { username, email, password } = req.body;
      const result = await authService.register({ username, email, password });
      return res.status(201).json(
        successResponse('User registered successfully', {
          user: result.user,
          token: result.token,
        })
      );
    } catch (error) {
      return errorResponse(res, error);
    }
  }

  async login(req, res) {
    try {
      const { email, password } = req.body;
      const result = await authService.login({ email, password });
      return res.status(200).json(
        successResponse('Login successful', {
          user: result.user,
          token: result.token,
        })
      );
    } catch (error) {
      return errorResponse(res, error);
    }
  }

  async getMe(req, res) {
    return res.status(200).json(successResponse('User profile', { user: req.user }));
  }
}

module.exports = new AuthController();
