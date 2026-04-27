'use strict';

const fs = require('fs');
const https = require('https');
const path = require('path');
const { execFileSync } = require('child_process');
const {
  normalizeArticlesPayload,
  normalizeClassifiedPayload,
  validateArticlesPayload,
  validateClassifiedPayload,
  validateHtmlLinks
} = require('./lib/audit_briefing');

const DEFAULT_REPOSITORY = 'Monkrank/Audit-News';
const DEFAULT_BRANCH = 'main';
const OUTPUT_FILES = ['articles.json', 'classified.json', 'preview_email.html'];

function loadDotEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([^#=\s]+)\s*=\s*(.+?)\s*$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
  }
}

function readJson(fileName) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, fileName), 'utf8'));
}

function readText(fileName) {
  return fs.readFileSync(path.join(__dirname, fileName), 'utf8');
}

function parseArgs(argv) {
  const args = {
    repository: process.env.AUDIT_NEWS_REPOSITORY || DEFAULT_REPOSITORY,
    branch: process.env.AUDIT_NEWS_BRANCH || DEFAULT_BRANCH,
    message: '',
    dryRun: false
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--repo') args.repository = argv[++i];
    else if (arg === '--branch') args.branch = argv[++i];
    else if (arg === '--message') args.message = argv[++i];
    else if (arg === '--dry-run') args.dryRun = true;
    else if (arg === '--help') args.help = true;
    else throw new Error('unknown argument: ' + arg);
  }
  return args;
}

function printHelp() {
  console.log([
    'Usage:',
    '  node publish_outputs.js --dry-run',
    '  node publish_outputs.js --message "daily briefing YYYY-MM-DD"',
    '',
    'Environment:',
    '  GH_TOKEN, GITHUB_TOKEN, or gh auth token',
    '  AUDIT_NEWS_REPOSITORY=owner/repo',
    '  AUDIT_NEWS_BRANCH=main'
  ].join('\n'));
}

function validateLocalOutputs() {
  const articles = normalizeArticlesPayload(readJson('articles.json'));
  const classified = normalizeClassifiedPayload(readJson('classified.json'));
  const html = readText('preview_email.html');
  const errors = []
    .concat(validateArticlesPayload(articles))
    .concat(validateClassifiedPayload(classified, articles))
    .concat(validateHtmlLinks(html));

  if (errors.length) {
    throw new Error('output validation failed:\n- ' + errors.join('\n- '));
  }
  return articles;
}

function getToken() {
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || process.env.GITHUB_PAT;
  if (token) return token;
  try {
    return execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim();
  } catch (_) {
    throw new Error('GitHub token not found. Run `gh auth login` once, or set GH_TOKEN in the environment or untracked .env file.');
  }
}

function requestJson(method, apiPath, token, body) {
  const payload = body ? JSON.stringify(body) : null;
  const options = {
    hostname: 'api.github.com',
    path: apiPath,
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: 'Bearer ' + token,
      'User-Agent': 'audit-news-publisher',
      'X-GitHub-Api-Version': '2022-11-28'
    }
  };
  if (payload) {
    options.headers['Content-Type'] = 'application/json';
    options.headers['Content-Length'] = Buffer.byteLength(payload);
  }

  return new Promise((resolve, reject) => {
    const req = https.request(options, res => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        let parsed = null;
        if (data) {
          try {
            parsed = JSON.parse(data);
          } catch (_) {
            parsed = { message: data };
          }
        }
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(parsed);
          return;
        }
        const message = parsed && parsed.message ? parsed.message : data || ('HTTP ' + res.statusCode);
        reject(new Error(method + ' ' + apiPath + ' failed: ' + message));
      });
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function publish(options) {
  const articles = validateLocalOutputs();
  const message = options.message || ('daily briefing ' + articles.meta.reportDate);
  const [owner, repo] = options.repository.split('/');
  if (!owner || !repo) throw new Error('repository must be in owner/repo form');

  if (options.dryRun) {
    getToken();
    console.log('[publish] dry run');
    console.log('[publish] auth: ok');
    console.log('[publish] repository: ' + options.repository);
    console.log('[publish] branch: ' + options.branch);
    console.log('[publish] message: ' + message);
    console.log('[publish] reportDate: ' + articles.meta.reportDate);
    console.log('[publish] files: ' + OUTPUT_FILES.join(', '));
    return null;
  }

  const token = getToken();
  const repoPath = '/repos/' + owner + '/' + repo;
  const ref = await requestJson('GET', repoPath + '/git/ref/heads/' + encodeURIComponent(options.branch), token);
  const headSha = ref.object.sha;
  const headCommit = await requestJson('GET', repoPath + '/git/commits/' + headSha, token);

  const tree = [];
  for (const fileName of OUTPUT_FILES) {
    const content = readText(fileName);
    const blob = await requestJson('POST', repoPath + '/git/blobs', token, {
      content,
      encoding: 'utf-8'
    });
    tree.push({
      path: fileName,
      mode: '100644',
      type: 'blob',
      sha: blob.sha
    });
  }

  const newTree = await requestJson('POST', repoPath + '/git/trees', token, {
    base_tree: headCommit.tree.sha,
    tree
  });
  const newCommit = await requestJson('POST', repoPath + '/git/commits', token, {
    message,
    tree: newTree.sha,
    parents: [headSha]
  });
  await requestJson('PATCH', repoPath + '/git/refs/heads/' + encodeURIComponent(options.branch), token, {
    sha: newCommit.sha,
    force: false
  });

  console.log('[publish] pushed ' + newCommit.sha + ' to ' + options.repository + '#' + options.branch);
  return newCommit.sha;
}

async function main() {
  loadDotEnv();
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }
  await publish(args);
}

if (require.main === module) {
  main().catch(error => {
    console.error('[publish] ' + error.message);
    process.exit(1);
  });
}

module.exports = {
  OUTPUT_FILES,
  parseArgs,
  publish,
  validateLocalOutputs
};
