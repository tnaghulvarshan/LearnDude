const express = require('express');
const router = express.Router();
const ragController = require('../controllers/ragController');
const verifyToken = require('../middleware/authMiddleware');

router.post('/docs/:id/ask', verifyToken, ragController.askQuestion);
router.get('/docs/:id/conversation', verifyToken, ragController.getConversation);
router.delete('/docs/:id/conversation', verifyToken, ragController.clearConversation);
router.post('/docs/:id/reindex', verifyToken, ragController.reindexDocument);
router.post('/docs/:id/quiz/targeted', verifyToken, ragController.generateCustomQuiz);
router.get('/telemetry', verifyToken, ragController.getTelemetry);

module.exports = router;
