'use strict';

/**
 * Legacy RSS collector intentionally disabled.
 *
 * The audit briefing automation must use WebSearch plus CODEX_DAILY_BRIEFING.md
 * because RSS keyword collection produced noisy duplicates, missed audit-relevant
 * items, and could leave Google News/RSS links in outputs.
 */

console.error([
  '[collect] disabled',
  'Use `npm run plan` to calculate the KST report window and query matrix.',
  'Then collect articles with WebSearch, write articles.json/classified.json,',
  'and run `npm run build:email && npm run validate && npm test`.'
].join('\n'));
process.exit(1);
