const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      default: 'New Conversation',
      maxlength: [200, 'Session title cannot exceed 200 characters'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    messageCount: {
      type: Number,
      default: 0,
    },
    lastMessageAt: {
      type: Date,
    },
    metadata: {
      type: Map,
      of: String,
      default: {},
    },
    systemPrompt: {
      type: String,
      maxlength: [2000, 'System prompt cannot exceed 2000 characters'],
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true, transform: (doc, ret) => { delete ret.__v; return ret; } },
  }
);

// Index for querying active sessions per user
sessionSchema.index({ userId: 1, isActive: 1, updatedAt: -1 });

module.exports = mongoose.model('Session', sessionSchema);
