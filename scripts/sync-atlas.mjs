#!/usr/bin/env node
// Copies the AI Atlas from the ENTC 689 course site into the hub, so it can be shown as the hub's
// "AI Atlas" tab with the hub's own header, fonts and light/dark theme. Run it again to pick up changes:
//
//   node scripts/sync-atlas.mjs                       # from the published course site
//   ATLAS_SOURCE=https://example.org/site/ node scripts/sync-atlas.mjs
//
// It writes src/atlas.html and src/assets/atlas/ (both generated: edit this script, not them).
// The Atlas is by Sabit Ekin: text under CC BY 4.0, code under MIT.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib.mjs';

const SOURCE = (process.env.ATLAS_SOURCE || 'https://sabit-ekin.github.io/entc689-ai/').replace(/\/?$/, '/');
const OUT = join(ROOT, 'src', 'assets', 'atlas');
const SCOPE = '.atlas-app';
const SCRIPTS = ['course-plan.js', 'icons-data.js', 'atlas-data.js', 'atlas.js'];

async function fetchText(path) {
  const res = await fetch(SOURCE + path, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${SOURCE}${path}: HTTP ${res.status}`);
  return res.text();
}

function cut(text, start, end, what) {
  const i = text.indexOf(start);
  const j = end === null ? text.length : text.indexOf(end, i + start.length);
  if (i < 0 || j < 0) throw new Error(`atlas.html changed: could not find ${what}. Update scripts/sync-atlas.mjs.`);
  return [i, j];
}

/** Splits a selector list on commas that are not inside brackets. */
function splitSelectors(sel) {
  const out = []; let depth = 0, cur = '';
  for (const ch of sel) {
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth--;
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

// Parts of the course page the hub does not use: its own header bar, menu and theme button.
const DROP = /\.appbar|\.ab-btn|\.nav-btn|#themeBtn|\.tamu\b|\.brand\b|\.bars\b|#courseNav/;

function scopeSelector(s) {
  if (DROP.test(s)) return null;
  const root = s.match(/^(:root(?:\[[^\]]*\]|:not\([^)]*\))*)\s*(.*)$/);
  if (root) return root[2] ? `${root[1]} ${SCOPE} ${root[2]}` : root[1];
  if (/^html\b/.test(s)) { const rest = s.replace(/^html\s*/, ''); return rest ? `${SCOPE} ${rest}` : null; }
  if (/^body\b/.test(s)) { const rest = s.replace(/^body\s*/, ''); return rest ? `${SCOPE} ${rest}` : SCOPE; }
  if (s === '*') return `${SCOPE}, ${SCOPE} *`;
  return `${SCOPE} ${s}`;
}

/** Custom properties the hub also defines; the Atlas's copies are renamed to --at-<name> in its CSS and scripts. */
function clashingVars() {
  // Rules for the Atlas tab itself (.atlas-app, .atlas-bar) are left out: they set the Atlas's own names.
  const hub = readFileSync(join(ROOT, 'src', 'assets', 'styles.css'), 'utf8').replace(/\.atlas-(?:app|bar)\b[^{]*\{[^}]*\}/g, '');
  return [...new Set([...hub.matchAll(/(--[a-zA-Z0-9-]+)\s*:/g)].map((m) => m[1]))];
}
/** Class names both the hub and the Atlas style (card, btn, tag, ...); the Atlas's are renamed to at-<name>. */
function clashingClasses(atlasCss) {
  const classes = (text) => new Set([...text.replace(/\{[^{}]*\}/g, '{}').matchAll(/\.([a-zA-Z_][\w-]*)/g)].map((m) => m[1]));
  const hub = classes(readFileSync(join(ROOT, 'src', 'assets', 'styles.css'), 'utf8').replace(/\.atlas-(?:app|bar)\b[^{]*\{[^}]*\}/g, ''));
  return [...classes(atlasCss.replace(/\/\*[\s\S]*?\*\//g, ''))].filter((c) => hub.has(c) && !c.startsWith('atlas-'));
}
const escapeRe = (s) => s.replace(/[\\^$.*+?()[\]{}|\/-]/g, '\\$&');
const word = (classes) => classes.map(escapeRe).join('|');
/** Renames whole class names inside class="..." values (static text and quoted strings in ${...}). */
function renameClassAttrs(text, classes) {
  if (!classes.length) return text;
  const re = new RegExp(`(^|[\\s'"])(${word(classes)})(?=[\\s'"]|$)`, 'g');
  return text.replace(/class="([^"]*)"/g, (m, v) => `class="${v.replace(re, '$1at-$2')}"`);
}
/** Renames class names in class="..." values and in classList calls of the Atlas's scripts. */
function renameClassesJs(js, classes) {
  if (!classes.length) return js;
  const re = new RegExp(`(['"])(${word(classes)})\\1`, 'g');
  return renameClassAttrs(js, classes).replace(/classList\.(?:add|remove|toggle|contains)\([^)]*\)/g, (m) => m.replace(re, '$1at-$2$1'));
}
function renameVars(text, names) {
  if (!names.length) return text;
  const alt = names.map((n) => escapeRe(n.slice(2))).join('|');
  return text.replace(new RegExp(`--(${alt})(?![a-zA-Z0-9-])`, 'g'), '--at-$1');
}

/** Scopes every rule to .atlas-app, so the Atlas's styles reach only the Atlas. */
export function scopeCss(css, names = [], classes = []) {
  css = renameVars(css.replace(/\/\*[\s\S]*?\*\//g, ''), names);
  if (classes.length) css = css.replace(new RegExp(`\\.(${word(classes)})(?![\\w-])`, 'g'), '.at-$1');
  function block(str) {
    let out = '', i = 0;
    while (i < str.length) {
      while (i < str.length && /\s/.test(str[i])) i++;
      if (i >= str.length) break;
      const open = str.indexOf('{', i), semi = str.indexOf(';', i);
      if (str[i] === '@' && semi >= 0 && (open < 0 || semi < open)) { out += str.slice(i, semi + 1) + '\n'; i = semi + 1; continue; }
      if (open < 0) break;
      let depth = 1, j = open + 1;
      while (j < str.length && depth) { if (str[j] === '{') depth++; else if (str[j] === '}') depth--; j++; }
      const prelude = str.slice(i, open).trim(), body = str.slice(open + 1, j - 1);
      if (/^@(media|supports|container)\b/.test(prelude)) {
        const inner = block(body);
        if (inner.trim()) out += `${prelude} {\n${inner}}\n`;
      } else if (prelude.startsWith('@')) {
        out += `${prelude} {${body}}\n`;
      } else {
        const sels = splitSelectors(prelude).map(scopeSelector).filter(Boolean);
        // overflow-x: hidden on the page body would make .atlas-app a scroll box and break the sticky bars.
        const b = sels.length === 1 && sels[0] === SCOPE ? body.replace(/overflow-x:\s*hidden/, 'overflow-x: clip') : body;
        if (sels.length) out += `${sels.join(', ')} {${b}}\n`;
      }
      i = j;
    }
    return out;
  }
  return block(css);
}

async function main() {
  const html = await fetchText('atlas.html');
  const [s0, s1] = cut(html, '<style>', '</style>', 'the <style> block');
  const css = html.slice(s0 + 7, s1);
  const [b0, b1] = cut(html, '<div class="subbar', '<div class="wrap gut">', 'the Atlas view bar');
  const subbar = html.slice(b0, b1).trim().replace(/<\/div>\s*$/, ''); // drop the closing tag of .bars
  const [w0, w1] = cut(html, '<div class="wrap gut">', '<script src="js/', 'the Atlas body');
  let body = html.slice(w0, w1).trim();
  body = body.replace(/<footer class="foot">[\s\S]*?<\/footer>/, `<footer class="foot">
    The AI Atlas is by Sabit Ekin, from the course <a href="${SOURCE}">ENTC 689: From Machine Learning to Modern AI</a>
    at Texas A&amp;M (<a href="${SOURCE}atlas.html">original</a>). Text under CC BY 4.0, code under MIT; shown here with the hub's
    header and fonts. Links to course sections open the course site. Your "known" marks stay in this browser only.
  </footer>`);
  const absolute = (s) => s.replace(/(["'])index\.html/g, `$1${SOURCE}index.html`);

  const names = clashingVars();
  const classes = clashingClasses(css);
  const markup = (s) => renameClassAttrs(absolute(s), classes);
  // Only var(--name) uses in the scripts are renamed: a bare "--name" there could be a decrement.
  const renameJs = (js) => js.replace(/var\(--([a-zA-Z0-9-]+)/g, (m, n) => (names.includes('--' + n) ? `var(--at-${n}` : m));
  mkdirSync(OUT, { recursive: true });
  for (const f of SCRIPTS) {
    let js = renameClassesJs(renameJs(await fetchText('js/' + f)), classes);
    if (f === 'atlas.js') {
      if (!js.includes("'index.html#lecture-'")) throw new Error('atlas.js changed: course links not found. Update scripts/sync-atlas.mjs.');
      js = absolute(js);
      // The address fragment (#/c/<id>, ...) is cut to the characters ids use before the Atlas reads it. The Atlas
      // already looks every part up in its own lists; this makes sure no markup from the address reaches the page.
      const ROUTE = "location.hash.replace(/^#\\/?/, '').split('/')";
      if (!js.includes(ROUTE)) throw new Error('atlas.js changed: route() not found. Update scripts/sync-atlas.mjs.');
      js = js.replace(ROUTE, ROUTE + ".map(s => s.replace(/[^\\w-]/g, ''))");
      // The timeline slider's value goes into the address as a number.
      const SLIDER = "location.replace('#/time/' + e.target.value)";
      if (!js.includes(SLIDER)) throw new Error('atlas.js changed: timeline slider not found. Update scripts/sync-atlas.mjs.');
      js = js.replace(SLIDER, "location.replace('#/time/' + (parseInt(e.target.value, 10) || 0))");
      // Page titles get the hub's name, as on the hub's other pages ("Timeline · AI Atlas · AI Knowledge Hub").
      js = js.replace(/document\.title = ([^;\n]+);/g, "document.title = $1 + (window.HUB_TITLE_SUFFIX || '');");
    }
    writeFileSync(join(OUT, f), js);
  }
  writeFileSync(join(OUT, 'atlas.css'), `/* GENERATED by scripts/sync-atlas.mjs from ${SOURCE}atlas.html. Do not edit. */\n` + scopeCss(css, names, classes));
  writeFileSync(join(OUT, 'SOURCE.md'), `# AI Atlas (copied)

These files are generated by \`scripts/sync-atlas.mjs\` from ${SOURCE}atlas.html. Do not edit them; run the script
again to update them.

The AI Atlas is by Sabit Ekin, from the course ENTC 689: From Machine Learning to Modern AI, Texas A&M University.
Its text is under CC BY 4.0 and its code under the MIT License. The copy here is restyled to match the hub: the course's
header bar is removed, styles are scoped to the page, and links to course sections point to the course site.
`);

  writeFileSync(join(ROOT, 'src', 'atlas.html'), `<!DOCTYPE html>
<!-- GENERATED by scripts/sync-atlas.mjs from ${SOURCE}atlas.html. Edit the script, not this file. -->
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>AI Atlas · {{title}}</title>
  <meta name="description" content="An interactive study map of artificial intelligence and machine learning: about 300 concepts in 18 areas, how they connect, learning paths and a timeline.">
  <meta property="og:title" content="AI Atlas · {{title}}">
  <meta name="color-scheme" content="light dark">
  <link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="assets/styles.css">
  <link rel="stylesheet" href="assets/atlas/atlas.css">
  <script src="assets/theme.js"></script>
  <script>window.HUB_TITLE_SUFFIX = ' · {{title}}';</script>
  <script>window.MathJax = { tex: { inlineMath: [['\\\\(', '\\\\)']] }, svg: { fontCache: 'global' }, options: { enableMenu: false }, startup: { typeset: false } };</script>
</head>
<body data-page="atlas">
  <a class="skip" href="#main">Skip to the atlas</a>
  <!-- include:header -->

  <div class="atlas-app">
    <button id="themeBtn" type="button" hidden></button>
    <div class="atlas-bar">
    ${markup(subbar)}
    </div>
    ${markup(body)}
  </div>

  <!-- include:footer -->
  <script src="assets/common.js"></script>
  <script>Hub.load().catch(function () {});</script>
${SCRIPTS.map((f) => `  <script src="assets/atlas/${f}"></script>`).join('\n')}
</body>
</html>
`);
  console.log(`Copied the AI Atlas from ${SOURCE} into src/atlas.html and src/assets/atlas/ (renamed what it shares with the hub: ${names.filter((n) => css.includes(n + ':')).join(', ')}; classes ${classes.join(', ')}).`);
}

if (import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  main().catch((err) => { console.error(err.message); process.exit(1); });
}
