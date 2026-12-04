import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../scripts/lib.mjs';
import { scopeCss } from '../scripts/sync-atlas.mjs';

const squash = (s) => s.replace(/\s+/g, ' ').trim();

test('scopeCss scopes rules to the Atlas and drops the course header', () => {
  const css = `/* note */
    :root { --bg: #fff; --ink: #000; }
    :root[data-theme="dark"] { --bg: #000; }
    html { scroll-padding-top: 60px; }
    body { margin: 0; overflow-x: hidden; background: var(--bg); }
    * { box-sizing: border-box; }
    .appbar { height: 56px; }
    .card, .tile:hover { color: var(--ink); }
    @media (max-width: 600px) { .card { padding: 0; } .brand { display: none; } }
    @keyframes spin { to { transform: rotate(1turn); } }`;
  const out = squash(scopeCss(css, ['--bg'], ['card']));
  assert.match(out, /:root \{ --at-bg: #fff; --ink: #000; \}/);
  assert.match(out, /:root\[data-theme="dark"\] \{ --at-bg: #000; \}/);
  assert.match(out, /\.atlas-app \{ margin: 0; overflow-x: clip; background: var\(--at-bg\); \}/);
  assert.match(out, /\.atlas-app, \.atlas-app \* \{ box-sizing/);
  assert.match(out, /\.atlas-app \.at-card, \.atlas-app \.tile:hover \{ color: var\(--ink\); \}/);
  assert.match(out, /@media \(max-width: 600px\) \{ \.atlas-app \.at-card \{ padding: 0; \} \}/);
  assert.match(out, /@keyframes spin/);
  assert.doesNotMatch(out, /appbar|brand|scroll-padding|note/);
});

test('the copied Atlas links course sections to the course site', () => {
  const js = readFileSync(join(ROOT, 'src', 'assets', 'atlas', 'atlas.js'), 'utf8');
  assert.doesNotMatch(js, /["']index\.html/);
  assert.match(js, /HUB_TITLE_SUFFIX/);
  const page = readFileSync(join(ROOT, 'src', 'atlas.html'), 'utf8');
  assert.match(page, /<!-- include:header -->/);
  assert.match(page, /CC BY 4\.0/);
});
