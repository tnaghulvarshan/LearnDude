const Document = require('../models/Documents'); // Check if file is Document.js or Documents.js
const { processDocument, generateQuiz } = require("../utils/aiService"); // <--- FIX 1: Import the correct function name
const fs = require('fs');

exports.uploadDocument = async (req, res) => {
  try {
    // 1. Validation: Ensure file exists
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    // 2. Validation: Ensure User is logged in
    // This handles the "User path required" error by checking both JWT standard (.id) and Mongo standard (._id)
    const userId = req.user.id || req.user._id;
    if (!userId) {
      return res.status(401).json({ message: "User authentication failed. No ID found." });
    }

    // 3. Read File Buffer (Fix for Multer DiskStorage)
    // Since Multer saved the file to 'uploads/', we must read it back to send to the AI.
    const filePath = req.file.path;
    const fileBuffer = fs.readFileSync(filePath); 

    // 4. AI Processing
    // This sends the buffer to Gemini and waits for the summary/keywords
    const aiResult = await processDocument(fileBuffer);

    // 5. Create Database Record
   const newDoc = new Document({
      user: userId, 
      originalName: req.file.originalname,
      fileType: req.file.mimetype,
      
      extractedText: aiResult.extractedText,
      summary: aiResult.summary,
      keywords: aiResult.keywords,
      // ADD THIS LINE:
      // We save the clean preview. If AI didn't give one, we fallback to a slice of raw text.
      textPreview: aiResult.textPreview || aiResult.extractedText.substring(0, 500)
    });

    // 6. Save to MongoDB
    await newDoc.save();

    // 7. Cleanup (Optional but Recommended)
    // Delete the file from the 'uploads/' folder since it's now in the database (or processed)
    // If you want to keep the PDF on disk, remove this line.
    try {
        fs.unlinkSync(filePath);
    } catch (cleanupErr) {
        console.warn("Failed to delete temp file:", cleanupErr);
    }

    // 8. Respond to Frontend
    res.status(201).json(newDoc);

  } catch (error) {
    console.error("Upload Controller Error:", error);
    res.status(500).json({ message: "Server Error", error: error.message });
  }
};

exports.getAllDocuments = async (req, res) => {
  try {
    const docs = await Document.find({ user: req.user.id }) // Make sure req.user.id is correct based on your auth middleware
      .select('-extractedText') 
      .sort({ createdAt: -1 });

    res.json(docs);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to fetch documents" });
  }
};

exports.getDocumentById = async (req, res) => {
  try {
    const doc = await Document.findById(req.params.id);
    
    if (!doc) return res.status(404).json({ message: "Document not found" });

    // Security Check
    if (doc.user.toString() !== req.user.id) {
      return res.status(401).json({ message: "Not authorized" });
    }

    res.json(doc);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server Error" });
  }
};
exports.getDocumentQuiz = async (req, res) => {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: "Document not found" });

    // 1. Check if quiz already exists in DB
    if (doc.quiz && doc.quiz.length > 0) {
      console.log("Fetching existing quiz from DB");
      return res.json(doc.quiz);
    }

    // 2. If not, generate it now (Lazy Generation)
    console.log("Generating new quiz for:", doc.originalName);
    
    // Safety check: ensure we have text to work with
    if (!doc.extractedText) {
        return res.status(400).json({ message: "No text found in document to generate quiz." });
    }

    const quizData = await generateQuiz(doc.extractedText);

    if (!quizData || quizData.length === 0) {
      return res.status(500).json({ message: "AI failed to generate quiz." });
    }

    // 3. Save to DB for next time
    doc.quiz = quizData;
    await doc.save();

    res.json(doc.quiz);

  } catch (error) {
    console.error("Quiz Controller Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};
exports.submitQuizScore = async (req, res) => {
  try {
    const { score } = req.body; // Expecting score percentage (e.g., 85)
    const doc = await Document.findById(req.params.id);
    
    if (!doc) return res.status(404).json({ message: "Document not found" });

    // Update the score
    doc.quizScore = score;
    await doc.save();

    res.status(200).json({ message: "Score saved", quizScore: doc.quizScore });
  } catch (error) {
    console.error("Submit Score Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};