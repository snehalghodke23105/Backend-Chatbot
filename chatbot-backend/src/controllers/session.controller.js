const sessionService = require('../services/session.service');
const { successResponse, errorResponse } = require('../utils/response');

class SessionController {
  async createSession(req, res) {
    try {
      const { title, systemPrompt } = req.body;
      const session = await sessionService.createSession(req.user._id, { title, systemPrompt });
      return res.status(201).json(successResponse('Session created', { session }));
    } catch (error) {
      return errorResponse(res, error);
    }
  }

  async getSessions(req, res) {
    try {
      const { page = 1, limit = 10, active } = req.query;
      const result = await sessionService.getUserSessions(req.user._id, {
        page: parseInt(page),
        limit: Math.min(parseInt(limit), 50),
        active: active !== undefined ? active === 'true' : undefined,
      });
      return res.status(200).json(successResponse('Sessions retrieved', result));
    } catch (error) {
      return errorResponse(res, error);
    }
  }

  async getSession(req, res) {
    try {
      const session = await sessionService.getSession(req.params.sessionId, req.user._id);
      return res.status(200).json(successResponse('Session retrieved', { session }));
    } catch (error) {
      return errorResponse(res, error);
    }
  }

  async updateSession(req, res) {
    try {
      const session = await sessionService.updateSession(
        req.params.sessionId,
        req.user._id,
        req.body
      );
      return res.status(200).json(successResponse('Session updated', { session }));
    } catch (error) {
      return errorResponse(res, error);
    }
  }

  async deleteSession(req, res) {
    try {
      await sessionService.deleteSession(req.params.sessionId, req.user._id);
      return res.status(200).json(successResponse('Session deleted'));
    } catch (error) {
      return errorResponse(res, error);
    }
  }

  async clearHistory(req, res) {
    try {
      const result = await sessionService.clearSessionHistory(req.params.sessionId, req.user._id);
      return res.status(200).json(successResponse('Conversation history cleared', result));
    } catch (error) {
      return errorResponse(res, error);
    }
  }
}

module.exports = new SessionController();
