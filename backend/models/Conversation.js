const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  role: {
    type: String,
    enum: ['user', 'assistant', 'system'],
    required: true
  },
  content: {
    type: String,
    required: true
  },
  sources: [
    {
      chunkId: { type: mongoose.Schema.Types.ObjectId, ref: 'DocumentChunk' },
      chunkIndex: Number,
      pageNumber: Number,
      sectionTitle: String,
      snippet: String,
      similarityScore: Number
    }
  ],
  timestamp: {
    type: Date,
    default: Date.now
  }
});

const conversationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  documentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Document',
    required: true,
    index: true
  },
  title: {
    type: String,
    default: 'Chat Session'
  },
  messages: [messageSchema]
}, {
  timestamps: true
});

conversationSchema.index({ userId: 1, documentId: 1 });

module.exports = mongoose.model('Conversation', conversationSchema);
