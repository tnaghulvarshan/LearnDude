const Document = require('../models/Documents');
const Conversation = require('../models/Conversation');
const { askDocument } = require('../services/ragService');
const { generateTargetedQuiz } = require('../services/quizService');
const { createChunks } = require('../services/chunkingService');
const { generateBatchEmbeddings } = require('../services/embeddingService');
const { replaceDocumentChunks } = require('../services/vectorStoreService');
const { getTelemetryLogs } = require('../services/providers/chatProvider');

/**
 * Handles RAG Question Answering for a specific document.
 * POST /api/docs/:id/ask
 */
exports.askQuestion = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const documentId = req.params.id;
    const { question, conversationId } = req.body;

    if (!question || typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({ success: false, message: 'Please provide a valid question' });
    }

    if (question.length > 1000) {
      return res.status(400).json({ success: false, message: 'Question exceeds maximum length (1000 characters)' });
    }

    const result = await askDocument({
      userId,
      documentId,
      question,
      conversationId
    });

    res.status(200).json({
      success: true,
      answer: result.answer,
      sources: result.sources,
      conversationId: result.conversationId
    });
  } catch (error) {
    console.error('[RAG Controller] askQuestion error:', error.message);
    const statusCode = error.message.includes('not found') || error.message.includes('unauthorized') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      message: error.message || 'Failed to generate answer from study material'
    });
  }
};

/**
 * Retrieves the conversation history for a document.
 * GET /api/docs/:id/conversation
 */
exports.getConversation = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const documentId = req.params.id;

    const conversation = await Conversation.findOne({ userId, documentId })
      .sort({ updatedAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      conversation: conversation || { messages: [] }
    });
  } catch (error) {
    console.error('[RAG Controller] getConversation error:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve conversation' });
  }
};

/**
 * Clears conversation history for a document.
 * DELETE /api/docs/:id/conversation
 */
exports.clearConversation = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const documentId = req.params.id;

    await Conversation.deleteMany({ userId, documentId });

    res.status(200).json({
      success: true,
      message: 'Conversation history cleared successfully'
    });
  } catch (error) {
    console.error('[RAG Controller] clearConversation error:', error);
    res.status(500).json({ success: false, message: 'Failed to clear conversation' });
  }
};

/**
 * Re-indexes a document (re-chunks and generates BGE 1024-dim vector embeddings).
 * POST /api/docs/:id/reindex
 */
exports.reindexDocument = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const documentId = req.params.id;

    const doc = await Document.findOne({ _id: documentId, user: userId });
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Document not found' });
    }

    if (!doc.extractedText) {
      return res.status(400).json({ success: false, message: 'No extracted text found to index' });
    }

    doc.processingStatus.embeddings = 'processing';
    await doc.save();

    // Generate semantic chunks (~450 tokens) from stored text
    const pages = [{ pageNumber: 1, text: doc.extractedText }];
    const chunks = createChunks({
      userId,
      documentId: doc._id,
      pages,
      originalName: doc.originalName,
      chunkTokenSize: parseInt(process.env.RAG_CHUNK_SIZE, 10) || 450,
      overlapTokenSize: parseInt(process.env.RAG_CHUNK_OVERLAP, 10) || 70
    });

    const chunksWithEmbeddings = await generateBatchEmbeddings(chunks);
    const count = await replaceDocumentChunks({
      userId,
      documentId: doc._id,
      chunksWithEmbeddings
    });

    doc.totalChunks = count;
    doc.chunkCount = count;
    doc.processingStatus.embeddings = 'completed';
    doc.processingStatus.status = 'completed';
    await doc.save();

    res.status(200).json({
      success: true,
      message: `Document re-indexed successfully with ${count} BGE 1024-dim chunks in Pinecone Vector DB`,
      totalChunks: count,
      chunkCount: count
    });
  } catch (error) {
    console.error('[RAG Controller] reindexDocument error:', error);
    res.status(500).json({ success: false, message: error.message || 'Re-indexing failed' });
  }
};

/**
 * Generates an adaptive, topic-targeted quiz using Grok.
 * POST /api/docs/:id/quiz/targeted
 */
exports.generateCustomQuiz = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const documentId = req.params.id;
    const { topic, difficulty, questionCount } = req.body;

    const questions = await generateTargetedQuiz({
      userId,
      documentId,
      topic,
      difficulty: difficulty || 'medium',
      questionCount: questionCount || 10
    });

    res.status(200).json({
      success: true,
      quiz: questions
    });
  } catch (error) {
    console.error('[RAG Controller] generateCustomQuiz error:', error.message);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to generate targeted quiz'
    });
  }
};

/**
 * Returns latest AI telemetry usage stats.
 * GET /api/rag/telemetry
 */
exports.getTelemetry = async (req, res) => {
  try {
    const logs = getTelemetryLogs(50);
    res.status(200).json({
      success: true,
      telemetry: logs
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
