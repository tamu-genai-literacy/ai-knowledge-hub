#!/usr/bin/env node
// Checks every resource file: required fields, allowed values, and duplicate URLs.
//
//   node scripts/validate.mjs                       # schema + duplicates
//   node scripts/validate.mjs --links origin/main   # also check links in files changed since that ref
//   node scripts/validate.mjs --links all           # also check every link (slow)
import { execFileSync } from 'node:child_process';
import { basename } from 'node:path';
import { loadResources, loadTopics, validateResource, normalizeUrl, checkUrl } from './lib.mjs';

const args = process.argv.slice(2);
const linksArg = args.includes('--links') ? args[args.indexOf('--links') + 1] : null;
const inCi = !!process.env.GITHUB_ACTIONS;
let failures = 0;

function report(level, file, msg) {
  if (level === 'error') failures++;
  if (inCi) console.log(`::${level} file=data/resources/${file}::${msg}`);
  else console.log(`${level === 'error' ? '✗' : '!'} ${file}: ${msg}`);
}

const topics = loadTopics();
if (!Array.isArray(topics) || new Set(topics).size !== topics.length) {
  console.log('✗ data/topics.json must be a list of unique topic names');
  failures++;
}

const resources = loadResources();
const byUrl = new Map();
for (const { file, data } of resources) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*\.json$/.test(file)) report('error', file, 'file name must be lowercase words joined by hyphens, ending in .json');
  for (const e of validateResource(data, topics)) report('error', file, e);
  if (typeof data?.url === 'string') {
    const key = normalizeUrl(data.url);
    if (byUrl.has(key)) report('error', file, `same link as ${byUrl.get(key)}`);
    else byUrl.set(key, file);
  }
}

if (linksArg) {
  let targets = resources;
  if (linksArg !== 'all') {
    const changed = execFileSync('git', ['diff', '--name-only', '--diff-filter=AM', `${linksArg}...HEAD`, '--', 'data/resources'], { encoding: 'utf8' })
      .split('\n').filter(Boolean).map((p) => basename(p));
    targets = resources.filter((r) => changed.includes(r.file));
  }
  console.log(`Checking ${targets.length} link(s)…`);
  for (const { file, data } of targets) {
    if (typeof data?.url !== 'string') continue;
    const res = await checkUrl(data.url);
    if (!res.ok) report('error', file, `link did not load (${res.error || 'HTTP ' + res.status}): ${data.url}`);
    else if (res.warning) report('warning', file, `${res.warning}; please open ${data.url} to confirm it works`);
  }
}

console.log(failures ? `\n${failures} problem(s) found in ${resources.length} resources.` : `All ${resources.length} resources are valid.`);
process.exit(failures ? 1 : 0);
