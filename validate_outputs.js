'use strict';

const fs = require('fs');
const path = require('path');
const {
  normalizeArticlesPayload,
  normalizeClassifiedPayload,
  validateArticlesPayload,
  validateClassifiedPayload,
  validateHtmlLinks
} = require('./lib/audit_briefing');

function readJson(fileName) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, fileName), 'utf8'));
}

function main() {
  const articles = normalizeArticlesPayload(readJson('articles.json'));
  const classified = normalizeClassifiedPayload(readJson('classified.json'));
  const html = fs.readFileSync(path.join(__dirname, 'preview_email.html'), 'utf8');
  const errors = []
    .concat(validateArticlesPayload(articles))
    .concat(validateClassifiedPayload(classified, articles))
    .concat(validateHtmlLinks(html));

  if (errors.length) {
    console.error('Output validation failed:');
    for (const error of errors) console.error('- ' + error);
    process.exit(1);
  }
  console.log('Output validation passed for ' + articles.meta.reportDate);
}

if (require.main === module) main();
