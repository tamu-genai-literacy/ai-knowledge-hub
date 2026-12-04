#!/usr/bin/env node
// Keeps GitHub's repository traffic numbers, which GitHub itself stores for only 14 days.
// These are GitHub's own counts of visits to the repository on github.com. The site is not tracked:
// it still has no accounts, cookies or analytics scripts.
//
//   TRAFFIC_TOKEN=... node scripts/traffic.mjs traffic.json
//
// TRAFFIC_TOKEN needs read access to the repository's traffic (a fine-grained token with
// "Administration: read" on this repository). Without it the script does nothing.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const TOKEN = process.env.TRAFFIC_TOKEN;
const REPO = process.env.GITHUB_REPOSITORY || 'tamu-genai-literacy/ai-knowledge-hub';
const FILE = process.argv[2] || 'traffic.json';

async function get(path) {
  const res = await fetch(`https://api.github.com/repos/${REPO}/traffic/${path}`, {
    headers: {
      authorization: `Bearer ${TOKEN}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'ai-knowledge-hub-traffic-archive',
    },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`traffic/${path}: HTTP ${res.status}`);
  return res.json();
}

const sortKeys = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));

/** Merges one day's API answers into the archive. Daily counts are replaced, so a partial day is completed later. */
export function merge(archive, { views, clones, referrers, paths }, today) {
  const out = {
    about: 'GitHub traffic for the repository on github.com, kept beyond GitHub\'s 14 days. ' +
      'Views and clones are per day (UTC); referrers and paths are GitHub\'s 14-day lists as seen on each date.',
    repository: REPO,
    views: { ...(archive.views || {}) },
    clones: { ...(archive.clones || {}) },
    referrers: { ...(archive.referrers || {}) },
    paths: { ...(archive.paths || {}) },
  };
  for (const v of views.views || []) out.views[v.timestamp.slice(0, 10)] = { count: v.count, uniques: v.uniques };
  for (const c of clones.clones || []) out.clones[c.timestamp.slice(0, 10)] = { count: c.count, uniques: c.uniques };
  out.referrers[today] = referrers.map(({ referrer, count, uniques }) => ({ referrer, count, uniques }));
  out.paths[today] = paths.map(({ path, title, count, uniques }) => ({ path, title, count, uniques }));
  for (const k of ['views', 'clones', 'referrers', 'paths']) out[k] = sortKeys(out[k]);
  return out;
}

export function totals(archive) {
  const sum = (o, k) => Object.values(o).reduce((s, d) => s + d[k], 0);
  const days = Object.keys(archive.views);
  return { days: days.length, first: days[0], last: days[days.length - 1], views: sum(archive.views, 'count'), clones: sum(archive.clones, 'count') };
}

async function main() {
  if (!TOKEN) {
    console.log('TRAFFIC_TOKEN is not set; nothing to do.');
    return;
  }
  const [views, clones, referrers, paths] = await Promise.all([
    get('views?per=day'), get('clones?per=day'), get('popular/referrers'), get('popular/paths'),
  ]);
  const archive = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
  const next = merge(archive, { views, clones, referrers, paths }, new Date().toISOString().slice(0, 10));
  writeFileSync(FILE, JSON.stringify(next, null, 2) + '\n');
  const t = totals(next);
  console.log(`Saved ${FILE}: ${t.days} day(s) from ${t.first} to ${t.last}, ${t.views} views, ${t.clones} clones in total.`);
}

if (import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  main().catch((err) => { console.error(err.message); process.exit(1); });
}
