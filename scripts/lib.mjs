// Shared helpers for the build, validation and automation scripts. Node 20+, no dependencies.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const RESOURCES_DIR = join(ROOT, 'data', 'resources');

export const TYPES = [
  'Paper', 'Video', 'Course', 'Book', 'Notes', 'Article', 'Code',
  'Repository', 'Platform', 'Tool', 'Site', 'Expert',
];
export const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'];
export const AI_FIELDS = ['summary', 'prerequisites', 'estimated_time', 'difficulty'];
const KEYS = ['title', 'url', 'type', 'topics', 'difficulty', 'summary', 'prerequisites',
  'estimated_time', 'added', 'ai_generated', 'ai_model'];
const LIMITS = { title: 200, summary: 600, prerequisites: 300, estimated_time: 60 };

export function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function loadTopics() {
  return readJson(join(ROOT, 'data', 'topics.json'));
}

/** Every resource file as { file, data }, sorted by file name. */
export function loadResources(dir = RESOURCES_DIR) {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((file) => ({ file, data: readJson(join(dir, file)) }));
}

/**
 * Normalises a URL so that trivially different links to the same page compare equal.
 * Extends the original hub's cleanUrl(): lowercase host, no "www.", no trailing slash,
 * no fragment, no tracking parameters, and youtu.be links rewritten to youtube.com/watch.
 */
export function normalizeUrl(raw) {
  let u;
  try { u = new URL(String(raw).trim()); } catch { return String(raw).trim().toLowerCase(); }
  let host = u.hostname.toLowerCase().replace(/^www\./, '');
  let path = u.pathname;
  const params = new URLSearchParams(u.search);
  if (host === 'youtu.be') {
    params.set('v', path.slice(1));
    host = 'youtube.com';
    path = '/watch';
  }
  for (const k of [...params.keys()]) {
    if (/^utm_/i.test(k) || ['si', 'feature', 'fbclid', 'gclid', 'ref'].includes(k)) params.delete(k);
  }
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
  if (path === '/') path = '';
  params.sort();
  const q = params.toString();
  return `${u.protocol}//${host}${path}${q ? '?' + q : ''}`;
}

export function urlHash(raw) {
  return createHash('sha256').update(normalizeUrl(raw)).digest('hex');
}

/** File name for a resource: lowercase words joined by hyphens, max 80 characters. */
export function slugify(title) {
  return String(title)
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 80).replace(/-+$/, '') || 'resource';
}

/** Returns a list of problems with one resource; an empty list means it is valid. */
export function validateResource(r, topics) {
  const errors = [];
  if (!r || typeof r !== 'object' || Array.isArray(r)) return ['file must contain a JSON object'];
  for (const k of Object.keys(r)) if (!KEYS.includes(k)) errors.push(`unknown field "${k}"`);

  if (typeof r.title !== 'string' || !r.title.trim()) errors.push('"title" is required');
  if (typeof r.url !== 'string' || !/^https:\/\/[^\s]+$/i.test(r.url)) errors.push('"url" must be an https:// link');
  else {
    try {
      const host = new URL(r.url).hostname;
      if (/(^|\.)google\.[a-z.]+$/.test(host) && /\/search/.test(new URL(r.url).pathname)) errors.push('"url" must not be a search-results page');
      if (/sharepoint\.com$|onedrive\.live\.com$/.test(host)) errors.push('"url" must not be a personal SharePoint or OneDrive file');
      if (/(^|\.)example(\d*)\.(com|co|org|net)$/.test(host) || host === 'localhost') errors.push('"url" must not be a placeholder or local address');
    } catch { errors.push('"url" is not a valid URL'); }
  }
  if (!TYPES.includes(r.type)) errors.push(`"type" must be one of: ${TYPES.join(', ')}`);
  if (!Array.isArray(r.topics) || !r.topics.length) errors.push('"topics" must list at least one topic');
  else for (const t of r.topics) if (!topics.includes(t)) errors.push(`unknown topic "${t}" (add it to data/topics.json first)`);
  if (r.difficulty !== undefined && r.difficulty !== null && !DIFFICULTIES.includes(r.difficulty)) {
    errors.push(`"difficulty" must be one of: ${DIFFICULTIES.join(', ')}`);
  }
  for (const k of ['summary', 'prerequisites', 'estimated_time']) {
    if (r[k] !== undefined && typeof r[k] !== 'string') errors.push(`"${k}" must be text`);
  }
  for (const [k, max] of Object.entries(LIMITS)) {
    if (typeof r[k] === 'string' && r[k].length > max) errors.push(`"${k}" is longer than ${max} characters`);
  }
  if (typeof r.added !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.added)) errors.push('"added" must be a date like 2026-01-31');
  if (r.ai_generated !== undefined) {
    if (!Array.isArray(r.ai_generated) || r.ai_generated.some((f) => !AI_FIELDS.includes(f))) {
      errors.push(`"ai_generated" may only list: ${AI_FIELDS.join(', ')}`);
    } else if (r.ai_generated.length && typeof r.ai_model !== 'string') {
      errors.push('"ai_model" is required when "ai_generated" is set');
    }
  }
  if (r.title && /^test(ing)?[_\s-]/i.test(r.title)) errors.push('"title" looks like a test entry');
  return errors;
}

/** Writes keys in a stable order so diffs stay small. Empty optional fields are dropped. */
export function formatResource(r) {
  const out = {};
  for (const k of KEYS) {
    const v = r[k];
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) continue;
    out[k] = v;
  }
  return JSON.stringify(out, null, 2) + '\n';
}

/** Fetches a URL to check that it is reachable. Returns { ok, status, warning }. */
export async function checkUrl(url, timeoutMs = 15000) {
  const headers = { 'user-agent': 'Mozilla/5.0 (compatible; ai-knowledge-hub-link-check)' };
  for (const method of ['HEAD', 'GET']) {
    try {
      const res = await fetch(url, { method, headers, redirect: 'follow', signal: AbortSignal.timeout(timeoutMs) });
      if (res.ok) return { ok: true, status: res.status };
      // Many publishers block automated requests; treat these as a warning, not a failure.
      if ([401, 403, 429, 999].includes(res.status)) return { ok: true, status: res.status, warning: `server answered ${res.status} to an automated check` };
      if (method === 'GET') return { ok: false, status: res.status };
    } catch (e) {
      if (method === 'GET') return { ok: false, status: 0, error: e.name === 'TimeoutError' ? 'timed out' : e.message };
    }
  }
  return { ok: false, status: 0 };
}

/** Minimal RFC 4180 CSV parser (quoted fields, doubled quotes, embedded newlines). */
export function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((v) => v !== ''));
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), r[i] ?? ''])));
}
