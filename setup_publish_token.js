'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const envPath = path.join(__dirname, '.env');

function readEnvLines() {
  if (!fs.existsSync(envPath)) return [];
  return fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
}

function getGhToken() {
  try {
    return execFileSync('gh', ['auth', 'token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch (_) {
    throw new Error('GitHub CLI token not available. Run `gh auth login` first, or set GH_TOKEN manually in .env.');
  }
}

function hasToken(lines) {
  return lines.some(line => /^\s*(GH_TOKEN|GITHUB_TOKEN|GITHUB_PAT)=/.test(line));
}

function main() {
  const lines = readEnvLines();
  if (hasToken(lines)) {
    console.log('[setup_publish_token] GH_TOKEN already exists in .env');
    return;
  }

  const token = getGhToken();
  const nextLines = lines.slice();
  if (nextLines.length && nextLines[nextLines.length - 1].trim()) nextLines.push('');
  nextLines.push('# GitHub API publisher token for npm run publish');
  nextLines.push('GH_TOKEN=' + token);
  fs.writeFileSync(envPath, nextLines.join('\n') + '\n', 'utf8');
  console.log('[setup_publish_token] GH_TOKEN added to untracked .env');
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error('[setup_publish_token] ' + error.message);
    process.exit(1);
  }
}
