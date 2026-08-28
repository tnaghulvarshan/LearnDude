const pdfParse = require('pdf-parse');

/**
 * Normalizes and cleans raw extracted text while preserving academic context and headings.
 * @param {string} text - Raw input text
 * @returns {string} - Cleaned text
 */
function cleanText(text) {
  if (!text || typeof text !== 'string') return '';

  let cleaned = text
    // Normalize newlines
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    // Remove control characters (except tab and newline)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    // Fix squashed lowercaseUppercase word joins (common in PDF extraction)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    // Replace multiple spaces/tabs on the same line with a single space
    .replace(/[ \t]+/g, ' ')
    // Replace 3+ consecutive newlines with double newlines
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return cleaned;
}

/**
 * Extracts text from PDF while tracking individual page boundaries.
 * @param {Buffer} fileBuffer - PDF file buffer
 * @returns {Promise<{ fullText: string, pages: Array<{ pageNumber: number, text: string }>, numPages: number }>}
 */
async function extractTextWithPages(fileBuffer) {
  const pages = [];
  let currentPage = 1;

  const renderOptions = {
    pagerender: function (pageData) {
      return pageData.getTextContent().then(function (textContent) {
        let lastY, text = '';
        for (let item of textContent.items) {
          if (lastY === item.transform[5] || !lastY) {
            text += item.str;
          } else {
            text += '\n' + item.str;
          }
          lastY = item.transform[5];
        }

        const pageCleaned = cleanText(text);
        if (pageCleaned.length > 0) {
          pages.push({
            pageNumber: currentPage,
            text: pageCleaned
          });
        }
        currentPage++;
        return text;
      });
    }
  };

  const pdfData = await pdfParse(fileBuffer, renderOptions);
  const fullText = cleanText(pdfData.text);

  // If pagerender collected 0 pages for any reason, fallback to fullText as page 1
  if (pages.length === 0 && fullText.length > 0) {
    pages.push({
      pageNumber: 1,
      text: fullText
    });
  }

  return {
    fullText,
    pages,
    numPages: pdfData.numpages || pages.length || 1,
    info: pdfData.info
  };
}

/**
 * Detects section title or topic heading from a text chunk.
 * @param {string} text - Chunk text
 * @returns {string} - Extracted or fallback section title
 */
function extractSectionTitle(text) {
  if (!text) return 'General Notes';

  // 1. Check for [HEADER] tag
  const headerMatch = text.match(/\[HEADER\]\s*([^\n\r]+)/i);
  if (headerMatch && headerMatch[1]) {
    return headerMatch[1].trim().slice(0, 80);
  }

  // 2. Check for markdown headings (# Heading or ## Heading)
  const mdMatch = text.match(/^(?:#{1,3})\s+([^\n\r]+)/m);
  if (mdMatch && mdMatch[1]) {
    return mdMatch[1].trim().slice(0, 80);
  }

  // 3. Check for Chapter / Section / Unit keywords
  const chapterMatch = text.match(/^(?:Chapter|Section|Unit|Module|Topic)\s+[0-9A-Za-z:.\-_ ]+/im);
  if (chapterMatch) {
    return chapterMatch[0].trim().slice(0, 80);
  }

  // 4. Fallback: inspect the first non-empty line if it's short & title-like
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.length > 0 && lines[0].length < 60 && !lines[0].endsWith('.')) {
    return lines[0];
  }

  return 'General Notes';
}

module.exports = {
  cleanText,
  extractTextWithPages,
  extractSectionTitle
};
