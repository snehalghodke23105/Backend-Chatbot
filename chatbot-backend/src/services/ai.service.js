const Anthropic = require('@anthropic-ai/sdk');
const logger = require('../utils/logger');

/**
 * AIService - Abstraction layer for multiple AI providers
 * Supports: Anthropic Claude, OpenAI GPT, fallback rule-based responses
 */
class AIService {
  constructor() {
    this.provider = process.env.AI_PROVIDER || 'anthropic';
    this.model = process.env.AI_MODEL || 'claude-3-haiku-20240307';
    this.maxTokens = parseInt(process.env.AI_MAX_TOKENS) || 1024;
    this.timeout = 30000; // 30 second timeout

    this._initProvider();
  }

  _initProvider() {
    if (this.provider === 'anthropic') {
      if (!process.env.ANTHROPIC_API_KEY) {
        logger.warn('ANTHROPIC_API_KEY not set. AI responses will use fallback mode.');
        this.client = null;
        return;
      }
      this.client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    } else if (this.provider === 'openai') {
      // OpenAI integration placeholder
      logger.info('OpenAI provider selected');
      this.client = null;
    } else {
      logger.warn(`Unknown AI provider: ${this.provider}. Using fallback mode.`);
      this.client = null;
    }
  }

  /**
   * Generate a response given conversation history
   * @param {Array} messages - Array of {role, content} objects
   * @param {string} systemPrompt - Optional system prompt override
   * @returns {Promise<{content, model, inputTokens, outputTokens, latencyMs}>}
   */
  async generateResponse(messages, systemPrompt = null) {
    const startTime = Date.now();

    // Fallback if no AI client configured
    if (!this.client) {
      return this._fallbackResponse(messages, startTime);
    }

    const defaultSystemPrompt = systemPrompt ||
      'You are a helpful, harmless, and honest AI assistant. Be concise and clear in your responses.';

    try {
      if (this.provider === 'anthropic') {
        return await this._callAnthropic(messages, defaultSystemPrompt, startTime);
      }

      return this._fallbackResponse(messages, startTime);
    } catch (error) {
      logger.error('AI generation error:', { error: error.message, provider: this.provider });

      if (error.status === 429) {
        throw Object.assign(new Error('AI service is currently rate limited. Please try again shortly.'), { code: 'RATE_LIMITED' });
      }
      if (error.status >= 500) {
        throw Object.assign(new Error('AI service is temporarily unavailable.'), { code: 'AI_UNAVAILABLE' });
      }
      if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
        throw Object.assign(new Error('AI response timed out. Please try a shorter message.'), { code: 'TIMEOUT' });
      }

      throw error;
    }
  }

  async _callAnthropic(messages, systemPrompt, startTime) {
    // Convert to Anthropic format - only user/assistant roles
    const anthropicMessages = messages
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .map((m) => ({ role: m.role, content: m.content }));

    const response = await Promise.race([
      this.client.messages.create({
        model: this.model,
        max_tokens: this.maxTokens,
        system: systemPrompt,
        messages: anthropicMessages,
      }),
      new Promise((_, reject) =>
        setTimeout(() => reject(Object.assign(new Error('Request timeout'), { code: 'ECONNABORTED' })), this.timeout)
      ),
    ]);

    return {
      content: response.content[0].text,
      model: response.model,
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      latencyMs: Date.now() - startTime,
    };
  }

  /**
   * Rule-based fallback when AI is unavailable
   */
  _fallbackResponse(messages, startTime) {
    const lastMessage = messages[messages.length - 1]?.content?.toLowerCase() || '';
    let response = "I'm here to help! Unfortunately, the AI service is not configured. Please set up an AI provider API key.";

    if (lastMessage.includes('hello') || lastMessage.includes('hi')) {
      response = "Hello! I'm your AI assistant. I'm currently running in fallback mode. How can I help you?";
    } else if (lastMessage.includes('help')) {
      response = "I'd be happy to help! Please configure an AI provider to get full AI-powered responses.";
    } else if (lastMessage.includes('bye') || lastMessage.includes('goodbye')) {
      response = 'Goodbye! Feel free to come back anytime.';
    }

    logger.warn('Using fallback response - AI provider not configured');

    return {
      content: response,
      model: 'fallback',
      inputTokens: 0,
      outputTokens: 0,
      latencyMs: Date.now() - startTime,
    };
  }

  /**
   * Stream a response (yields text chunks)
   */
  async *streamResponse(messages, systemPrompt = null) {
    if (!this.client || this.provider !== 'anthropic') {
      const fallback = this._fallbackResponse(messages, Date.now());
      yield fallback.content;
      return;
    }

    const defaultSystemPrompt = systemPrompt || 'You are a helpful AI assistant.';
    const anthropicMessages = messages
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .map((m) => ({ role: m.role, content: m.content }));

    const stream = await this.client.messages.stream({
      model: this.model,
      max_tokens: this.maxTokens,
      system: defaultSystemPrompt,
      messages: anthropicMessages,
    });

    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
        yield event.delta.text;
      }
    }
  }
}

// Singleton instance
module.exports = new AIService();
