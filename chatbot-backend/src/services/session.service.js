const Session = require('../models/session.model');
const Message = require('../models/message.model');
const logger = require('../utils/logger');

class SessionService {
  async createSession(userId, { title, systemPrompt } = {}) {
    const session = await Session.create({
      userId,
      title: title || 'New Conversation',
      systemPrompt,
    });
    logger.info(`Session created: ${session._id} for user ${userId}`);
    return session;
  }

  async getUserSessions(userId, { page = 1, limit = 10, active } = {}) {
    const query = { userId };
    if (active !== undefined) query.isActive = active;

    const skip = (page - 1) * limit;
    const [sessions, total] = await Promise.all([
      Session.find(query).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
      Session.countDocuments(query),
    ]);

    return {
      sessions,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  async getSession(sessionId, userId) {
    const session = await Session.findOne({ _id: sessionId, userId }).lean();
    if (!session) {
      throw Object.assign(new Error('Session not found'), { code: 'SESSION_NOT_FOUND', status: 404 });
    }
    return session;
  }

  async updateSession(sessionId, userId, updates) {
    const allowed = ['title', 'systemPrompt', 'isActive'];
    const filtered = Object.fromEntries(
      Object.entries(updates).filter(([k]) => allowed.includes(k))
    );

    const session = await Session.findOneAndUpdate(
      { _id: sessionId, userId },
      filtered,
      { new: true, runValidators: true }
    );

    if (!session) {
      throw Object.assign(new Error('Session not found'), { code: 'SESSION_NOT_FOUND', status: 404 });
    }
    return session;
  }

  async deleteSession(sessionId, userId) {
    const session = await Session.findOneAndDelete({ _id: sessionId, userId });
    if (!session) {
      throw Object.assign(new Error('Session not found'), { code: 'SESSION_NOT_FOUND', status: 404 });
    }
    // Cascade delete messages
    await Message.deleteMany({ sessionId });
    logger.info(`Session deleted: ${sessionId}`);
    return { deleted: true };
  }

  async clearSessionHistory(sessionId, userId) {
    const session = await Session.findOne({ _id: sessionId, userId });
    if (!session) {
      throw Object.assign(new Error('Session not found'), { code: 'SESSION_NOT_FOUND', status: 404 });
    }
    const result = await Message.deleteMany({ sessionId });
    await Session.findByIdAndUpdate(sessionId, { messageCount: 0, lastMessageAt: null });
    return { deletedMessages: result.deletedCount };
  }
}

module.exports = new SessionService();
