const dns = require('dns');

// Ensure reliable DNS for Hugging Face Router
try {
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
} catch (e) {}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const EXPECTED_DIMENSIONS = parseInt(process.env.EMBEDDING_DIMENSIONS, 10) || 1024;
const DEFAULT_MODEL = process.env.EMBEDDING_MODEL || 'BAAI/bge-large-en-v1.5';

/**
 * Generates an embedding vector for a single text using Hugging Face BGE model.
 * @param {string} text
 * @param {number} [maxRetries=4]
 * @returns {Promise<number[]>} - 1024-dimensional dense vector
 */
async function generateEmbedding(text, maxRetries = 4) {
  if (!text || typeof text !== 'string' || !text.trim()) {
    throw new Error('Cannot generate embedding for empty text');
  }

  const token = process.env.HF_TOKEN;
  if (!token) {
    throw new Error('HF_TOKEN is missing in environment variables');
  }

  const model = process.env.EMBEDDING_MODEL || DEFAULT_MODEL;
  const endpoint = `https://router.huggingface.co/hf-inference/models/${model}`;

  let attempt = 0;
  while (attempt < maxRetries) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          inputs: [text.trim()],
          truncate: true
        })
      });

      if (!response.ok) {
        const errorBody = await response.text();
        const isRateLimit = response.status === 429 || response.status >= 500;
        if (attempt < maxRetries - 1 && isRateLimit) {
          attempt++;
          const waitTime = Math.pow(2, attempt) * 1000 + Math.random() * 500;
          console.warn(`[EmbeddingService] HF status ${response.status}. Retrying in ${Math.round(waitTime)}ms...`);
          await delay(waitTime);
          continue;
        }
        throw new Error(`Hugging Face API error (${response.status}): ${errorBody.slice(0, 150)}`);
      }

      const data = await response.json();
      const vector = Array.isArray(data) && Array.isArray(data[0]) ? data[0] : (Array.isArray(data) ? data : null);

      if (!vector || !Array.isArray(vector) || vector.length === 0) {
        throw new Error('Invalid vector response structure from Hugging Face BGE model');
      }

      // Strict Dimension Validation
      if (vector.length !== EXPECTED_DIMENSIONS) {
        console.warn(`[EmbeddingService] Warning: Vector dimension (${vector.length}) differs from configured (${EXPECTED_DIMENSIONS})`);
      }

      return vector;
    } catch (error) {
      attempt++;
      if (attempt >= maxRetries) {
        console.error(`[EmbeddingService] generateEmbedding failed after ${maxRetries} attempts:`, error.message);
        throw error;
      }
      const waitTime = Math.pow(2, attempt) * 1000;
      await delay(waitTime);
    }
  }
}

/**
 * Generates embeddings for an array of chunks in efficient batches using BGE model.
 * @param {Array<Object>} chunks - Array of chunk objects with `.content`
 * @param {Object} [options]
 * @param {number} [options.batchSize=6]
 * @returns {Promise<Array<Object>>} - Chunks enriched with `.embedding`, `.embeddingProvider`, `.embeddingModel`
 */
async function generateBatchEmbeddings(chunks, options = {}) {
  const token = process.env.HF_TOKEN;
  if (!token) throw new Error('HF_TOKEN is missing in environment variables');

  const model = process.env.EMBEDDING_MODEL || DEFAULT_MODEL;
  const endpoint = `https://router.huggingface.co/hf-inference/models/${model}`;
  const batchSize = options.batchSize || 6;
  const enrichedChunks = [];

  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    const textInputs = batch.map((c) => c.content.trim());

    let attempt = 0;
    let batchVectors = null;

    while (attempt < 4) {
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            inputs: textInputs,
            truncate: true
          })
        });

        if (!response.ok) {
          const errorBody = await response.text();
          if (attempt < 3 && (response.status === 429 || response.status >= 500)) {
            attempt++;
            await delay(Math.pow(2, attempt) * 1200);
            continue;
          }
          throw new Error(`HF batch status ${response.status}: ${errorBody.slice(0, 150)}`);
        }

        batchVectors = await response.json();
        break;
      } catch (err) {
        attempt++;
        if (attempt >= 4) throw err;
        await delay(Math.pow(2, attempt) * 1200);
      }
    }

    if (!Array.isArray(batchVectors) || batchVectors.length !== batch.length) {
      throw new Error('Batch vector count does not match input chunk count');
    }

    for (let j = 0; j < batch.length; j++) {
      enrichedChunks.push({
        ...batch[j],
        embedding: batchVectors[j],
        embeddingProvider: 'huggingface',
        embeddingModel: model,
        embeddingDimensions: batchVectors[j].length,
        embeddingVersion: 'v2-bge'
      });
    }

    if (i + batchSize < chunks.length) {
      await delay(250);
    }
  }

  return enrichedChunks;
}

/**
 * Generates an embedding vector for a student question using the exact same BGE model.
 * @param {string} query - Student question
 * @returns {Promise<number[]>} - 1024-dimensional query vector
 */
async function generateQueryEmbedding(query) {
  return generateEmbedding(query);
}

module.exports = {
  generateEmbedding,
  generateBatchEmbeddings,
  generateQueryEmbedding,
  EXPECTED_DIMENSIONS
};
