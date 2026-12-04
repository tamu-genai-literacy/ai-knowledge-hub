#!/usr/bin/env node
// Builds the static site into _site/: copies src/, bundles data/ into one resources.json,
// and fills site.config.json values into the HTML. No dependencies.
//
//   node scripts/build.mjs
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, loadResources, loadTopics, readJson, validateResource } from './lib.mjs';

const OUT = join(ROOT, '_site');
const config = readJson(join(ROOT, 'site.config.json'));

// GitHub Actions sets GITHUB_REPOSITORY (owner/name), so a copy of this repo links to itself.
config.repository = process.env.GITHUB_REPOSITORY || config.repository;

const topics = loadTopics();
const resources = loadResources().map(({ file, data }) => {
  const errors = validateResource(data, topics);
  if (errors.length) throw new Error(`${file}: ${errors.join('; ')} (run npm run validate)`);
  return { id: file.replace(/\.json$/, ''), ...data };
});

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync(join(ROOT, 'src'), OUT, { recursive: true });

// <!-- include:name --> pulls in src/partials/name.html; {{key}} is filled from site.config.json.
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const partial = (name) => readFileSync(join(ROOT, 'src', 'partials', `${name}.html`), 'utf8').trimEnd();
for (const f of readdirSync(OUT).filter((n) => n.endsWith('.html'))) {
  const path = join(OUT, f);
  const html = readFileSync(path, 'utf8')
    .replace(/^[ \t]*<!-- include:([\w-]+) -->/gm, (m, name) => partial(name))
    .replace(/\{\{(\w+)\}\}/g, (m, k) => (k in config ? escapeHtml(config[k]) : m));
  if (/\{\{\w+\}\}|<!-- include:/.test(html)) throw new Error(`${f}: unfilled placeholder`);
  writeFileSync(path, html);
}
rmSync(join(OUT, 'partials'), { recursive: true, force: true });

writeFileSync(join(OUT, 'resources.json'), JSON.stringify({
  generated: new Date().toISOString(),
  site: config,
  topics,
  taxonomy: readJson(join(ROOT, 'data', 'taxonomy.json')),
  resources,
}));
writeFileSync(join(OUT, '.nojekyll'), '');
console.log(`Built _site/ with ${resources.length} resources.`);
