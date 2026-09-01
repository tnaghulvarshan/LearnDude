const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  originalName: { type: String, required: true },
  title: { type: String },
  fileType: { type: String, required: true },
  fileSize: { type: Number, default: 0 },
  fileSizeFormatted: { type: String, default: '0 KB' },
  
  extractedText: { type: String },
  summary: { type: String },
  keywords: [String],
  textPreview: { type: String },

  // Quiz Data
  quiz: [{
    question: String,
    options: [String],
    correctAnswer: Number,
    explanation: String
  }],
  
  // Quiz Score (0-100 percentage)
  quizScore: { type: Number, default: null },

  // --- Document & RAG Metadata ---
  pageCount: { type: Number, default: 1 },
  totalChunks: { type: Number, default: 0 },
  chunkCount: { type: Number, default: 0 }, // Kept for backwards compatibility
  processingStatus: {
    extraction: { type: String, enum: ['pending', 'processing', 'completed', 'failed'], default: 'completed' },
    summary: { type: String, enum: ['pending', 'processing', 'completed', 'failed'], default: 'completed' },
    embeddings: { type: String, enum: ['pending', 'processing', 'completed', 'failed'], default: 'pending' },
    status: { type: String, enum: ['pending', 'processing', 'completed', 'failed'], default: 'completed' },
    error: { type: String, default: null }
  }
}, {
  timestamps: true // Automatically manages createdAt and updatedAt
});

module.exports = mongoose.model('Document', documentSchema);