const request = require('supertest');
const app = require('../src/app');
const authService = require('../src/services/auth.service');

jest.mock('../src/services/auth.service');
jest.mock('../src/config/database', () => jest.fn());

describe('Auth Routes', () => {
  describe('POST /api/v1/auth/register', () => {
    const validUser = {
      username: 'testuser',
      email: 'test@example.com',
      password: 'Password1!',
    };

    it('should register a new user and return token', async () => {
      authService.register.mockResolvedValue({
        user: { _id: '123', username: validUser.username, email: validUser.email },
        token: 'mock_jwt_token',
      });

      const res = await request(app).post('/api/v1/auth/register').send(validUser);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('token');
    });

    it('should return 400 for invalid email', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({ ...validUser, email: 'not-an-email' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 for weak password', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({ ...validUser, password: 'weakpass' });

      expect(res.status).toBe(400);
    });

    it('should return 409 for duplicate email', async () => {
      authService.register.mockRejectedValue(
        Object.assign(new Error('email already exists'), { status: 409, code: 'DUPLICATE_USER' })
      );

      const res = await request(app).post('/api/v1/auth/register').send(validUser);
      expect(res.status).toBe(409);
    });
  });

  describe('POST /api/v1/auth/login', () => {
    it('should login with valid credentials', async () => {
      authService.login.mockResolvedValue({
        user: { _id: '123', email: 'test@example.com' },
        token: 'mock_jwt_token',
      });

      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'test@example.com', password: 'Password1!' });

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveProperty('token');
    });

    it('should return 401 for invalid credentials', async () => {
      authService.login.mockRejectedValue(
        Object.assign(new Error('Invalid credentials'), { status: 401, code: 'INVALID_CREDENTIALS' })
      );

      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'test@example.com', password: 'wrong' });

      expect(res.status).toBe(401);
    });
  });
});
