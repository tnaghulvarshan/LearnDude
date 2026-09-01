const { GoogleGenerativeAI } = require('@google/generative-ai');

const FALLBACK_MODELS = [
  process.env.GEMINI_MODEL || 'gemini-3.6-flash',
  'gemini-3.6-flash',
  'gemini-3.7-flash',
  'gemini-3.5-flash',
  'gemini-flash-latest'
];

/**
 * Delay helper for exponential backoff
 */
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Generates content using Google Gemini with automatic multi-model failover
 * and exponential backoff retry for handling 503 (high demand) and 429 (rate limit) errors.
 * 
 * @param {Object} params
 * @param {string|Array} params.contents - Prompt text or contents array
 * @param {Object} [params.generationConfig] - Generation options (e.g. JSON mode)
 * @param {number} [params.maxRetries=3]
 * @returns {Promise<string>}
 */
async function generateContentWithFallback({
  contents,
  generationConfig = {},
  maxRetries = 3
}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is missing');

  const genAI = new GoogleGenerativeAI(apiKey);
  const modelsToTry = [...new Set(FALLBACK_MODELS.filter(Boolean))];

  let lastError = null;

  for (const modelName of modelsToTry) {
    let attempt = 0;
    while (attempt < maxRetries) {
      try {
        const model = genAI.getGenerativeModel({
          model: modelName,
          generationConfig
        });

        const formattedContents = typeof contents === 'string'
          ? [{ role: 'user', parts: [{ text: contents }] }]
          : contents;

        const result = await model.generateContent({ contents: formattedContents });
        const response = await result.response;
        return response.text();
      } catch (error) {
        attempt++;
        lastError = error;
        const msg = error.message || '';
        const isTransient = msg.includes('503') || msg.includes('429') || msg.includes('high demand') || msg.includes('exhausted');

        console.warn(`[AI Helper] Model "${modelName}" attempt ${attempt}/${maxRetries} failed: ${msg.slice(0, 120)}`);

        if (isTransient && attempt < maxRetries) {
          const waitTime = Math.pow(2, attempt) * 800 + Math.random() * 400;
          await delay(waitTime);
        } else {
          // Break to try next model in fallback list
          break;
        }
      }
    }
  }

  throw lastError || new Error('All Gemini AI model endpoints failed. Please check API key & try again.');
}

module.exports = {
  generateContentWithFallback,
  FALLBACK_MODELS
};
