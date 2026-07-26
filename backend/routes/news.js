/**
 * News Analysis Routes
 */

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const {
  analyzeText,
  analyzeFile,
  getHistory,
  getStats,
  getAnalysis,
  deleteAnalysis
} = require('../controllers/newsController');

// All routes require authentication
router.use(authMiddleware);

// Analysis routes
router.post('/analyze', analyzeText);
router.post('/upload', upload.single('file'), analyzeFile);

// History & stats
router.get('/stats', getStats);
router.get('/history', getHistory);

// Single analysis CRUD
router.get('/:id', getAnalysis);
router.delete('/:id', deleteAnalysis);

module.exports = router;
