const chatService = require('../src/services/chat.service');
const aiService = require('../src/services/ai.service');
const Session = require('../src/models/session.model');
const Message = require('../src/models/message.model');

// Mock dependencies
jest.mock('../src/services/ai.service');
jest.mock('../src/models/session.model');
jest.mock('../src/models/message.model');

describe('ChatService', () => {
  const mockSession = {
    _id: '507f1f77bcf86cd799439011',
    userId: '507f1f77bcf86cd799439012',
    isActive: true,
    messageCount: 0,
    systemPrompt: null,
  };

  const mockUserMessage = {
    _id: '507f1f77bcf86cd799439013',
    role: 'user',
    content: 'Hello!',
    sessionId: mockSession._id,
  };

  const mockAiResult = {
    content: 'Hi there! How can I help you?',
    model: 'claude-3-haiku-20240307',
    inputTokens: 10,
    outputTokens: 15,
    latencyMs: 500,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('sendMessage', () => {
    it('should successfully send a message and return AI response', async () => {
      Session.findOne = jest.fn().mockResolvedValue(mockSession);
      Message.create = jest.fn()
        .mockResolvedValueOnce(mockUserMessage)
        .mockResolvedValueOnce({ ...mockUserMessage, role: 'assistant', content: mockAiResult.content });
      Message.find = jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue([mockUserMessage]),
      });
      Session.findByIdAndUpdate = jest.fn().mockResolvedValue(mockSession);
      aiService.generateResponse = jest.fn().mockResolvedValue(mockAiResult);

      const result = await chatService.sendMessage({
        sessionId: mockSession._id,
        userId: mockSession.userId,
        content: 'Hello!',
      });

      expect(result).toHaveProperty('userMessage');
      expect(result).toHaveProperty('assistantMessage');
      expect(result).toHaveProperty('usage');
      expect(aiService.generateResponse).toHaveBeenCalledTimes(1);
    });

    it('should throw error when session not found', async () => {
      Session.findOne = jest.fn().mockResolvedValue(null);

      await expect(
        chatService.sendMessage({ sessionId: 'invalid', userId: 'user1', content: 'Hello' })
      ).rejects.toMatchObject({ code: 'SESSION_NOT_FOUND' });
    });

    it('should save error message when AI fails', async () => {
      Session.findOne = jest.fn().mockResolvedValue(mockSession);
      Message.create = jest.fn().mockResolvedValue(mockUserMessage);
      Message.find = jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue([]),
      });
      aiService.generateResponse = jest.fn().mockRejectedValue(
        Object.assign(new Error('AI unavailable'), { code: 'AI_UNAVAILABLE' })
      );

      await expect(
        chatService.sendMessage({ sessionId: mockSession._id, userId: mockSession.userId, content: 'Hello' })
      ).rejects.toMatchObject({ code: 'AI_UNAVAILABLE' });

      // Error message should be saved
      expect(Message.create).toHaveBeenCalledTimes(2); // user + error message
    });
  });

  describe('getMessageHistory', () => {
    it('should return paginated message history', async () => {
      const mockMessages = [
        { role: 'user', content: 'Hello' },
        { role: 'assistant', content: 'Hi!' },
      ];
      Session.findOne = jest.fn().mockResolvedValue(mockSession);
      Message.find = jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(mockMessages),
      });
      Message.countDocuments = jest.fn().mockResolvedValue(2);

      const result = await chatService.getMessageHistory(mockSession._id, mockSession.userId);

      expect(result.messages).toHaveLength(2);
      expect(result.pagination).toMatchObject({ page: 1, total: 2 });
    });
  });
});
