const express = require('express');
const router = express.Router();
const docController = require('../controllers/docController');
const ragController = require('../controllers/ragController');
const verifyToken = require('../middleware/authMiddleware');
const multer = require('multer');

// Multer storage setup
const upload = multer({
  dest: 'uploads/',
  limits: { fileSize: 25 * 1024 * 1024 } // 25 MB max limit
});

// Document Core CRUD
router.get('/', verifyToken, docController.getAllDocuments);
router.post('/upload', verifyToken, upload.single('file'), docController.uploadDocument);
router.get('/:id', verifyToken, docController.getDocumentById);
router.delete('/:id', verifyToken, docController.deleteDocument);

// Default Quiz Endpoints
router.get('/:id/quiz', verifyToken, docController.getDocumentQuiz);
router.post('/:id/quiz/score', verifyToken, docController.submitQuizScore);

// RAG AI Tutor & Conversational Endpoints
router.post('/:id/ask', verifyToken, ragController.askQuestion);
router.get('/:id/conversation', verifyToken, ragController.getConversation);
router.delete('/:id/conversation', verifyToken, ragController.clearConversation);

// Re-indexing & Custom RAG Quiz
router.post('/:id/reindex', verifyToken, ragController.reindexDocument);
router.post('/:id/quiz/targeted', verifyToken, ragController.generateCustomQuiz);

module.exports = router;
