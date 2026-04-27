'use strict';

/**
 * send_email.js
 * Sends preview_email.html through Gmail SMTP in GitHub Actions only.
 */

const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');
const {
  normalizeArticlesPayload,
  normalizeClassifiedPayload,
  validateArticlesPayload,
  validateClassifiedPayload,
  validateHtmlLinks
} = require('./lib/audit_briefing');

const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const match = line.match(/^\s*([^#=\s]+)\s*=\s*(.+?)\s*$/);
    if (match) process.env[match[1]] = match[2];
  }
}

const GMAIL_USER = process.env.GMAIL_USER || '';
const GMAIL_APP_PASSWORD = process.env.GMAIL_APP_PASSWORD || '';
const RECIPIENT = process.env.RECIPIENT || GMAIL_USER;

function readJson(fileName) {
  const fullPath = path.join(__dirname, fileName);
  if (!fs.existsSync(fullPath)) throw new Error(fileName + ' not found');
  return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
}

function validateOutputs(html) {
  const articles = normalizeArticlesPayload(readJson('articles.json'));
  const classified = normalizeClassifiedPayload(readJson('classified.json'));
  const errors = []
    .concat(validateArticlesPayload(articles))
    .concat(validateClassifiedPayload(classified, articles))
    .concat(validateHtmlLinks(html));
  if (errors.length) throw new Error('Pre-send validation failed:\n- ' + errors.join('\n- '));
  return articles.meta.reportDate;
}

async function send() {
  if (!GMAIL_USER || !GMAIL_APP_PASSWORD) {
    console.error('[send] GMAIL_USER or GMAIL_APP_PASSWORD is missing');
    process.exit(1);
  }

  const htmlPath = path.join(__dirname, 'preview_email.html');
  if (!fs.existsSync(htmlPath)) throw new Error('preview_email.html not found. Run build_email.js first.');
  const html = fs.readFileSync(htmlPath, 'utf8');
  const reportDate = validateOutputs(html);

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD }
  });

  await transporter.sendMail({
    from: `"증권감사 브리핑" <${GMAIL_USER}>`,
    to: RECIPIENT,
    subject: `[증권감사리포트] ${reportDate} 내부감사 뉴스 브리핑`,
    text: 'HTML 형식의 메일입니다.',
    html
  });

  console.log('[send] sent to ' + RECIPIENT);
}

send().catch(error => {
  console.error('[send] failed:', error.message);
  process.exit(1);
});
