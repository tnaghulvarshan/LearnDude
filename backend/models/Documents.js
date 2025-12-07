const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  originalName: { type: String, required: true },
  fileType: { type: String, required: true },
  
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
  
  // --- NEW FIELD: SCORE ---
  // Stores the latest score percentage (e.g., 85). If null, quiz hasn't been taken.
  quizScore: { type: Number, default: null }, 
  // -----------------------

  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Document', documentSchema);