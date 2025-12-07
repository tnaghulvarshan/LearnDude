const { GoogleGenerativeAI } = require("@google/generative-ai");
const pdfParse = require("pdf-parse");

async function processDocument(fileBuffer) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is missing");
    
    const genAI = new GoogleGenerativeAI(apiKey);
    // Use the "latest" alias for stability
    const model = genAI.getGenerativeModel({ 
        model: "gemini-flash-latest",
        // CRITICAL: Forces strictly valid JSON output to prevent syntax errors
        generationConfig: { responseMimeType: "application/json" }
    });

    // 1. Extract Raw Text
    const pdfData = await pdfParse(fileBuffer);
    const extractedText = pdfData.text;

    // 2. EXAM CHEAT SHEET PROMPT
    const prompt = `
      You are an expert tutor creating a "Exam Cheat Sheet" for a student. 
      Analyze the document provided below.

      TASK:
      Create a high-level summary of ALL major topics found in the text.
      
      STRICT OUTPUT RULES:
      1. Cover ALL major topics found in the text.
      2. For each topic, provide a 3-4 sentence summary.
      3. Synthesize into short, punchy BULLET POINTS.
      4. Use the tag [HEADER] for every Main Topic Title.
      5. For each topic provide: 
         - Concept: What is it?
         - Key Logic/Steps: How does it work?
         - Advantages: List 3-5 key benefits.
         - Disadvantages: List 3-5 limitations or drawbacks.
         - Complexity: Low/Medium/High (if applicable).
         - applications:List 2-3 key applications.
      6. IGNORE specific numerical examples. Focus on the General Logic.

      Output ONLY valid JSON in this format:
      {
        "summary": "A concise 3-sentence overview of the entire document.",
        "keywords": ["Keyword1", "Keyword2", "Keyword3", "Keyword4", "Keyword5"],
        "textPreview": "Your formatted cheat sheet content here (using [HEADER] tags and bullets)..."
      }

      Text to analyze:
      ${extractedText} 
    `;

    const result = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }]
    });

    const response = await result.response;
    let textResponse = response.text();
    
    // Cleanup logic for safety
    let aiData;
    try {
        let cleanText = textResponse.replace(/```json/g, "").replace(/```/g, "").trim();
        aiData = JSON.parse(cleanText);
    } catch (e) {
        console.error("JSON Parse Failed:", e.message);
        aiData = { 
            summary: "Analysis complete (Auto-formatting failed).", 
            keywords: ["Error parsing JSON"], 
            textPreview: textResponse 
        };
    }

    return {
      extractedText: extractedText,
      summary: aiData.summary,
      keywords: aiData.keywords,
      textPreview: aiData.textPreview
    };

  } catch (error) {
    console.error("AI Service Error:", error);
    return {
      extractedText: "",
      summary: "Error generating summary.",
      keywords: [],
      textPreview: ""
    };
  }
}

// --- UPDATED QUIZ FUNCTION (Optimized for Study Notes) ---
async function generateQuiz(textPreview) {
    try {
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) throw new Error("GEMINI_API_KEY is missing");
    
        const genAI = new GoogleGenerativeAI(apiKey);
        
        // Use JSON mode for the quiz too
        const model = genAI.getGenerativeModel({ 
            model: "gemini-flash-latest",
            generationConfig: { responseMimeType: "application/json" }
        });
    
        const prompt = `
          You are a strict teacher. 
          Create a Multiple Choice Quiz based STRICTLY on the provided Study Notes (Text Preview).
          
          Instructions:
          1. Look for topics marked with [HEADER] in the text.
          2. Generate 10 to 15 challenging questions based on these concepts.
          3. Each question must have 4 options.
          4. Clearly identify the correct answer index (0, 1, 2, or 3).
          5. Provide a brief explanation based on the notes.
          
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
          ${textPreview}
        `;
    
        const result = await model.generateContent({
            contents: [{ role: "user", parts: [{ text: prompt }] }]
        });

        const response = await result.response;
        const textResponse = response.text().replace(/```json|```/g, "").trim();
        
        return JSON.parse(textResponse);
    
      } catch (error) {
        console.error("Quiz Generation Error:", error);
        return []; 
      }
}

module.exports = { processDocument, generateQuiz };