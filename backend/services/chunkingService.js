const { extractSectionTitle } = require('./textProcessingService');

/**
 * Estimates token count from text (~4 characters per token).
 * @param {string} text
 * @returns {number}
 */
function estimateTokenCount(text) {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

/**
 * Splits large text recursively into sub-segments by paragraphs, sentences, or word boundaries.
 * @param {string} text
 * @param {number} maxChars
 * @returns {string[]}
 */
function splitTextIntoSegments(text, maxChars) {
  if (text.length <= maxChars) {
    return [text];
  }

  // 1. Try splitting by double newline (paragraphs)
  const paragraphs = text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
  if (paragraphs.length > 1) {
    const segments = [];
    for (const para of paragraphs) {
      if (para.length <= maxChars) {
        segments.push(para);
      } else {
        segments.push(...splitTextIntoSegments(para, maxChars));
      }
    }
    return segments;
  }

  // 2. Try splitting by sentences (.!?)
  const sentences = text.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) || [text];
  if (sentences.length > 1) {
    const segments = [];
    for (const sent of sentences) {
      const trimmed = sent.trim();
      if (!trimmed) continue;
      if (trimmed.length <= maxChars) {
        segments.push(trimmed);
      } else {
        segments.push(...splitTextIntoSegments(trimmed, maxChars));
      }
    }
    return segments;
  }

  // 3. Fallback: split by space/word boundary
  const words = text.split(/\s+/);
  const segments = [];
  let current = '';

  for (const word of words) {
    if ((current + ' ' + word).trim().length <= maxChars) {
      current = (current + ' ' + word).trim();
    } else {
      if (current) segments.push(current);
      current = word;
    }
  }
  if (current) segments.push(current);

  return segments;
}

/**
 * Semantic-aware chunking engine that processes extracted pages into structured chunks with metadata.
 * @param {Object} params
 * @param {string|mongoose.Types.ObjectId} params.userId
 * @param {string|mongoose.Types.ObjectId} params.documentId
 * @param {Array<{ pageNumber: number, text: string }>} params.pages
 * @param {string} params.originalName
 * @param {number} [params.chunkTokenSize]
 * @param {number} [params.overlapTokenSize]
 * @returns {Array<Object>}
 */
function createChunks({
  userId,
  documentId,
  pages,
  originalName = 'Document',
  chunkTokenSize,
  overlapTokenSize
}) {
  const targetTokenSize = chunkTokenSize || parseInt(process.env.RAG_CHUNK_SIZE, 10) || 700;
  const overlapTokens = overlapTokenSize || parseInt(process.env.RAG_CHUNK_OVERLAP, 10) || 120;

  const maxChars = targetTokenSize * 4;
  const overlapChars = overlapTokens * 4;

  const chunks = [];
  let chunkIndex = 0;
  let runningSectionTitle = 'General Overview';

  for (const page of pages) {
    const pageNumber = page.pageNumber || 1;
    const pageText = page.text || '';

    if (!pageText.trim()) continue;

    // Detect if page introduces a new section
    const pageSection = extractSectionTitle(pageText);
    if (pageSection && pageSection !== 'General Notes') {
      runningSectionTitle = pageSection;
    }

    const segments = splitTextIntoSegments(pageText, maxChars);
    let currentChunkText = '';

    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];

      if ((currentChunkText + '\n\n' + segment).trim().length <= maxChars) {
        currentChunkText = currentChunkText
          ? (currentChunkText + '\n\n' + segment).trim()
          : segment;
      } else {
        if (currentChunkText.trim().length > 30) {
          const sectionTitle = extractSectionTitle(currentChunkText) || runningSectionTitle;
          if (sectionTitle && sectionTitle !== 'General Notes') {
            runningSectionTitle = sectionTitle;
          }

          chunks.push({
            userId,
            documentId,
            chunkIndex: chunkIndex++,
            content: currentChunkText.trim(),
            pageNumber,
            sectionTitle: runningSectionTitle,
            tokenCount: estimateTokenCount(currentChunkText.trim()),
            metadata: {
              fileName: originalName,
              documentTitle: originalName.replace(/\.[^/.]+$/, '')
            }
          });
        }

        // Establish overlap from end of current chunk
        let overlap = '';
        if (currentChunkText.length > overlapChars) {
          overlap = currentChunkText.slice(-overlapChars);
          // Clean up partial word at start of overlap
          const firstSpace = overlap.indexOf(' ');
          if (firstSpace > 0) overlap = overlap.slice(firstSpace + 1);
        }

        currentChunkText = overlap ? (overlap + '\n\n' + segment).trim() : segment;
      }
    }

    // Flush remaining text on this page
    if (currentChunkText.trim().length > 30) {
      const sectionTitle = extractSectionTitle(currentChunkText) || runningSectionTitle;
      if (sectionTitle && sectionTitle !== 'General Notes') {
        runningSectionTitle = sectionTitle;
      }

      chunks.push({
        userId,
        documentId,
        chunkIndex: chunkIndex++,
        content: currentChunkText.trim(),
        pageNumber,
        sectionTitle: runningSectionTitle,
        tokenCount: estimateTokenCount(currentChunkText.trim()),
        metadata: {
          fileName: originalName,
          documentTitle: originalName.replace(/\.[^/.]+$/, '')
        }
      });
    }
  }

  return chunks;
}

module.exports = {
  createChunks,
  estimateTokenCount
};
