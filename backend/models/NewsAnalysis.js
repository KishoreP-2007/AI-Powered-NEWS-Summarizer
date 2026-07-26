/**
 * News Analysis Model
 */

const mongoose = require('mongoose');

const newsAnalysisSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  inputType: {
    type: String,
    enum: ['text', 'url', 'image', 'pdf', 'docx', 'txt'],
    required: true
  },
  sourceUrl: {
    type: String,
    default: null
  },
  originalText: {
    type: String,
    required: true,
    maxlength: [100000, 'Content too large']
  },
  shortSummary: {
    type: String,
    default: ''
  },
  mediumSummary: {
    type: String,
    default: ''
  },
  detailedSummary: {
    type: String,
    default: ''
  },
  category: {
    type: String,
    enum: [
      'Politics', 'Technology', 'Business', 'Finance', 'Sports',
      'Health', 'Science', 'Education', 'Entertainment', 'Environment',
      'Crime', 'International', 'Other'
    ],
    default: 'Other'
  },
  sentiment: {
    type: String,
    enum: ['Positive', 'Negative', 'Neutral'],
    default: 'Neutral'
  },
  confidence: {
    type: Number,
    min: 0,
    max: 100,
    default: 0
  },
  keywords: [{
    type: String,
    trim: true
  }],
  topics: [{
    type: String,
    trim: true
  }],
  title: {
    type: String,
    default: ''
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  }
});

// Text index for search functionality
newsAnalysisSchema.index({
  originalText: 'text',
  shortSummary: 'text',
  title: 'text',
  keywords: 'text'
});

// Compound index for user-specific queries
newsAnalysisSchema.index({ userId: 1, createdAt: -1 });
newsAnalysisSchema.index({ userId: 1, category: 1 });
newsAnalysisSchema.index({ userId: 1, sentiment: 1 });

module.exports = mongoose.model('NewsAnalysis', newsAnalysisSchema);
