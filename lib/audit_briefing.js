'use strict';

const REQUIRED_POLICY_VERSION = '2026-04-27-broad-discovery-v1';

const CATEGORIES = [
  { id: 'CAT1', label: '제재·행정처분', color: '#8B1A1A', empty: '해당 기간 관련 제재·행정처분 뉴스 없음' },
  { id: 'CAT2', label: '수사·사법처리', color: '#1a3c6e', empty: '해당 기간 관련 수사·사법처리 뉴스 없음' },
  { id: 'CAT3', label: '내부통제·컴플라이언스', color: '#1e6b45', empty: '해당 기간 관련 내부통제·컴플라이언스 뉴스 없음' },
  { id: 'CAT4', label: '건전성·리스크', color: '#5a3d8f', empty: '해당 기간 관련 건전성·리스크 뉴스 없음' },
  { id: 'CAT5', label: 'IT·정보보호', color: '#2c6b8a', empty: '해당 기간 관련 IT·정보보호 뉴스 없음' },
  { id: 'CAT6', label: '법규·제도 변경', color: '#6b4a2a', empty: '해당 기간 관련 법규·제도 변경 뉴스 없음' }
];

function pad2(value) {
  return String(value).padStart(2, '0');
}

function formatKst(date) {
  const kst = new Date(date.getTime() + 9 * 3600000);
  return kst.getUTCFullYear() + '-' + pad2(kst.getUTCMonth() + 1) + '-' + pad2(kst.getUTCDate())
    + ' ' + pad2(kst.getUTCHours()) + ':' + pad2(kst.getUTCMinutes());
}

function parseDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isForbiddenArticleUrl(link) {
  if (typeof link !== 'string' || !/^https?:\/\//i.test(link)) return true;
  let url;
  try {
    url = new URL(link);
  } catch (_) {
    return true;
  }
  if (/(^|\.)news\.google\.com$/i.test(url.hostname)) return true;
  if (/\/rss\/articles\//i.test(url.pathname)) return true;
  if (url.searchParams.has('oc')) return true;
  return false;
}

function normalizeArticlesPayload(payload) {
  if (Array.isArray(payload)) {
    return {
      meta: {
        reportDate: '',
        windowStart: '',
        windowEnd: '',
        timezone: 'Asia/Seoul',
        dateRange: ''
      },
      articles: payload
    };
  }
  return payload;
}

function normalizeClassifiedPayload(payload) {
  if (payload && !payload.categories) {
    return { meta: {}, categories: payload };
  }
  return payload;
}

function validateArticlesPayload(rawPayload) {
  const payload = normalizeArticlesPayload(rawPayload);
  const errors = [];
  if (!payload || typeof payload !== 'object') return ['articles.json must contain an object payload'];
  if (!payload.meta || typeof payload.meta !== 'object') errors.push('articles.json meta is required');
  if (!Array.isArray(payload.articles)) errors.push('articles.json articles must be an array');
  if (errors.length) return errors;

  const meta = payload.meta;
  for (const key of ['reportDate', 'windowStart', 'windowEnd', 'timezone']) {
    if (!meta[key]) errors.push('articles.json meta.' + key + ' is required');
  }
  if (meta.timezone && meta.timezone !== 'Asia/Seoul') errors.push('articles.json meta.timezone must be Asia/Seoul');
  if (meta.policyVersion !== REQUIRED_POLICY_VERSION) {
    errors.push('articles.json meta.policyVersion must be ' + REQUIRED_POLICY_VERSION);
  }

  const start = parseDate(meta.windowStart);
  const end = parseDate(meta.windowEnd);
  if (!start) errors.push('articles.json meta.windowStart is invalid');
  if (!end) errors.push('articles.json meta.windowEnd is invalid');
  if (start && end && !(start < end)) errors.push('articles.json windowStart must be before windowEnd');

  const seenIdx = new Set();
  payload.articles.forEach((article, i) => {
    const prefix = 'articles[' + i + ']';
    if (!Number.isInteger(article.idx)) errors.push(prefix + '.idx must be an integer');
    if (seenIdx.has(article.idx)) errors.push(prefix + '.idx is duplicated: ' + article.idx);
    seenIdx.add(article.idx);
    for (const key of ['title', 'source', 'link', 'pubDate']) {
      if (!article[key]) errors.push(prefix + '.' + key + ' is required');
    }
    if (isForbiddenArticleUrl(article.link)) {
      errors.push(prefix + '.link must be a real publisher URL: ' + article.link);
    }
    const pubDate = parseDate(article.pubDate);
    if (!pubDate) {
      errors.push(prefix + '.pubDate is invalid');
    } else if (start && end && (pubDate < start || pubDate >= end)) {
      errors.push(prefix + '.pubDate is outside report window: ' + article.pubDate);
    }
  });

  return errors;
}

function validateClassifiedPayload(rawPayload, rawArticlesPayload) {
  const payload = normalizeClassifiedPayload(rawPayload);
  const articlesPayload = normalizeArticlesPayload(rawArticlesPayload);
  const errors = [];
  if (!payload || typeof payload !== 'object') return ['classified.json must contain an object payload'];
  if (!payload.categories || typeof payload.categories !== 'object') errors.push('classified.json categories is required');
  if (!payload.meta || typeof payload.meta !== 'object') {
    errors.push('classified.json meta is required');
  } else if (payload.meta.policyVersion !== REQUIRED_POLICY_VERSION) {
    errors.push('classified.json meta.policyVersion must be ' + REQUIRED_POLICY_VERSION);
  }
  if (errors.length) return errors;

  const articleIdx = new Set((articlesPayload.articles || []).map(article => article.idx));
  const assigned = new Set();
  for (const cat of CATEGORIES) {
    const items = payload.categories[cat.id];
    if (!Array.isArray(items)) {
      errors.push('classified.json categories.' + cat.id + ' must be an array');
      continue;
    }
    if (items.length > 7) errors.push(cat.id + ' has more than 7 items');
    items.forEach((item, i) => {
      const prefix = cat.id + '[' + i + ']';
      if (!Number.isInteger(item.idx)) errors.push(prefix + '.idx must be an integer');
      if (!articleIdx.has(item.idx)) errors.push(prefix + '.idx does not exist in articles.json: ' + item.idx);
      if (assigned.has(item.idx)) errors.push(prefix + '.idx is assigned to multiple categories: ' + item.idx);
      assigned.add(item.idx);
      if (typeof item.summary !== 'string' || !item.summary.trim()) errors.push(prefix + '.summary is required');
    });
  }
  return errors;
}

function validateHtmlLinks(html) {
  const errors = [];
  const re = /href=["']([^"']+)["']/gi;
  let match;
  while ((match = re.exec(html)) !== null) {
    if (isForbiddenArticleUrl(match[1])) errors.push('preview_email.html contains forbidden href: ' + match[1]);
  }
  return errors;
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

module.exports = {
  CATEGORIES,
  REQUIRED_POLICY_VERSION,
  formatKst,
  isForbiddenArticleUrl,
  normalizeArticlesPayload,
  normalizeClassifiedPayload,
  validateArticlesPayload,
  validateClassifiedPayload,
  validateHtmlLinks,
  escapeHtml
};
