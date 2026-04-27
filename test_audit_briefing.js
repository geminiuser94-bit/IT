'use strict';

const assert = require('assert');
const {
  REQUIRED_POLICY_VERSION,
  isForbiddenArticleUrl,
  validateArticlesPayload,
  validateClassifiedPayload,
  validateHtmlLinks
} = require('./lib/audit_briefing');
const { buildRunPlan, policy } = require('./prepare_briefing_run');
const { OUTPUT_FILES, parseArgs } = require('./publish_outputs');

const meta = {
  reportDate: '2026-04-20~2026-04-26 TEST',
  windowStart: '2026-04-19T15:00:00.000Z',
  windowEnd: '2026-04-26T15:00:00.000Z',
  timezone: 'Asia/Seoul',
  policyVersion: REQUIRED_POLICY_VERSION,
  dateRange: '2026-04-20 00:00 ~ 2026-04-27 00:00 KST'
};

const articles = {
  meta,
  articles: [
    { idx: 0, title: '기사0', source: '매체0', link: 'https://www.example.com/news/0', pubDate: '2026-04-19T15:00:00.000Z' },
    { idx: 1, title: '기사1', source: '매체1', link: 'https://www.example.com/news/1', pubDate: '2026-04-26T14:59:59.000Z' }
  ]
};

assert.strictEqual(isForbiddenArticleUrl('https://news.google.com/rss/articles/x?oc=5'), true);
assert.strictEqual(isForbiddenArticleUrl('https://www.example.com/rss/articles/x'), true);
assert.strictEqual(isForbiddenArticleUrl('https://www.example.com/news/x?oc=5'), true);
assert.strictEqual(isForbiddenArticleUrl('https://www.example.com/news/x'), false);
assert.deepStrictEqual(validateArticlesPayload(articles), []);

const badArticles = {
  meta,
  articles: [
    { idx: 0, title: '밖', source: '매체0', link: 'https://www.example.com/news/out', pubDate: '2026-04-26T15:00:00.000Z' },
    { idx: 0, title: '구글', source: '매체1', link: 'https://news.google.com/rss/articles/x?oc=5', pubDate: '2026-04-20T01:00:00.000Z' }
  ]
};
assert(validateArticlesPayload(badArticles).length >= 3);

const classified = {
  meta,
  categories: {
    CAT1: [{ idx: 0, summary: '현장검사 관련 자체점검 필요' }],
    CAT2: [],
    CAT3: [],
    CAT4: [{ idx: 1, summary: '유동성 리스크 자체점검 필요' }],
    CAT5: [],
    CAT6: []
  }
};
assert.deepStrictEqual(validateClassifiedPayload(classified, articles), []);

const duplicate = JSON.parse(JSON.stringify(classified));
duplicate.categories.CAT3.push({ idx: 0, summary: '중복 배치' });
assert(validateClassifiedPayload(duplicate, articles).some(error => error.includes('multiple categories')));
assert(validateHtmlLinks('<a href="https://news.google.com/rss/articles/x?oc=5">x</a>').length === 1);

const oldClassified = JSON.parse(JSON.stringify(classified));
oldClassified.meta.policyVersion = 'legacy';
assert(validateClassifiedPayload(oldClassified, articles).some(error => error.includes('policyVersion')));

const plan = buildRunPlan({ startDate: '2026-04-13', endDate: '2026-04-20' });
assert.strictEqual(plan.meta.reportDate, '2026-04-13~2026-04-19 TEST');
assert.strictEqual(plan.meta.windowStart, '2026-04-12T15:00:00.000Z');
assert.strictEqual(plan.meta.windowEnd, '2026-04-19T15:00:00.000Z');
assert.strictEqual(plan.meta.policyVersion, policy.version);
assert(plan.discoverySweep.length >= 6);
assert(plan.discoverySweep.some(query => query.includes('임직원 매매')));
assert.strictEqual(plan.queryGroups.length, 6);
assert(plan.dateSpecificFallback.includes('2026-04-13 발행어음 금감원 증권사'));
assert(plan.dateSpecificFallback.includes('2026-04-13 삼성증권 발행어음'));
assert(plan.dateSpecificFallback.includes('2026-04-13 단일종목 레버리지 ETF 임직원 매매'));
assert(plan.coverageGuardrails.some(rule => rule.includes('0-item briefing')));
assert(plan.finalChecks.includes('npm run publish -- --dry-run'));
for (const group of plan.queryGroups) {
  assert(group.base && group.expansion, group.category + ' must have base and expansion queries');
}
assert(plan.queryGroups[4].expansion.includes('MTS HTS 장애'));
assert(plan.coverageGuardrails.some(rule => rule.includes('captive')));

assert.deepStrictEqual(OUTPUT_FILES, ['articles.json', 'classified.json', 'preview_email.html']);
assert.strictEqual(parseArgs(['--dry-run', '--message', 'hello']).dryRun, true);
assert.strictEqual(parseArgs(['--repo', 'Monkrank/Audit-News']).repository, 'Monkrank/Audit-News');

console.log('audit briefing tests passed');
