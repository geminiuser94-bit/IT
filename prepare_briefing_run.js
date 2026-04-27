'use strict';

const fs = require('fs');
const path = require('path');

const policy = JSON.parse(fs.readFileSync(path.join(__dirname, 'briefing_policy.json'), 'utf8'));

function pad2(value) {
  return String(value).padStart(2, '0');
}

function ymdKst(date) {
  const kst = new Date(date.getTime() + 9 * 3600000);
  return kst.getUTCFullYear() + '-' + pad2(kst.getUTCMonth() + 1) + '-' + pad2(kst.getUTCDate());
}

function kstMidnightUtc(ymd) {
  const date = new Date(ymd + 'T00:00:00+09:00');
  if (Number.isNaN(date.getTime())) throw new Error('invalid KST date: ' + ymd);
  return date;
}

function addDaysYmd(ymd, days) {
  const base = kstMidnightUtc(ymd);
  return ymdKst(new Date(base.getTime() + days * 86400000));
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--report-date') args.reportDate = argv[++i];
    else if (arg === '--start-date') args.startDate = argv[++i];
    else if (arg === '--end-date') args.endDate = argv[++i];
    else if (arg === '--help') args.help = true;
    else throw new Error('unknown argument: ' + arg);
  }
  return args;
}

function buildWindow(options = {}) {
  const hasRange = options.startDate || options.endDate;
  if (hasRange) {
    if (!options.startDate || !options.endDate) throw new Error('--start-date and --end-date must be used together');
    const start = kstMidnightUtc(options.startDate);
    const end = kstMidnightUtc(options.endDate);
    if (!(start < end)) throw new Error('--start-date must be before --end-date');
    return {
      reportDate: options.startDate + '~' + addDaysYmd(options.endDate, -1) + ' TEST',
      windowStart: start.toISOString(),
      windowEnd: end.toISOString(),
      dateRange: options.startDate + ' 00:00 ~ ' + options.endDate + ' 00:00 KST'
    };
  }

  if (options.reportDate) {
    const start = kstMidnightUtc(options.reportDate);
    const endDate = addDaysYmd(options.reportDate, 1);
    const end = kstMidnightUtc(endDate);
    return {
      reportDate: options.reportDate,
      windowStart: start.toISOString(),
      windowEnd: end.toISOString(),
      dateRange: options.reportDate + ' 00:00 ~ ' + endDate + ' 00:00 KST'
    };
  }

  const now = options.now || new Date();
  const today = ymdKst(now);
  const reportDate = addDaysYmd(today, -1);
  const start = kstMidnightUtc(reportDate);
  const end = kstMidnightUtc(today);
  return {
    reportDate,
    windowStart: start.toISOString(),
    windowEnd: end.toISOString(),
    dateRange: reportDate + ' 00:00 ~ ' + today + ' 00:00 KST'
  };
}

function buildRunPlan(options = {}) {
  const window = buildWindow(options);
  const fallbackReportDate = window.reportDate.replace(/ TEST$/, '').split('~')[0];
  const dateSpecificFallback = policy.dateSpecificFallbackTemplates.map(template => (
    template.replaceAll('{reportDate}', fallbackReportDate)
  ));
  return {
    meta: {
      ...window,
      timezone: policy.timezone,
      policyVersion: policy.version,
      generatedAt: new Date().toISOString()
    },
    hardRules: [
      'Do not run collect.js, resolve_urls.py, or send_email.js locally.',
      'Use WebSearch for article discovery and reverse-search verification.',
      'Exclude articles outside the KST report window even if they look important.',
      'Exclude articles without a verifiable published time.',
      'Use only real publisher article URLs; exclude Google News/RSS/redirect-only URLs.',
      'AI judgment is used only for noise removal, same-event deduplication, category assignment, and audit summaries.'
    ],
    discoverySweep: policy.discoverySweep,
    queryGroups: policy.queryGroups,
    dateSpecificFallback,
    coverageGuardrails: policy.coverageGuardrails,
    finalChecks: ['npm run build:email', 'npm run validate', 'npm test', 'npm run publish -- --dry-run']
  };
}

function printHelp() {
  console.log([
    'Usage:',
    '  node prepare_briefing_run.js',
    '  node prepare_briefing_run.js --report-date YYYY-MM-DD',
    '  node prepare_briefing_run.js --start-date YYYY-MM-DD --end-date YYYY-MM-DD'
  ].join('\n'));
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }
  console.log(JSON.stringify(buildRunPlan(args), null, 2));
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error('[prepare_briefing_run] ' + error.message);
    process.exit(1);
  }
}

module.exports = {
  buildRunPlan,
  buildWindow,
  policy
};
