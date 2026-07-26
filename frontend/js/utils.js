/**
 * API Client & Auth Utilities
 * Shared across all frontend pages
 */

const API_BASE = '/api';

// ========== Auth Helpers ==========
const Auth = {
  getToken() { return localStorage.getItem('token'); },
  getUser() {
    const u = localStorage.getItem('user');
    return u ? JSON.parse(u) : null;
  },
  setSession(token, user) {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  },
  clearSession() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },
  isLoggedIn() { return !!this.getToken(); },
  requireAuth() {
    if (!this.isLoggedIn()) {
      window.location.href = '/login.html';
      return false;
    }
    return true;
  },
  redirectIfLoggedIn() {
    if (this.isLoggedIn()) {
      window.location.href = '/dashboard.html';
      return true;
    }
    return false;
  },
  logout() {
    this.clearSession();
    window.location.href = '/login.html';
  }
};

// ========== API Client ==========
const API = {
  async request(method, endpoint, data = null, isFormData = false) {
    const headers = {};
    const token = Auth.getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const config = {
      method,
      headers,
    };

    if (data) {
      if (isFormData) {
        config.body = data;
      } else {
        headers['Content-Type'] = 'application/json';
        config.body = JSON.stringify(data);
      }
    }

    const response = await fetch(`${API_BASE}${endpoint}`, config);
    const json = await response.json();

    if (response.status === 401) {
      Auth.clearSession();
      window.location.href = '/login.html';
      throw new Error('Session expired');
    }

    if (!response.ok) {
      throw new Error(json.error || 'Request failed');
    }

    return json;
  },

  get: (endpoint) => API.request('GET', endpoint),
  post: (endpoint, data) => API.request('POST', endpoint, data),
  delete: (endpoint) => API.request('DELETE', endpoint),
  postForm: (endpoint, formData) => API.request('POST', endpoint, formData, true),

  auth: {
    register: (data) => API.post('/auth/register', data),
    login: (data) => API.post('/auth/login', data),
    profile: () => API.get('/auth/profile'),
  },

  news: {
    analyze: (data) => API.post('/news/analyze', data),
    upload: (formData) => API.postForm('/news/upload', formData),
    stats: () => API.get('/news/stats'),
    history: (params = {}) => {
      const q = new URLSearchParams(params).toString();
      return API.get(`/news/history${q ? '?' + q : ''}`);
    },
    get: (id) => API.get(`/news/${id}`),
    delete: (id) => API.delete(`/news/${id}`),
  }
};

// ========== Toast Notifications ==========
const Toast = {
  container: null,

  init() {
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'toast-container';
      document.body.appendChild(this.container);
    }
  },

  show(message, type = 'info', duration = 4000) {
    this.init();
    const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <span class="toast-icon">${icons[type]}</span>
      <span class="toast-message">${message}</span>
      <span class="toast-close">✕</span>
    `;
    toast.querySelector('.toast-close').addEventListener('click', () => this.remove(toast));
    this.container.appendChild(toast);
    setTimeout(() => this.remove(toast), duration);
  },

  remove(toast) {
    toast.style.animation = 'toastIn 0.3s reverse';
    setTimeout(() => toast.remove(), 300);
  },

  success: (msg) => Toast.show(msg, 'success'),
  error: (msg) => Toast.show(msg, 'error', 5000),
  info: (msg) => Toast.show(msg, 'info'),
  warning: (msg) => Toast.show(msg, 'warning'),
};

// ========== Theme Manager ==========
const Theme = {
  get() { return localStorage.getItem('theme') || 'dark'; },
  set(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  },
  toggle() {
    const current = this.get();
    this.set(current === 'dark' ? 'light' : 'dark');
    this.updateIcon();
  },
  updateIcon() {
    const btn = document.getElementById('themeToggle');
    if (btn) btn.textContent = this.get() === 'dark' ? '☀️' : '🌙';
  },
  init() {
    this.set(this.get());
    this.updateIcon();
  }
};

// ========== Navbar ==========
const Navbar = {
  init(activePage = '') {
    const nav = document.getElementById('mainNav');
    if (!nav) return;

    const user = Auth.getUser();
    const initials = user ? user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) : 'U';

    const isLoggedIn = Auth.isLoggedIn();

    nav.innerHTML = `
      <div class="navbar-inner">
        <a href="${isLoggedIn ? '/dashboard.html' : '/index.html'}" class="nav-brand">
          <div class="nav-brand-icon">📰</div>
          <span>NewsAI</span>
        </a>
        ${isLoggedIn ? `
          <ul class="nav-links">
            <li><a href="/dashboard.html" class="${activePage === 'dashboard' ? 'active' : ''}">🏠 <span>Dashboard</span></a></li>
            <li><a href="/analyze.html" class="${activePage === 'analyze' ? 'active' : ''}">🔬 <span>Analyze</span></a></li>
            <li><a href="/history.html" class="${activePage === 'history' ? 'active' : ''}">📋 <span>History</span></a></li>
            <li><a href="/profile.html" class="${activePage === 'profile' ? 'active' : ''}">👤 <span>Profile</span></a></li>
          </ul>
        ` : ''}
        <div class="nav-actions">
          <button class="theme-toggle" id="themeToggle" onclick="Theme.toggle()">🌙</button>
          ${isLoggedIn ? `
            <div class="nav-user">
              <div class="avatar">${initials}</div>
              <button class="btn btn-ghost btn-sm" onclick="Auth.logout()">Logout</button>
            </div>
          ` : `
            <a href="/login.html" class="btn btn-ghost btn-sm">Login</a>
            <a href="/register.html" class="btn btn-primary btn-sm">Sign Up</a>
          `}
        </div>
      </div>
    `;

    Theme.init();
  }
};

// ========== Utility Functions ==========
const Utils = {
  formatDate(dateStr) {
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  },

  timeAgo(dateStr) {
    const now = new Date();
    const date = new Date(dateStr);
    const diff = now - date;
    const mins = Math.floor(diff / 60000);
    const hrs = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    if (hrs < 24) return `${hrs}h ago`;
    if (days < 7) return `${days}d ago`;
    return Utils.formatDate(dateStr);
  },

  truncate(text, length = 100) {
    if (!text) return '';
    return text.length > length ? text.slice(0, length) + '...' : text;
  },

  getSentimentBadge(sentiment) {
    const map = {
      'Positive': 'badge-positive',
      'Negative': 'badge-negative',
      'Neutral': 'badge-neutral'
    };
    const icons = { 'Positive': '📈', 'Negative': '📉', 'Neutral': '➡️' };
    return `<span class="badge ${map[sentiment] || 'badge-neutral'}">${icons[sentiment] || ''} ${sentiment}</span>`;
  },

  getCategoryBadge(category) {
    const colors = {
      'Politics': 'badge-amber', 'Technology': 'badge-blue', 'Business': 'badge-teal',
      'Finance': 'badge-teal', 'Sports': 'badge-positive', 'Health': 'badge-positive',
      'Science': 'badge-blue', 'Education': 'badge-purple', 'Entertainment': 'badge-purple',
      'Environment': 'badge-positive', 'Crime': 'badge-negative', 'International': 'badge-amber'
    };
    return `<span class="badge ${colors[category] || 'badge-blue'}">${category}</span>`;
  },

  getInputTypeIcon(type) {
    const icons = { text: '📝', url: '🔗', image: '🖼️', pdf: '📄', docx: '📝', txt: '📃' };
    return icons[type] || '📄';
  },

  copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
      Toast.success('Copied to clipboard!');
    }).catch(() => {
      const el = document.createElement('textarea');
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      Toast.success('Copied!');
    });
  },

  showLoading(message = 'Analyzing with AI...') {
    let overlay = document.getElementById('loadingOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'loadingOverlay';
      overlay.className = 'loading-overlay';
      document.body.appendChild(overlay);
    }
    overlay.innerHTML = `
      <div class="spinner" style="width:48px;height:48px;border-width:3px;"></div>
      <div class="loading-text">${message}</div>
    `;
    overlay.style.display = 'flex';
  },

  hideLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) overlay.style.display = 'none';
  }
};
