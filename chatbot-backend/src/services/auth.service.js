const jwt = require('jsonwebtoken');
const User = require('../models/user.model');
const logger = require('../utils/logger');

class AuthService {
  /**
   * Register a new user
   */
  async register({ username, email, password }) {
    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      const field = existingUser.email === email ? 'email' : 'username';
      throw Object.assign(new Error(`A user with this ${field} already exists`), { code: 'DUPLICATE_USER', status: 409 });
    }

    const user = await User.create({ username, email, password });
    logger.info(`New user registered: ${user._id}`);

    return { user, token: this.signToken(user._id) };
  }

  /**
   * Login user
   */
  async login({ email, password }) {
    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      throw Object.assign(new Error('Invalid email or password'), { code: 'INVALID_CREDENTIALS', status: 401 });
    }

    if (!user.isActive) {
      throw Object.assign(new Error('Your account has been deactivated'), { code: 'ACCOUNT_INACTIVE', status: 403 });
    }

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    logger.info(`User logged in: ${user._id}`);
    return { user, token: this.signToken(user._id) };
  }

  /**
   * Sign JWT token
   */
  signToken(userId) {
    return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    });
  }

  /**
   * Verify and decode JWT token
   */
  verifyToken(token) {
    return jwt.verify(token, process.env.JWT_SECRET);
  }
}

module.exports = new AuthService();
