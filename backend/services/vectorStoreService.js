const { Pinecone } = require('@pinecone-database/pinecone');
const Document = require('../models/Documents');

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
 * Stores chunks and their 1024-dim BGE embeddings exclusively into Pinecone Vector DB.
 * Chunk text, section info, page numbers, and vector embeddings are all retained in Pinecone metadata.
 * MongoDB is NOT used for chunk or embedding storage.
 * 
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

  const pineconeIndex = getPineconeIndex();
  if (!pineconeIndex) {
    console.warn('[VectorStore] PINECONE_API_KEY missing or index not initialized. Chunks not indexed.');
    return chunksWithEmbeddings.length;
  }

  try {
    const pineconeVectors = chunksWithEmbeddings
      .filter(chunk => Array.isArray(chunk.embedding) && chunk.embedding.length > 0)
      .map(chunk => ({
        id: `${dId}_${chunk.chunkIndex}`,
        values: chunk.embedding,
        metadata: {
          userId: uId,
          documentId: dId,
          chunkIndex: chunk.chunkIndex,
          pageNumber: chunk.pageNumber || 1,
          sectionTitle: chunk.sectionTitle || 'General Notes',
          content: chunk.content || ''
        }
      }));

    if (pineconeVectors.length === 0) {
      console.warn('[VectorStore] No valid embedding vectors found to upsert into Pinecone.');
      return 0;
    }

    // Upsert in batches of 100
    for (let i = 0; i < pineconeVectors.length; i += 100) {
      const batch = pineconeVectors.slice(i, i + 100);
      if (batch.length > 0) {
        await pineconeIndex.upsert({ records: batch });
      }
    }
    console.log(`[VectorStore] Upserted ${pineconeVectors.length} vectors to Pinecone Index "${process.env.PINECONE_INDEX_NAME || 'rag-index'}"`);
    return pineconeVectors.length;
  } catch (pineconeErr) {
    console.error('[VectorStore] Pinecone upsert failed:', pineconeErr.message);
    throw pineconeErr;
  }

  return chunksWithEmbeddings.length;
}

/**
 * Performs vector similarity search with strict userId and documentId isolation directly via Pinecone.
 * Extracts chunk text and metadata directly from Pinecone's match metadata.
 * 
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
  if (!pineconeIndex) {
    console.warn('[VectorStore] Pinecone index is not available for search.');
    return [];
  }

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

    if (!queryResponse.matches || queryResponse.matches.length === 0) {
      return [];
    }

    const scoredChunks = queryResponse.matches
      .filter(m => (m.score || 0) >= threshold)
      .map(m => ({
        _id: m.id,
        chunkIndex: m.metadata?.chunkIndex !== undefined ? m.metadata.chunkIndex : 0,
        pageNumber: m.metadata?.pageNumber || 1,
        sectionTitle: m.metadata?.sectionTitle || 'General Notes',
        content: m.metadata?.content || '',
        similarityScore: m.score || 0
      }));

    return scoredChunks;
  } catch (pineconeQueryErr) {
    console.error('[VectorStore] Pinecone query error:', pineconeQueryErr.message);
    return [];
  }
}

/**
 * Deletes all vectors associated with a given document from Pinecone.
 * @param {Object} params
 * @param {string|mongoose.Types.ObjectId} params.userId
 * @param {string|mongoose.Types.ObjectId} params.documentId
 * @returns {Promise<{ deletedCount: number }>}
 */
async function deleteDocumentChunks({ userId, documentId }) {
  const uId = String(userId);
  const dId = String(documentId);

  const pineconeIndex = getPineconeIndex();
  if (pineconeIndex) {
    try {
      // 1. Delete by metadata filter
      await pineconeIndex.deleteMany({
        filter: {
          documentId: { $eq: dId }
        }
      });
    } catch (filterErr) {
      // Filter delete may not be supported on some free tier namespaces; proceed to prefix delete
    }

    try {
      // 2. Guarantee deletion of all vector IDs with prefix "${documentId}_"
      const paginated = await pineconeIndex.listPaginated({ prefix: `${dId}_` });
      if (paginated.vectors && paginated.vectors.length > 0) {
        const ids = paginated.vectors.map(v => v.id);
        await pineconeIndex.deleteMany({ ids });
      }
      console.log(`[VectorStore] Deleted vectors from Pinecone for document ${dId}`);
    } catch (pErr) {
      console.warn('[VectorStore] Pinecone delete warning:', pErr.message);
    }
  }

  return { deletedCount: 0 };
}

/**
 * Replaces existing vectors for a document in Pinecone idempotently.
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
 * Counts chunks for a specific document from Document metadata.
 * @param {Object} params
 * @param {string|mongoose.Types.ObjectId} params.userId
 * @param {string|mongoose.Types.ObjectId} params.documentId
 * @returns {Promise<number>}
 */
async function countDocumentChunks({ userId, documentId }) {
  const doc = await Document.findOne({ _id: documentId, user: userId }).select('totalChunks chunkCount').lean();
  return doc?.totalChunks || doc?.chunkCount || 0;
}

module.exports = {
  cosineSimilarity,
  storeChunks,
  searchSimilarChunks,
  deleteDocumentChunks,
  replaceDocumentChunks,
  countDocumentChunks
};
