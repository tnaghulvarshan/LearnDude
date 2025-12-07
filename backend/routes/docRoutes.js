const express = require('express');
const router = express.Router();
const docController = require('../controllers/docController');
// Use your auth middleware safe import
const authMiddleware = require('../middleware/authMiddleware');
const verifyToken = authMiddleware.verifyToken || authMiddleware.protect || authMiddleware;
const multer = require('multer');
const upload = multer({ dest: 'uploads/' });

 
router.get('/', verifyToken, docController.getAllDocuments);     
router.get('/:id', verifyToken, docController.getDocumentById); // Ensure this exists if you use it
router.post('/upload', verifyToken, upload.single('file'), docController.uploadDocument);

 
router.get('/:id/quiz', verifyToken, docController.getDocumentQuiz);
router.post('/:id/quiz/score', verifyToken, docController.submitQuizScore);

module.exports = router;