/**
 * News Analysis Controller
 * Handles all news analysis operations
 */

const NewsAnalysis = require('../models/NewsAnalysis');
const geminiService = require('../services/geminiService');
const fileExtractor = require('../services/fileExtractor');
const urlScraper = require('../services/urlScraper');
const { cleanupFile } = require('../middleware/upload');

/**
 * POST /api/news/analyze
 * Analyze text or URL content
 */
const analyzeText = async (req, res) => {
  try {
    const { text, url, inputType = 'text' } = req.body;

    let content = '';
    let sourceUrl = null;
    let finalInputType = inputType;

    if (url) {
      // URL analysis
      try {
        content = await urlScraper.extractFromURL(url);
        sourceUrl = url;
        finalInputType = 'url';
      } catch (error) {
        return res.status(400).json({ error: error.message });
      }
    } else if (text) {
      // Direct text analysis
      content = text.trim();
      finalInputType = 'text';
    } else {
      return res.status(400).json({ error: 'Please provide text or URL to analyze.' });
    }

    if (content.length < 50) {
      return res.status(400).json({ error: 'Content too short. Please provide at least 50 characters.' });
    }

    // Run AI analysis
    let analysis;
    try {
      analysis = await geminiService.analyzeNews(content);
    } catch (error) {
      return res.status(503).json({ error: error.message });
    }

    // Save to database
    const newsDoc = new NewsAnalysis({
      userId: req.userId,
      inputType: finalInputType,
      sourceUrl,
      originalText: content.slice(0, 50000),
      ...analysis
    });
    await newsDoc.save();

    res.status(201).json({
      message: 'Analysis complete!',
      analysis: newsDoc
    });
  } catch (error) {
    console.error('Analyze text error:', error);
    res.status(500).json({ error: 'Analysis failed. Please try again.' });
  }
};

/**
 * POST /api/news/upload
 * Analyze uploaded file content
 */
const analyzeFile = async (req, res) => {
  const filePath = req.file?.path;

  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded.' });
    }

    // Extract text from file
    let content;
    try {
      content = await fileExtractor.extractText(filePath, req.file.mimetype);
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }

    if (!content || content.length < 50) {
      return res.status(400).json({ error: 'Could not extract sufficient text from file. Minimum 50 characters required.' });
    }

    const inputType = fileExtractor.getInputType(req.file.mimetype);

    // Run AI analysis
    let analysis;
    try {
      analysis = await geminiService.analyzeNews(content);
    } catch (error) {
      return res.status(503).json({ error: error.message });
    }

    // Save to database
    const newsDoc = new NewsAnalysis({
      userId: req.userId,
      inputType,
      originalText: content.slice(0, 50000),
      ...analysis
    });
    await newsDoc.save();

    res.status(201).json({
      message: 'File analysis complete!',
      analysis: newsDoc
    });
  } catch (error) {
    console.error('Analyze file error:', error);
    res.status(500).json({ error: 'File analysis failed. Please try again.' });
  } finally {
    // Always cleanup uploaded file
    cleanupFile(filePath);
  }
};

/**
 * GET /api/news/history
 * Get user's analysis history with filtering and pagination
 */
const getHistory = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      category,
      sentiment,
      search,
      sortBy = 'createdAt',
      order = 'desc'
    } = req.query;

    const query = { userId: req.userId };

    // Apply filters
    if (category && category !== 'all') query.category = category;
    if (sentiment && sentiment !== 'all') query.sentiment = sentiment;

    // Text search
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { shortSummary: { $regex: search, $options: 'i' } },
        { keywords: { $in: [new RegExp(search, 'i')] } }
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const sortOrder = order === 'asc' ? 1 : -1;

    const [analyses, total] = await Promise.all([
      NewsAnalysis.find(query)
        .select('-originalText') // Exclude large text field for list view
        .sort({ [sortBy]: sortOrder })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      NewsAnalysis.countDocuments(query)
    ]);

    res.json({
      analyses,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    console.error('Get history error:', error);
    res.status(500).json({ error: 'Failed to load history.' });
  }
};

/**
 * GET /api/news/stats
 * Get user's analysis statistics
 */
const getStats = async (req, res) => {
  try {
    const [total, sentimentStats, categoryStats, recentAnalyses] = await Promise.all([
      NewsAnalysis.countDocuments({ userId: req.userId }),
      NewsAnalysis.aggregate([
        { $match: { userId: req.userId } },
        { $group: { _id: '$sentiment', count: { $sum: 1 } } }
      ]),
      NewsAnalysis.aggregate([
        { $match: { userId: req.userId } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 5 }
      ]),
      NewsAnalysis.find({ userId: req.userId })
        .select('title shortSummary category sentiment confidence createdAt inputType')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean()
    ]);

    const stats = { total, positive: 0, negative: 0, neutral: 0 };
    sentimentStats.forEach(s => {
      if (s._id) stats[s._id.toLowerCase()] = s.count;
    });

    res.json({ stats, categoryStats, recentAnalyses });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ error: 'Failed to load statistics.' });
  }
};

/**
 * GET /api/news/:id
 * Get a single analysis by ID
 */
const getAnalysis = async (req, res) => {
  try {
    const analysis = await NewsAnalysis.findOne({
      _id: req.params.id,
      userId: req.userId
    });

    if (!analysis) {
      return res.status(404).json({ error: 'Analysis not found.' });
    }

    res.json({ analysis });
  } catch (error) {
    if (error.kind === 'ObjectId') {
      return res.status(404).json({ error: 'Analysis not found.' });
    }
    console.error('Get analysis error:', error);
    res.status(500).json({ error: 'Failed to load analysis.' });
  }
};

/**
 * DELETE /api/news/:id
 * Delete an analysis
 */
const deleteAnalysis = async (req, res) => {
  try {
    const analysis = await NewsAnalysis.findOneAndDelete({
      _id: req.params.id,
      userId: req.userId
    });

    if (!analysis) {
      return res.status(404).json({ error: 'Analysis not found.' });
    }

    res.json({ message: 'Analysis deleted successfully.' });
  } catch (error) {
    if (error.kind === 'ObjectId') {
      return res.status(404).json({ error: 'Analysis not found.' });
    }
    console.error('Delete analysis error:', error);
    res.status(500).json({ error: 'Failed to delete analysis.' });
  }
};

module.exports = { analyzeText, analyzeFile, getHistory, getStats, getAnalysis, deleteAnalysis };
