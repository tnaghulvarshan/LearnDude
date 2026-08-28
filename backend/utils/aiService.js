const pdfParse = require('pdf-parse');
const { generateContentWithFallback } = require('../services/aiHelper');

/**
 * Shuffles options uniformly with Fisher-Yates and updates correctAnswer index.
 */
function shuffleOptions(question) {
  const originalOptions = (question.options || []).map(String);
  if (originalOptions.length !== 4) return question;

  const correctIdx = typeof question.correctAnswer === 'number'
    ? question.correctAnswer
    : (typeof question.correctAnswerIndex === 'number' ? question.correctAnswerIndex : 0);

  const correctText = originalOptions[correctIdx] ?? originalOptions[0];

  const shuffled = [...originalOptions];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const newCorrectIndex = shuffled.indexOf(correctText);

  return {
    ...question,
    options: shuffled,
    correctAnswer: newCorrectIndex >= 0 ? newCorrectIndex : 0
  };
}

async function processDocument(fileBuffer) {
  try {
    // 1. Extract Raw Text
    const pdfData = await pdfParse(fileBuffer);
    const extractedText = pdfData.text;

    // 2. EXAM CHEAT SHEET PROMPT - Context-aware, clean structuring without forced fake pros/cons
    const prompt = `
      You are an expert tutor creating an "Exam Cheat Sheet" for a student. 
      Analyze the study document provided below.

      TASK:
      Create a high-level, beautifully structured summary of ALL major topics found in the text.
      
      STRICT OUTPUT RULES:
      1. Cover ALL major topics, layers, or core concepts found in the text.
      2. Use the exact tag [HEADER] Topic Title for every Main Topic.
      3. For each topic, provide a clean structured breakdown using these clear side-headings:
         - Concept: What is it? (2-3 concise sentences defining the concept).
         - How It Works / Key Functions: Step-by-step logic, protocols, mechanisms, or operational workflow.
         - Key Characteristics: 2-4 key features or technical specifications.
         - Applications / Protocols: Real-world examples, protocols, or practical use cases.
         - Advantages & Limitations: (Include ONLY if the topic naturally has trade-offs or design pros/cons; do not force fake disadvantages on pure structural definitions).
      4. Format details in short, punchy bullet points.
      5. Do NOT break or split words across lines (e.g. write "Disadvantages" as one single word).
      6. IGNORE specific trivial numerical trivia; focus on conceptual understanding.

      Output ONLY valid JSON in this format:
      {
        "summary": "A concise 3-sentence executive overview of the entire document.",
        "keywords": ["Keyword1", "Keyword2", "Keyword3", "Keyword4", "Keyword5"],
        "textPreview": "Your formatted cheat sheet content here (using [HEADER] tags, clear side-headings, and bullets)..."
      }

      Text to analyze:
      ${extractedText.slice(0, 50000)}
    `;

    const textResponse = await generateContentWithFallback({
      contents: prompt,
      generationConfig: { responseMimeType: 'application/json' }
    });

    let aiData;
    try {
      const cleanText = textResponse.replace(/```json/g, '').replace(/```/g, '').trim();
      aiData = JSON.parse(cleanText);
    } catch (e) {
      console.error('JSON Parse Failed in processDocument:', e.message);
      aiData = {
        summary: 'Analysis complete (Formatting simplified).',
        keywords: ['Notes', 'Study Material'],
        textPreview: textResponse
      };
    }

    return {
      extractedText: extractedText,
      summary: aiData.summary,
      keywords: aiData.keywords || [],
      textPreview: aiData.textPreview || extractedText.slice(0, 500)
    };
  } catch (error) {
    console.error('AI Service Error:', error);
    return {
      extractedText: '',
      summary: 'Error generating summary.',
      keywords: [],
      textPreview: ''
    };
  }
}

async function generateQuiz(textPreview) {
  try {
    const prompt = `
      You are a strict teacher creating a Multiple Choice Quiz (MCQ) based on the provided Study Notes.
      
      Instructions:
      1. Look for topics marked with [HEADER] in the text.
      2. Generate 10 to 15 challenging questions based on these concepts.
      3. Each question must have exactly 4 options.
      4. UNIFORM ANSWER DISTRIBUTION: Distribute the correct answers evenly across all 4 positions (indices 0=A, 1=B, 2=C, 3=D). Do NOT favor options B or C.
      5. Clearly identify the correct answer index (0, 1, 2, or 3).
      6. Provide a brief explanation based on the notes.
      
      Output strictly in this JSON format:
      [
        {
          "question": "Question text?",
          "options": ["A", "B", "C", "D"],
          "correctAnswer": 0,
          "explanation": "Reasoning..."
        }
      ]

      Study Notes to quiz on:
      ${textPreview.slice(0, 40000)}
    `;

    const textResponse = await generateContentWithFallback({
      contents: prompt,
      generationConfig: { responseMimeType: 'application/json' }
    });

    const cleanText = textResponse.replace(/```json/g, '').replace(/```/g, '').trim();
    const rawQuestions = JSON.parse(cleanText);

    if (!Array.isArray(rawQuestions)) return [];

    // Apply programmatic option shuffling to guarantee uniform A, B, C, D answer spread
    return rawQuestions
      .filter(q => q && q.question && Array.isArray(q.options) && q.options.length === 4)
      .map(shuffleOptions);
  } catch (error) {
    console.error('Quiz Generation Error:', error);
    return [];
  }
}

module.exports = { processDocument, generateQuiz };
