'use strict';

const fs = require('fs');
const path = require('path');
const {
  CATEGORIES,
  escapeHtml,
  formatKst,
  normalizeArticlesPayload,
  normalizeClassifiedPayload,
  validateArticlesPayload,
  validateClassifiedPayload,
  validateHtmlLinks
} = require('./lib/audit_briefing');

function readJson(fileName) {
  const fullPath = path.join(__dirname, fileName);
  if (!fs.existsSync(fullPath)) throw new Error(fileName + ' not found');
  return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
}

function failIfErrors(label, errors) {
  if (errors.length === 0) return;
  throw new Error([label + ' failed:'].concat(errors.map(e => '- ' + e)).join('\n'));
}

function fmtTime(iso) {
  return formatKst(new Date(iso)).slice(11);
}

function buildCatBlock(cat, items) {
  let rows = `
<tr><td style="padding:0 26px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td style="background:${cat.color};color:#ffffff;padding:10px 14px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td style="font-size:15px;font-weight:800;color:#ffffff;letter-spacing:0;">${cat.id} - ${escapeHtml(cat.label)}</td>
        <td align="right" style="font-size:13px;font-weight:700;color:#ffffff;">${items.length}건</td>
      </tr></table>
    </td>
  </tr></table>
</td></tr>`;

  if (items.length === 0) {
    rows += `
<tr><td style="padding:10px 26px 0;">
  <div style="font-size:13px;color:#6b6456;font-style:italic;padding:6px 6px 10px;border-bottom:1px solid #c8c3b6;">${escapeHtml(cat.empty)}</div>
</td></tr>
<tr><td style="padding:12px 0;"></td></tr>`;
    return rows;
  }

  rows += `
<tr><td style="padding:0 26px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom:1px solid #c8c3b6;"><tr>
    <td width="44" align="center" style="padding:8px 6px;font-size:11px;font-weight:700;color:#6b6456;letter-spacing:.5px;">번호</td>
    <td style="padding:8px 6px;font-size:11px;font-weight:700;color:#6b6456;letter-spacing:.5px;">제목</td>
    <td width="100" align="center" style="padding:8px 6px;font-size:11px;font-weight:700;color:#6b6456;letter-spacing:.5px;">매체</td>
    <td width="60" align="center" style="padding:8px 6px;font-size:11px;font-weight:700;color:#6b6456;letter-spacing:.5px;">시간</td>
  </tr></table>
</td></tr>`;

  items.forEach((it, i) => {
    const num = String(i + 1).padStart(2, '0');
    const summary = it.summary
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom:1px solid #c8c3b6;"><tr>
            <td width="44"></td>
            <td colspan="3" style="padding:2px 6px 14px;font-size:13px;color:#2a3342;line-height:1.6;">${escapeHtml(it.summary)}</td>
          </tr></table>`
      : '';

    rows += `
<tr><td style="padding:0 26px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr valign="top">
    <td width="44" align="center" style="padding:12px 6px 4px;font-size:13px;font-weight:700;color:${cat.color};">${num}</td>
    <td style="padding:12px 6px 4px;">
      <a href="${escapeHtml(it.link)}" style="color:#0f1e33;text-decoration:none;">
        <div style="font-size:15px;font-weight:700;color:#0f1e33;line-height:1.4;letter-spacing:0;">${escapeHtml(it.title)}</div>
      </a>
    </td>
    <td width="100" align="center" style="padding:12px 6px 4px;font-size:12px;color:#3a4556;font-weight:600;">${escapeHtml(it.source)}</td>
    <td width="60" align="center" style="padding:12px 6px 4px;font-size:12px;color:#3a4556;font-weight:600;">${fmtTime(it.pubDate)}</td>
  </tr></table>
  ${summary}
</td></tr>`;
  });

  rows += '<tr><td style="padding:12px 0;"></td></tr>';
  return rows;
}

function main() {
  const articlesPayload = normalizeArticlesPayload(readJson('articles.json'));
  const classifiedPayload = normalizeClassifiedPayload(readJson('classified.json'));

  failIfErrors('articles.json validation', validateArticlesPayload(articlesPayload));
  failIfErrors('classified.json validation', validateClassifiedPayload(classifiedPayload, articlesPayload));

  const articleMap = new Map(articlesPayload.articles.map(article => [article.idx, article]));
  let total = 0;
  const catBlocks = CATEGORIES.map(cat => {
    const entries = classifiedPayload.categories[cat.id] || [];
    const items = entries.map(entry => {
      const article = articleMap.get(entry.idx);
      return article ? { ...article, summary: entry.summary || '' } : null;
    }).filter(Boolean);
    total += items.length;
    return buildCatBlock(cat, items);
  }).join('');

  const meta = articlesPayload.meta;
  const dateRange = meta.dateRange || (formatKst(new Date(meta.windowStart)) + ' ~ ' + formatKst(new Date(meta.windowEnd)) + ' KST');
  const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>증권감사 뉴스 브리핑</title>
<!--[if mso]>
<style type="text/css">
  body, table, td, div, p, a, span { font-family: 'Malgun Gothic', sans-serif !important; }
</style>
<![endif]-->
<link href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:#d9d5cc;font-family:'Pretendard Variable','Pretendard','Apple SD Gothic Neo','Malgun Gothic',sans-serif;-webkit-font-smoothing:antialiased;color:#222;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#d9d5cc;">
<tr><td align="center" style="padding:20px 0;">
<table role="presentation" width="720" cellpadding="0" cellspacing="0" border="0" style="max-width:720px;width:100%;background:#f2efe8;border:1px solid #0f1e33;">
<tr><td style="padding:22px 26px 18px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr valign="top">
    <td>
      <div style="font-size:24px;font-weight:800;color:#0f1e33;letter-spacing:0;line-height:1.15;">증권감사 뉴스 브리핑</div>
      <div style="font-size:13px;color:#3a4556;margin-top:8px;font-weight:600;line-height:1.5;">
        ${escapeHtml(meta.reportDate)} - 수집 ${escapeHtml(dateRange)}
      </div>
    </td>
    <td align="right" width="90" valign="top">
      <div style="font-size:26px;font-weight:800;color:#0f1e33;line-height:1;letter-spacing:0;">${total}건</div>
      <div style="font-size:11px;color:#3a4556;margin-top:4px;font-weight:600;">분류 기사</div>
    </td>
  </tr></table>
</td></tr>
${catBlocks}
<tr><td style="padding:20px 26px 22px;">
  <div style="font-size:11px;color:#6b6456;letter-spacing:.3px;line-height:1.7;font-weight:500;">
    Codex 수집·분류 - 실제 기사 URL 검증 - 정책 ${escapeHtml(meta.policyVersion)} - 수집 ${articlesPayload.articles.length}건 중 분류 ${total}건 - 내부감사용
  </div>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  failIfErrors('preview_email.html link validation', validateHtmlLinks(html));
  fs.writeFileSync(path.join(__dirname, 'preview_email.html'), html, 'utf8');
  console.log('[build_email] preview_email.html generated (' + total + ' items)');
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

module.exports = { main };
