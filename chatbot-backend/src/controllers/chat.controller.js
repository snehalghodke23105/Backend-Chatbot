const chatService = require('../services/chat.service');
const { successResponse, errorResponse } = require('../utils/response');
const logger = require('../utils/logger');

class ChatController {
  /**
   * POST /api/v1/chat/message
   * Send a message and receive AI response
   */
  async sendMessage(req, res) {
    try {
      const { sessionId, content, systemPrompt } = req.body;
      const userId = req.user._id;

      const result = await chatService.sendMessage({ sessionId, userId, content, systemPrompt });

      return res.status(200).json(
        successResponse('Message processed', {
          userMessage: result.userMessage,
          assistantMessage: result.assistantMessage,
          usage: result.usage,
        })
      );
    } catch (error) {
      return errorResponse(res, error);
    }
  }

  /**
   * POST /api/v1/chat/stream
   * Stream AI response via Server-Sent Events
   */
  async streamMessage(req, res) {
    const { sessionId, content, systemPrompt } = req.body;
    const userId = req.user._id;

    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering

    res.write('event: start\ndata: {}\n\n');

    try {
      for await (const chunk of chatService.streamMessage({ sessionId, userId, content, systemPrompt })) {
        res.write(`event: chunk\ndata: ${JSON.stringify({ text: chunk })}\n\n`);
      }
      res.write('event: done\ndata: {}\n\n');
    } catch (error) {
      logger.error('Stream error:', error.message);
      res.write(`event: error\ndata: ${JSON.stringify({ message: error.message })}\n\n`);
    } finally {
      res.end();
    }
  }

  /**
   * GET /api/v1/chat/history/:sessionId
   * Get paginated message history for a session
   */
  async getHistory(req, res) {
    try {
      const { sessionId } = req.params;
      const userId = req.user._id;
      const { page = 1, limit = 20 } = req.query;

      const result = await chatService.getMessageHistory(sessionId, userId, {
        page: parseInt(page),
        limit: Math.min(parseInt(limit), 100),
      });

      return res.status(200).json(successResponse('Message history', result));
    } catch (error) {
      return errorResponse(res, error);
    }
  }
}

module.exports = new ChatController();
