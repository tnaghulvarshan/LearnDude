const { Pinecone } = require('@pinecone-database/pinecone');
const DocumentChunk = require('../models/DocumentChunk');

/**
 * Initializes Pinecone Index if API key is provided
 */
function getPineconeIndex() {
  const apiKey = process.env.PINECONE_API_KEY;
  const indexName = process.env.PINECONE_INDEX_NAME || 'rag-index';
  if (!apiKey) return null;

  try {
    const pc = new Pinecone({ apiKey });
    return pc.index(indexName);
  } catch (err) {
    console.warn('[VectorStore] Pinecone initialization warning:', err.message);
    return null;
  }
}

/**
 * Computes cosine similarity between two numerical vector arrays.
 * @param {number[]} vecA
 * @param {number[]} vecB
 * @returns {number}
 */
function cosineSimilarity(vecA, vecB) {
  if (!vecA || !vecB || vecA.length !== vecB.length || vecA.length === 0) {
    return 0;
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }

  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Stores chunks and their 1024-dim BGE embeddings into Pinecone Vector DB and MongoDB.
 * @param {Object} params
 * @param {string|mongoose.Types.ObjectId} params.userId
 * @param {string|mongoose.Types.ObjectId} params.documentId
 * @param {Array<Object>} params.chunksWithEmbeddings
 * @returns {Promise<number>} - Count of saved chunks
 */
async function storeChunks({ userId, documentId, chunksWithEmbeddings }) {
  if (!chunksWithEmbeddings || chunksWithEmbeddings.length === 0) {
    return 0;
  }

  const uId = String(userId);
  const dId = String(documentId);

  // 1. Save to MongoDB DocumentChunk Collection
  const preparedChunks = chunksWithEmbeddings.map(chunk => ({
    ...chunk,
    userId,
    documentId,
    embeddingProvider: chunk.embeddingProvider || 'huggingface',
    embeddingModel: chunk.embeddingModel || 'BAAI/bge-large-en-v1.5',
    embeddingDimensions: chunk.embedding?.length || 1024,
    embeddingVersion: 'v2-bge'
  }));

  const inserted = await DocumentChunk.insertMany(preparedChunks);

  // 2. Upsert to Pinecone Vector DB
  const pineconeIndex = getPineconeIndex();
  if (pineconeIndex) {
    try {
      const pineconeVectors = inserted.map(chunk => ({
        id: `${dId}_${chunk.chunkIndex}`,
        values: chunk.embedding || [],
        metadata: {
          chunkId: String(chunk._id),
          userId: uId,
          documentId: dId,
          chunkIndex: chunk.chunkIndex,
          pageNumber: chunk.pageNumber || 1,
          sectionTitle: chunk.sectionTitle || 'General Notes',
          snippet: chunk.content ? chunk.content.slice(0, 400) : ''
        }
      }));

      // Upsert in batches of 100
      for (let i = 0; i < pineconeVectors.length; i += 100) {
        const batch = pineconeVectors.slice(i, i + 100);
        await pineconeIndex.upsert(batch);
      }
      console.log(`[VectorStore] Upserted ${pineconeVectors.length} vectors to Pinecone Index "${process.env.PINECONE_INDEX_NAME || 'rag-index'}"`);
    } catch (pineconeErr) {
      console.warn('[VectorStore] Pinecone upsert failed, stored in MongoDB:', pineconeErr.message);
    }
  }

  return inserted.length;
}

/**
 * Performs vector similarity search with strict userId and documentId isolation using Pinecone / MongoDB.
 * @param {Object} params
 * @param {string|mongoose.Types.ObjectId} params.userId - Authenticated user ID
 * @param {string|mongoose.Types.ObjectId} params.documentId - Target document ID
 * @param {number[]} params.queryEmbedding - Vector embedding of user query (1024-dim)
 * @param {number} [params.topK] - Number of chunks to retrieve
 * @param {number} [params.minScore] - Minimum similarity score threshold
 * @returns {Promise<Array<Object>>} - Array of top matching chunks with similarity scores
 */
async function searchSimilarChunks({
  userId,
  documentId,
  queryEmbedding,
  topK,
  minScore
}) {
  const k = topK || parseInt(process.env.RAG_TOP_K, 10) || 5;
  const threshold = minScore !== undefined ? minScore : (parseFloat(process.env.RAG_MIN_SCORE) || 0.30);

  const uId = String(userId);
  const dId = String(documentId);

  const pineconeIndex = getPineconeIndex();

  // 1. Try Pinecone Vector Search
  if (pineconeIndex) {
    try {
      const filter = {
        userId: { $eq: uId },
        documentId: { $eq: dId }
      };

      const queryResponse = await pineconeIndex.query({
        vector: queryEmbedding,
        topK: k,
        includeMetadata: true,
        filter
      });

      if (queryResponse.matches && queryResponse.matches.length > 0) {
        const matchChunkIds = queryResponse.matches
          .filter(m => m.score >= threshold && m.metadata?.chunkId)
          .map(m => m.metadata.chunkId);

        if (matchChunkIds.length > 0) {
          const dbChunks = await DocumentChunk.find({ _id: { $in: matchChunkIds }, userId }).lean();
          const chunkMap = new Map(dbChunks.map(c => [String(c._id), c]));

          const scored = queryResponse.matches
            .filter(m => m.score >= threshold)
            .map(m => {
              const fullChunk = chunkMap.get(String(m.metadata?.chunkId));
              return {
                ...(fullChunk || {}),
                _id: m.metadata?.chunkId || m.id,
                chunkIndex: m.metadata?.chunkIndex || 0,
                pageNumber: m.metadata?.pageNumber || 1,
                sectionTitle: m.metadata?.sectionTitle || 'General Notes',
                content: fullChunk?.content || m.metadata?.snippet || '',
                similarityScore: m.score
              };
            });

          if (scored.length > 0) {
            return scored;
          }
        }
      }
    } catch (pineconeQueryErr) {
      console.warn('[VectorStore] Pinecone query fallback to MongoDB:', pineconeQueryErr.message);
    }
  }

  // 2. Fallback: MongoDB Cosine Similarity Search
  const candidateChunks = await DocumentChunk.find({ userId, documentId })
    .select('+embedding')
    .lean();

  if (!candidateChunks || candidateChunks.length === 0) {
    return [];
  }

  // Check if chunks have outdated embedding dimensions (e.g. 3072 vs 1024)
  const firstChunk = candidateChunks[0];
  if (firstChunk.embedding && firstChunk.embedding.length !== queryEmbedding.length) {
    console.warn(`[VectorStore] Dimension mismatch detected: stored ${firstChunk.embedding.length}D vs query ${queryEmbedding.length}D`);
    return [];
  }

  const scoredChunks = candidateChunks
    .map(chunk => {
      const score = cosineSimilarity(queryEmbedding, chunk.embedding);
      delete chunk.embedding;
      return {
        ...chunk,
        similarityScore: score
      };
    })
    .filter(chunk => chunk.similarityScore >= threshold)
    .sort((a, b) => b.similarityScore - a.similarityScore);

  return scoredChunks.slice(0, k);
}

/**
 * Deletes all chunks associated with a given document for a user.
 * @param {Object} params
 * @param {string|mongoose.Types.ObjectId} params.userId
 * @param {string|mongoose.Types.ObjectId} params.documentId
 * @returns {Promise<{ deletedCount: number }>}
 */
async function deleteDocumentChunks({ userId, documentId }) {
  const uId = String(userId);
  const dId = String(documentId);

  // 1. Delete from MongoDB
  const result = await DocumentChunk.deleteMany({ userId, documentId });

  // 2. Delete from Pinecone
  const pineconeIndex = getPineconeIndex();
  if (pineconeIndex) {
    try {
      await pineconeIndex.deleteMany({
        filter: {
          userId: { $eq: uId },
          documentId: { $eq: dId }
        }
      });
    } catch (pErr) {
      console.warn('[VectorStore] Pinecone delete warning:', pErr.message);
    }
  }

  return { deletedCount: result.deletedCount };
}

/**
 * Replaces existing chunks for a document idempotently.
 * @param {Object} params
 * @param {string|mongoose.Types.ObjectId} params.userId
 * @param {string|mongoose.Types.ObjectId} params.documentId
 * @param {Array<Object>} params.chunksWithEmbeddings
 * @returns {Promise<number>}
 */
async function replaceDocumentChunks({ userId, documentId, chunksWithEmbeddings }) {
  await deleteDocumentChunks({ userId, documentId });
  return storeChunks({ userId, documentId, chunksWithEmbeddings });
}

/**
 * Counts chunks for a specific document.
 * @param {Object} params
 * @param {string|mongoose.Types.ObjectId} params.userId
 * @param {string|mongoose.Types.ObjectId} params.documentId
 * @returns {Promise<number>}
 */
async function countDocumentChunks({ userId, documentId }) {
  return DocumentChunk.countDocuments({ userId, documentId });
}

module.exports = {
  cosineSimilarity,
  storeChunks,
  searchSimilarChunks,
  deleteDocumentChunks,
  replaceDocumentChunks,
  countDocumentChunks
};
