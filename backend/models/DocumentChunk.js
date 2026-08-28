const mongoose = require('mongoose');

const documentChunkSchema = new mongoose.Schema({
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
  chunkIndex: {
    type: Number,
    required: true
  },
  content: {
    type: String,
    required: true
  },
  embedding: {
    type: [Number],
    default: [],
    select: false // Exclude raw vector embeddings from default queries to save bandwidth
  },
  embeddingProvider: {
    type: String,
    default: 'huggingface'
  },
  embeddingModel: {
    type: String,
    default: 'BAAI/bge-large-en-v1.5'
  },
  embeddingDimensions: {
    type: Number,
    default: 1024
  },
  embeddingVersion: {
    type: String,
    default: 'v2-bge'
  },
  pageNumber: {
    type: Number,
    default: 1
  },
  sectionTitle: {
    type: String,
    default: 'General Notes'
  },
  tokenCount: {
    type: Number,
    default: 0
  },
  metadata: {
    fileName: String,
    documentTitle: String
  }
}, {
  timestamps: true
});

// Compound index to guarantee fast isolation queries for user & document
documentChunkSchema.index({ userId: 1, documentId: 1 });
documentChunkSchema.index({ documentId: 1, chunkIndex: 1 });

module.exports = mongoose.model('DocumentChunk', documentChunkSchema);
