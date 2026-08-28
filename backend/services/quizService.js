const Document = require('../models/Documents');
const DocumentChunk = require('../models/DocumentChunk');
const { generateQueryEmbedding } = require('./embeddingService');
const { searchSimilarChunks } = require('./vectorStoreService');
const { generateChatCompletion } = require('./providers/chatProvider');

/**
 * Uniformly shuffles options using Fisher-Yates and recalculates the correct answer index.
 * Eliminates LLM positional bias (e.g. favoring B or C).
 * 
 * @param {Object} question
 * @returns {Object}
 */
function shuffleQuestionOptions(question) {
  const originalOptions = (question.options || []).map(String);
  if (originalOptions.length !== 4) return question;

  const correctIdx = typeof question.correctAnswer === 'number'
    ? question.correctAnswer
    : (typeof question.correctAnswerIndex === 'number' ? question.correctAnswerIndex : 0);

  const correctText = originalOptions[correctIdx] ?? originalOptions[0];

  // Fisher-Yates random shuffle
  const shuffled = [...originalOptions];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  // Recalculate index of correct option
  const newCorrectIndex = shuffled.indexOf(correctText);

  return {
    ...question,
    options: shuffled,
    correctAnswer: newCorrectIndex >= 0 ? newCorrectIndex : 0
  };
}

/**
 * Generates an adaptive, topic-targeted, and difficulty-aware multiple-choice quiz using RAG chunks and Grok.
 * @param {Object} params
 * @param {string|mongoose.Types.ObjectId} params.userId
 * @param {string|mongoose.Types.ObjectId} params.documentId
 * @param {string} [params.topic] - Specific topic/concept (e.g. "Paging and Segmentation")
 * @param {string} [params.difficulty='medium'] - 'easy' | 'medium' | 'hard'
 * @param {number} [params.questionCount=10] - Number of questions (3-15)
 * @returns {Promise<Array<Object>>}
 */
async function generateTargetedQuiz({
  userId,
  documentId,
  topic,
  difficulty = 'medium',
  questionCount = 10
}) {
  const document = await Document.findOne({ _id: documentId, user: userId });
  if (!document) {
    throw new Error('Document not found or unauthorized access');
  }

  const count = Math.max(3, Math.min(15, parseInt(questionCount, 10) || 10));
  let contextChunks = [];

  // 1. If topic specified, retrieve most relevant chunks via BGE vector search
  if (topic && topic.trim()) {
    const queryEmbedding = await generateQueryEmbedding(topic.trim());
    contextChunks = await searchSimilarChunks({
      userId,
      documentId,
      queryEmbedding,
      topK: 6,
      minScore: 0.20
    });
  }

  // 2. If no topic or insufficient topic chunks, sample chunks across the document
  if (!contextChunks || contextChunks.length === 0) {
    contextChunks = await DocumentChunk.find({ userId, documentId })
      .limit(8)
      .lean();
  }

  // 3. Fallback to document extracted text or preview if chunks not yet generated
  let contextText = '';
  if (contextChunks && contextChunks.length > 0) {
    contextText = contextChunks
      .map(c => `[Page ${c.pageNumber || 1} - ${c.sectionTitle || 'Topic'}]:\n${c.content}`)
      .join('\n\n');
  } else {
    contextText = document.textPreview || (document.extractedText ? document.extractedText.slice(0, 8000) : '');
  }

  if (!contextText.trim()) {
    throw new Error('Document does not contain sufficient text for quiz generation');
  }

  const systemPrompt = `You are an expert university examiner creating a Multiple Choice Quiz (MCQ) for students.
Output strictly a valid JSON object with a single top-level key "questions" containing an array of question objects.`;

  const userPrompt = `Document Title: "${document.originalName}"
Target Topic: ${topic ? `"${topic}"` : 'Comprehensive Document Concepts'}
Target Difficulty: ${difficulty.toUpperCase()}
Number of Questions: ${count}

STRICT QUIZ QUALITY RULES:
1. Every question must be directly answerable from the provided Study Material below.
2. Formulate exactly 4 plausible options per question (indices 0, 1, 2, 3).
3. Ensure there is strictly ONE unambiguous, objectively correct answer.
4. UNIFORM ANSWER DISTRIBUTION: Distribute correct answers evenly across all 4 positions (A=0, B=1, C=2, D=3). Do NOT bias toward options B or C.
5. Provide a clear, educational explanation referencing the notes.
6. If difficulty is "EASY": Focus on direct definitions, basic concepts, and facts.
7. If difficulty is "MEDIUM": Focus on mechanics, compare/contrast, advantages, and processes.
8. If difficulty is "HARD": Focus on edge cases, analytical reasoning, and complex logic.

Output strictly in this JSON format:
{
  "questions": [
    {
      "question": "Question text here?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": 0,
      "explanation": "Clear explanation of why this answer is correct...",
      "difficulty": "${difficulty.toLowerCase()}",
      "topic": "${topic || 'General'}",
      "sourcePage": 1
    }
  ]
}

STUDY MATERIAL:
========================================
${contextText}
========================================`;

  const { content } = await generateChatCompletion({
    systemPrompt,
    messages: userPrompt,
    jsonMode: true,
    temperature: 0.0,
    maxTokens: 2048,
    operation: 'QUIZ_GENERATION',
    userId,
    documentId
  });

  let questions = [];
  try {
    const cleaned = content.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    questions = Array.isArray(parsed) ? parsed : (parsed.questions || []);
  } catch (err) {
    console.error('[QuizService] Failed to parse generated quiz JSON:', err.message);
    throw new Error('AI quiz response format error. Please try again.');
  }

  // Validate question structure and apply programmatic Fisher-Yates option shuffling
  const validatedQuestions = questions
    .filter(q => q && q.question && Array.isArray(q.options) && q.options.length === 4)
    .map(q => {
      const rawQuestion = {
        question: String(q.question),
        options: q.options.map(String),
        correctAnswer: typeof q.correctAnswer === 'number'
          ? q.correctAnswer
          : (typeof q.correctAnswerIndex === 'number' ? q.correctAnswerIndex : 0),
        explanation: q.explanation || 'Refer to study material for details.',
        difficulty: q.difficulty || difficulty.toLowerCase(),
        topic: q.topic || topic || 'General',
        sourcePage: q.sourcePage || 1
      };

      // Shuffles options and recalculates correct answer index to guarantee 25% uniform distribution across A, B, C, D
      return shuffleQuestionOptions(rawQuestion);
    });

  return validatedQuestions;
}

module.exports = {
  generateTargetedQuiz,
  shuffleQuestionOptions
};
