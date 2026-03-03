const Session = require('../models/session.model');
const Message = require('../models/message.model');
const aiService = require('./ai.service');
const logger = require('../utils/logger');

const MAX_HISTORY_MESSAGES = 20; // Last N messages for context

class ChatService {
  /**
   * Send a message and get AI response
   */
  async sendMessage({ sessionId, userId, content, systemPrompt }) {
    // Validate session ownership
    const session = await Session.findOne({ _id: sessionId, userId, isActive: true });
    if (!session) {
      throw Object.assign(new Error('Session not found or access denied'), { code: 'SESSION_NOT_FOUND', status: 404 });
    }

    // Save user message
    const userMessage = await Message.create({
      sessionId,
      userId,
      role: 'user',
      content,
    });

    // Fetch conversation history for context
    const history = await this._getConversationHistory(sessionId);

    let assistantMessage;
    try {
      // Generate AI response
      const aiResult = await aiService.generateResponse(
        history,
        systemPrompt || session.systemPrompt
      );

      // Save assistant message
      assistantMessage = await Message.create({
        sessionId,
        userId,
        role: 'assistant',
        content: aiResult.content,
        model: aiResult.model,
        tokens: { input: aiResult.inputTokens, output: aiResult.outputTokens },
        latencyMs: aiResult.latencyMs,
      });

      // Update session metadata
      await Session.findByIdAndUpdate(sessionId, {
        $inc: { messageCount: 2 },
        lastMessageAt: new Date(),
        // Auto-title from first user message
        ...(session.messageCount === 0 && {
          title: content.substring(0, 80) + (content.length > 80 ? '...' : ''),
        }),
      });

      logger.info('Chat message processed', {
        sessionId,
        userId,
        latencyMs: aiResult.latencyMs,
        model: aiResult.model,
      });

      return {
        userMessage,
        assistantMessage,
        usage: {
          inputTokens: aiResult.inputTokens,
          outputTokens: aiResult.outputTokens,
          latencyMs: aiResult.latencyMs,
          model: aiResult.model,
        },
      };
    } catch (error) {
      // Save error message for tracking
      assistantMessage = await Message.create({
        sessionId,
        userId,
        role: 'assistant',
        content: 'I encountered an error processing your request. Please try again.',
        isError: true,
        errorMessage: error.message,
      });

      logger.error('AI response error', { sessionId, error: error.message, code: error.code });
      throw error;
    }
  }

  /**
   * Stream a response (SSE)
   */
  async *streamMessage({ sessionId, userId, content, systemPrompt }) {
    const session = await Session.findOne({ _id: sessionId, userId, isActive: true });
    if (!session) {
      throw Object.assign(new Error('Session not found'), { code: 'SESSION_NOT_FOUND', status: 404 });
    }

    await Message.create({ sessionId, userId, role: 'user', content });

    const history = await this._getConversationHistory(sessionId);
    let fullResponse = '';

    for await (const chunk of aiService.streamResponse(history, systemPrompt || session.systemPrompt)) {
      fullResponse += chunk;
      yield chunk;
    }

    // Save complete response
    await Message.create({
      sessionId,
      userId,
      role: 'assistant',
      content: fullResponse,
      model: process.env.AI_MODEL,
    });

    await Session.findByIdAndUpdate(sessionId, {
      $inc: { messageCount: 2 },
      lastMessageAt: new Date(),
      ...(session.messageCount === 0 && { title: content.substring(0, 80) }),
    });
  }

  /**
   * Get conversation history formatted for AI
   */
  async _getConversationHistory(sessionId) {
    const messages = await Message.find(
      { sessionId, isError: false },
      { role: 1, content: 1, createdAt: 1 }
    )
      .sort({ createdAt: -1 })
      .limit(MAX_HISTORY_MESSAGES)
      .lean();

    return messages.reverse();
  }

  /**
   * Get paginated message history for a session
   */
  async getMessageHistory(sessionId, userId, { page = 1, limit = 20 } = {}) {
    const session = await Session.findOne({ _id: sessionId, userId });
    if (!session) {
      throw Object.assign(new Error('Session not found'), { code: 'SESSION_NOT_FOUND', status: 404 });
    }

    const skip = (page - 1) * limit;
    const [messages, total] = await Promise.all([
      Message.find({ sessionId }).sort({ createdAt: 1 }).skip(skip).limit(limit).lean(),
      Message.countDocuments({ sessionId }),
    ]);

    return {
      messages,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
        hasMore: skip + messages.length < total,
      },
    };
  }
}

module.exports = new ChatService();
