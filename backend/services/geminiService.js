/**
 * Google Gemini AI Service
 * Handles all AI analysis operations
 */

const { GoogleGenerativeAI } = require('@google/generative-ai');

class GeminiService {
  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn('⚠️  GEMINI_API_KEY not set. AI features will not work.');
    }
    this.genAI = new GoogleGenerativeAI(apiKey || 'placeholder');
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' }, { apiVersion: 'v1beta' });
  }

  /**
   * Analyze news content using Gemini AI
   * @param {string} text - The news content to analyze
   * @returns {Object} Analysis results
   */
  async analyzeNews(text) {
    const truncatedText = text.slice(0, 8000); // Limit to avoid token overflow

    const prompt = `You are an expert news analyst. Analyze the following news content and return ONLY a valid JSON object with no additional text, markdown, or explanation.

News Content:
"""
${truncatedText}
"""

Return this exact JSON structure:
{
  "shortSummary": "A concise summary in approximately 50 words",
  "mediumSummary": "A detailed summary in approximately 100 words covering key points",
  "detailedSummary": "A comprehensive summary in approximately 200 words with context, implications, and key details",
  "category": "One of: Politics, Technology, Business, Finance, Sports, Health, Science, Education, Entertainment, Environment, Crime, International",
  "sentiment": "One of: Positive, Negative, Neutral",
  "confidence": "A number between 0-100 representing sentiment confidence percentage",
  "keywords": ["array", "of", "5-10", "important", "keywords"],
  "topics": ["array", "of", "3-6", "topic", "tags"],
  "title": "A brief descriptive title for this article (10 words max)"
}

Rules:
- confidence must be a number (not string)
- keywords and topics must be arrays of strings
- category must be exactly one of the listed options
- sentiment must be exactly Positive, Negative, or Neutral
- Return ONLY the JSON object, nothing else`;

    try {
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const rawText = response.text();

      // Parse the JSON response
      return this.parseGeminiResponse(rawText);
    } catch (error) {
      console.error('Gemini API Error:', error.message);
      throw new Error(`AI analysis failed: ${error.message}`);
    }
  }

  /**
   * Parse and validate Gemini's response
   */
  parseGeminiResponse(rawText) {
    try {
      // Remove potential markdown code blocks
      let cleanText = rawText
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();

      // Find JSON object in response
      const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        cleanText = jsonMatch[0];
      }

      const parsed = JSON.parse(cleanText);

      // Validate and sanitize fields
      const validCategories = [
        'Politics', 'Technology', 'Business', 'Finance', 'Sports',
        'Health', 'Science', 'Education', 'Entertainment', 'Environment',
        'Crime', 'International'
      ];
      const validSentiments = ['Positive', 'Negative', 'Neutral'];

      return {
        shortSummary: String(parsed.shortSummary || ''),
        mediumSummary: String(parsed.mediumSummary || ''),
        detailedSummary: String(parsed.detailedSummary || ''),
        category: validCategories.includes(parsed.category) ? parsed.category : 'Other',
        sentiment: validSentiments.includes(parsed.sentiment) ? parsed.sentiment : 'Neutral',
        confidence: Math.min(100, Math.max(0, Number(parsed.confidence) || 75)),
        keywords: Array.isArray(parsed.keywords) ? parsed.keywords.slice(0, 10) : [],
        topics: Array.isArray(parsed.topics) ? parsed.topics.slice(0, 6) : [],
        title: String(parsed.title || '').slice(0, 100)
      };
    } catch (parseError) {
      console.error('JSON Parse Error:', parseError.message);
      console.error('Raw text:', rawText.slice(0, 500));
      throw new Error('Failed to parse AI response. Please try again.');
    }
  }
}

module.exports = new GeminiService();
