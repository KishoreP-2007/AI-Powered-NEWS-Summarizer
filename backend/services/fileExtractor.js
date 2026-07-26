/**
 * File Extraction Service
 * Handles text extraction from various file types
 */

const fs = require('fs');
const path = require('path');

class FileExtractorService {
  /**
   * Extract text from PDF file
   */
  async extractFromPDF(filePath) {
    const pdfParse = require('pdf-parse');
    const dataBuffer = fs.readFileSync(filePath);
    const data = await pdfParse(dataBuffer);
    return data.text.trim();
  }

  /**
   * Extract text from DOCX file
   */
  async extractFromDOCX(filePath) {
    const mammoth = require('mammoth');
    const result = await mammoth.extractRawText({ path: filePath });
    return result.value.trim();
  }

  /**
   * Extract text from TXT file
   */
  extractFromTXT(filePath) {
    return fs.readFileSync(filePath, 'utf8').trim();
  }

  /**
   * Extract text from image using OCR (Tesseract.js)
   */
  async extractFromImage(filePath) {
    const Tesseract = require('tesseract.js');
    const { data: { text } } = await Tesseract.recognize(filePath, 'eng', {
      logger: () => {} // Suppress progress logs
    });
    return text.trim();
  }

  /**
   * Auto-detect file type and extract text
   * @param {string} filePath - Path to the uploaded file
   * @param {string} mimeType - MIME type of the file
   * @returns {string} Extracted text
   */
  async extractText(filePath, mimeType) {
    const ext = path.extname(filePath).toLowerCase();

    try {
      if (mimeType === 'application/pdf' || ext === '.pdf') {
        return await this.extractFromPDF(filePath);
      } else if (
        mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
        ext === '.docx'
      ) {
        return await this.extractFromDOCX(filePath);
      } else if (mimeType === 'text/plain' || ext === '.txt') {
        return this.extractFromTXT(filePath);
      } else if (['image/jpeg', 'image/jpg', 'image/png'].includes(mimeType) || ['.jpg', '.jpeg', '.png'].includes(ext)) {
        return await this.extractFromImage(filePath);
      } else {
        throw new Error(`Unsupported file type: ${mimeType}`);
      }
    } catch (error) {
      throw new Error(`Text extraction failed: ${error.message}`);
    }
  }

  /**
   * Get input type from MIME type
   */
  getInputType(mimeType) {
    const typeMap = {
      'application/pdf': 'pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
      'text/plain': 'txt',
      'image/jpeg': 'image',
      'image/jpg': 'image',
      'image/png': 'image'
    };
    return typeMap[mimeType] || 'text';
  }
}

module.exports = new FileExtractorService();
