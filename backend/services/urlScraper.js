/**
 * URL Content Scraper Service
 * Extracts article text from news URLs
 */

const axios = require('axios');
const cheerio = require('cheerio');

class URLScraperService {

  async extractFromURL(url) {
    // Validate URL format
    try {
      const parsed = new URL(url);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        throw new Error('Only http and https URLs are supported.');
      }
    } catch (e) {
      throw new Error('Invalid URL. Please enter a full URL like https://example.com/article');
    }

    // Rotate through realistic browser User-Agents
    const userAgents = [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0',
    ];
    const ua = userAgents[Math.floor(Math.random() * userAgents.length)];

    let html = '';
    try {
      const response = await axios.get(url, {
        timeout: 15000,
        headers: {
          'User-Agent': ua,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          'Accept-Encoding': 'gzip, deflate, br',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache',
          'Sec-Fetch-Dest': 'document',
          'Sec-Fetch-Mode': 'navigate',
          'Sec-Fetch-Site': 'none',
          'Upgrade-Insecure-Requests': '1',
          'Referer': 'https://www.google.com/',
        },
        maxRedirects: 10,
        responseType: 'text',
      });
      html = response.data;
    } catch (error) {
      if (error.code === 'ECONNREFUSED') throw new Error('Could not connect to the URL. Please check if it is accessible.');
      if (error.code === 'ETIMEDOUT' || error.code === 'ECONNABORTED') throw new Error('Request timed out. The website took too long to respond.');
      if (error.response?.status === 403) throw new Error('Access denied (403). This website blocks automated access. Try copying and pasting the article text directly.');
      if (error.response?.status === 404) throw new Error('Page not found (404). Please check the URL.');
      if (error.response?.status === 429) throw new Error('Too many requests (429). This website is rate-limiting access. Try again later.');
      throw new Error(`Failed to fetch URL: ${error.message}`);
    }

    const $ = cheerio.load(html);

    // Check for meta og:description as quick fallback
    const ogDescription = $('meta[property="og:description"]').attr('content') || '';
    const metaDescription = $('meta[name="description"]').attr('content') || '';

    // Remove junk elements
    $(
      'script, style, noscript, iframe, nav, header, footer, aside,' +
      '.ad, .ads, .advertisement, .advert, .social, .social-share,' +
      '.comments, .comment-section, .related, .recommended,' +
      '.newsletter, .subscribe, .popup, .modal, .cookie,' +
      '.sidebar, .widget, .breadcrumb, .pagination, .tags-list'
    ).remove();

    // Try article-specific selectors first (ordered best → worst)
    const selectors = [
      'article .content',
      'article .body',
      'article',
      '[itemprop="articleBody"]',
      '[class*="article-body"]',
      '[class*="article-content"]',
      '[class*="article-text"]',
      '[class*="story-body"]',
      '[class*="story-content"]',
      '[class*="post-body"]',
      '[class*="post-content"]',
      '[class*="entry-content"]',
      '[class*="news-body"]',
      '[class*="news-content"]',
      '[role="main"]',
      'main',
      '#content',
      '#main',
      '.content',
    ];

    let articleText = '';

    for (const sel of selectors) {
      try {
        const el = $(sel).first();
        if (el.length) {
          const text = el.text().replace(/\s+/g, ' ').trim();
          if (text.length > articleText.length && text.length > 150) {
            articleText = text;
          }
        }
      } catch (_) {}
    }

    // Fallback: collect all meaningful paragraphs
    if (articleText.length < 200) {
      const paras = [];
      $('p').each((_, el) => {
        const t = $(el).text().replace(/\s+/g, ' ').trim();
        if (t.length > 40) paras.push(t);
      });
      articleText = paras.join('\n\n');
    }

    // Last resort: use meta description
    if (articleText.length < 100 && (ogDescription || metaDescription)) {
      articleText = ogDescription || metaDescription;
    }

    articleText = articleText.replace(/\s{3,}/g, ' ').trim();

    if (articleText.length < 80) {
      throw new Error(
        'Could not extract article content from this URL.\n' +
        'Possible reasons:\n' +
        '• The site requires JavaScript to load content\n' +
        '• The article is behind a paywall\n' +
        '• The website blocks automated access\n\n' +
        'Tip: Copy and paste the article text directly using the Text tab.'
      );
    }

    console.log(`✅ URL scraped: ${url.slice(0, 60)}... (${articleText.length} chars)`);
    return articleText.slice(0, 12000);
  }
}

module.exports = new URLScraperService();