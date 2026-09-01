const fs = require('fs');
const Document = require('../models/Documents');
const Conversation = require('../models/Conversation');
const { processDocument, generateQuiz } = require('../utils/aiService');
const { extractTextWithPages } = require('../services/textProcessingService');
const { createChunks } = require('../services/chunkingService');
const { generateBatchEmbeddings } = require('../services/embeddingService');
const { storeChunks, deleteDocumentChunks } = require('../services/vectorStoreService');

exports.uploadDocument = async (req, res) => {
  let filePath = null;
  try {
    // 1. Validation
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const userId = req.user.id || req.user._id;
    if (!userId) {
      return res.status(401).json({ message: 'User authentication failed' });
    }

    filePath = req.file.path;
    const fileBuffer = fs.readFileSync(filePath);

    // 2. Extract Text with Page Boundaries
    let extractionResult;
    try {
      extractionResult = await extractTextWithPages(fileBuffer);
    } catch (extractErr) {
      console.warn('[Upload] Page-aware extraction fallback:', extractErr.message);
      extractionResult = {
        fullText: '',
        pages: [],
        numPages: 1
      };
    }

    // 3. AI Processing (Summary, Keywords, Cheat Sheet Notes)
    const aiResult = await processDocument(fileBuffer);
    const extractedText = extractionResult.fullText || aiResult.extractedText || '';

    // 4. Create Initial Database Record
    const rawSize = req.file.size || fileBuffer.length;
    const formattedSize = rawSize > 1024 * 1024
      ? `${(rawSize / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.round(rawSize / 1024)} KB`;

    const docTitle = req.file.originalname.replace(/\.[^/.]+$/, '');

    const newDoc = new Document({
      user: userId,
      originalName: req.file.originalname,
      title: docTitle,
      fileType: req.file.mimetype,
      fileSize: rawSize,
      fileSizeFormatted: formattedSize,
      pageCount: extractionResult.numPages || 1,
      totalChunks: 0,
      chunkCount: 0,
      extractedText: extractedText,
      summary: aiResult.summary,
      keywords: aiResult.keywords,
      textPreview: aiResult.textPreview || extractedText.substring(0, 500),
      processingStatus: {
        extraction: 'completed',
        summary: 'completed',
        embeddings: 'processing',
        status: 'processing'
      }
    });

    await newDoc.save();

    // 5. Ingestion Pipeline: Semantic Chunking & Pinecone Vector Embeddings
    try {
      const pages = extractionResult.pages && extractionResult.pages.length > 0
        ? extractionResult.pages
        : [{ pageNumber: 1, text: extractedText }];

      const rawChunks = createChunks({
        userId,
        documentId: newDoc._id,
        pages,
        originalName: req.file.originalname,
        chunkTokenSize: parseInt(process.env.RAG_CHUNK_SIZE, 10) || 450,
        overlapTokenSize: parseInt(process.env.RAG_CHUNK_OVERLAP, 10) || 70
      });

      if (rawChunks.length > 0) {
        const chunksWithEmbeddings = await generateBatchEmbeddings(rawChunks);
        const storedCount = await storeChunks({
          userId,
          documentId: newDoc._id,
          chunksWithEmbeddings
        });

        newDoc.totalChunks = storedCount;
        newDoc.chunkCount = storedCount;
        newDoc.processingStatus.embeddings = 'completed';
        newDoc.processingStatus.status = 'completed';
      } else {
        newDoc.totalChunks = 0;
        newDoc.chunkCount = 0;
        newDoc.processingStatus.embeddings = 'completed';
        newDoc.processingStatus.status = 'completed';
      }

      await newDoc.save();
    } catch (ragErr) {
      console.error('[Upload] RAG Indexing Warning (Document still saved):', ragErr.message);
      newDoc.processingStatus.embeddings = 'failed';
      newDoc.processingStatus.error = ragErr.message;
      newDoc.processingStatus.status = 'completed';
      await newDoc.save();
    }

    // 6. Cleanup temp file
    try {
      if (filePath && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (cleanupErr) {
      console.warn('Failed to delete temp file:', cleanupErr);
    }

    // 7. Return complete document record
    res.status(201).json(newDoc);
  } catch (error) {
    console.error('Upload Controller Error:', error);
    if (filePath && fs.existsSync(filePath)) {
      try { fs.unlinkSync(filePath); } catch (e) {}
    }
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

exports.getAllDocuments = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const docs = await Document.find({ user: userId })
      .select('-extractedText')
      .sort({ createdAt: -1 });

    res.json(docs);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to fetch documents' });
  }
};

exports.getDocumentById = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const doc = await Document.findOne({ _id: req.params.id, user: userId });

    if (!doc) return res.status(404).json({ message: 'Document not found' });

    res.json(doc);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

exports.deleteDocument = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const documentId = req.params.id;

    const doc = await Document.findOneAndDelete({ _id: documentId, user: userId });
    if (!doc) {
      return res.status(404).json({ message: 'Document not found or unauthorized' });
    }

    // Cascade delete vector chunks and chat history
    await deleteDocumentChunks({ userId, documentId });
    await Conversation.deleteMany({ userId, documentId });

    res.status(200).json({
      message: 'Document, vector chunks, and conversation history deleted successfully'
    });
  } catch (error) {
    console.error('Delete Document Error:', error);
    res.status(500).json({ message: 'Failed to delete document' });
  }
};

exports.getDocumentQuiz = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const doc = await Document.findOne({ _id: req.params.id, user: userId });
    if (!doc) return res.status(404).json({ message: 'Document not found' });

    // 1. Check if quiz already exists in DB
    if (doc.quiz && doc.quiz.length > 0) {
      return res.json(doc.quiz);
    }

    // 2. Lazy Generation
    const contextText = doc.textPreview || doc.extractedText;
    if (!contextText) {
      return res.status(400).json({ message: 'No text found in document to generate quiz.' });
    }

    const quizData = await generateQuiz(contextText);
    if (!quizData || quizData.length === 0) {
      return res.status(500).json({ message: 'AI failed to generate quiz.' });
    }

    doc.quiz = quizData;
    await doc.save();

    res.json(doc.quiz);
  } catch (error) {
    console.error('Quiz Controller Error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
};

exports.submitQuizScore = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const { score } = req.body;
    const doc = await Document.findOne({ _id: req.params.id, user: userId });

    if (!doc) return res.status(404).json({ message: 'Document not found' });

    doc.quizScore = score;
    await doc.save();

    res.status(200).json({ message: 'Score saved', quizScore: doc.quizScore });
  } catch (error) {
    console.error('Submit Score Error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
};