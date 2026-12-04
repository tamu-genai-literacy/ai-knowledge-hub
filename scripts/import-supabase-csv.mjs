#!/usr/bin/env node
// Imports resources from a CSV exported from the original Supabase-backed hub
// (see docs/importing.md for the query). Writes one JSON file per resource.
//
//   node scripts/import-supabase-csv.mjs path/to/export.csv [--replace]
//
// --replace deletes the existing data/resources/*.json first (a full re-sync).
import { readFileSync, writeFileSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  ROOT, RESOURCES_DIR, TYPES, DIFFICULTIES, parseCsv, slugify, formatResource, validateResource, normalizeUrl,
} from './lib.mjs';

const [csvPath, ...flags] = process.argv.slice(2);
if (!csvPath) {
  console.error('usage: node scripts/import-supabase-csv.mjs export.csv [--replace]');
  process.exit(2);
}

/** Postgres text[] arrives as {a,"b c"} or as a JSON array. */
function parseTags(v) {
  v = (v || '').trim();
  if (!v || v === '{}' || v === '[]') return [];
  if (v.startsWith('[')) { try { return JSON.parse(v).map(String); } catch { /* fall through */ } }
  const inner = v.replace(/^\{|\}$/g, '');
  const out = [];
  const re = /"((?:[^"\\]|\\.)*)"|([^,]+)/g;
  let m;
  while ((m = re.exec(inner))) out.push((m[1] ?? m[2]).replace(/\\"/g, '"').trim());
  return out.filter(Boolean);
}

function parseAiSummary(v) {
  if (!v) return {};
  try {
    const cleaned = v.trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
    const j = JSON.parse(cleaned);
    return typeof j === 'object' && j ? j : {};
  } catch { return {}; }
}

const isPlaceholderSummary = (s) => !s || /^topic:/i.test(s.trim());
const clip = (s, n) => (s && s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);

// Entries the original hub's admins never cleaned up. Left out on purpose.
function excludedReason(row) {
  const url = row.file_url || '';
  if (/^testing_single$/i.test(row.title.trim())) return 'test entry';
  if (/example\d*\.co/i.test(url)) return 'placeholder URL';
  if (/google\.[a-z.]+\/search/i.test(url)) return 'search-results URL';
  if (/sharepoint\.com|onedrive\.live\.com/i.test(url)) return 'personal SharePoint/OneDrive file';
  return null;
}

const rows = parseCsv(readFileSync(csvPath, 'utf8'));
const topicsPath = join(ROOT, 'data', 'topics.json');
const topics = existsSync(topicsPath) ? JSON.parse(readFileSync(topicsPath, 'utf8')) : [];

if (flags.includes('--replace')) {
  for (const f of readdirSync(RESOURCES_DIR)) if (f.endsWith('.json')) rmSync(join(RESOURCES_DIR, f));
}
const usedNames = new Set(readdirSync(RESOURCES_DIR));
const seenUrls = new Set();
const report = { imported: 0, excluded: [], duplicates: [], invalid: [] };

for (const row of rows) {
  const why = excludedReason(row);
  if (why) { report.excluded.push(`${row.title} (${why})`); continue; }

  const norm = normalizeUrl(row.file_url);
  if (seenUrls.has(norm)) { report.duplicates.push(row.title); continue; }
  seenUrls.add(norm);

  const ai = parseAiSummary(row.ai_summary_text);
  const aiFields = [];
  let summary = isPlaceholderSummary(row.summary) ? '' : row.summary.trim();
  if (!summary) {
    summary = (row.ai_summary_short || ai.short_preview || ai.what_it_is || '').trim();
    if (summary) aiFields.push('summary');
  }
  const prerequisites = (ai.prerequisites || '').trim();
  if (prerequisites) aiFields.push('prerequisites');
  const estimatedTime = (ai.estimated_time || '').trim();
  if (estimatedTime) aiFields.push('estimated_time');
  const difficulty = DIFFICULTIES.includes((row.difficulty || '').toLowerCase()) ? row.difficulty.toLowerCase() : null;
  if (difficulty) aiFields.push('difficulty');

  const models = [...new Set([
    aiFields.some((f) => f !== 'difficulty') ? row.ai_model : '',
    difficulty ? row.precheck_model : '',
  ].map((m) => (m || '').trim()).filter(Boolean))];

  let tags = parseTags(row.tags);
  if (!tags.length) tags = ['General'];
  for (const t of tags) if (!topics.includes(t)) topics.push(t);

  const resource = {
    title: row.title.trim(),
    url: row.file_url.trim().replace(/^http:\/\//i, 'https://').replace(/ /g, '%20'),
    type: TYPES.includes(row.content_type) ? row.content_type : 'Site',
    topics: tags,
    difficulty,
    summary: clip(summary, 600),
    prerequisites: clip(prerequisites, 300),
    estimated_time: clip(estimatedTime, 60),
    added: (row.publication_date || row.created_at || '').slice(0, 10),
    ai_generated: aiFields,
    ai_model: aiFields.length ? (models.join(', ') || 'unrecorded model') : undefined,
  };

  const errors = validateResource(resource, topics);
  if (errors.length) { report.invalid.push(`${resource.title}: ${errors.join('; ')}`); continue; }

  let name = slugify(resource.title) + '.json';
  for (let i = 2; usedNames.has(name); i++) name = `${slugify(resource.title)}-${i}.json`;
  usedNames.add(name);
  writeFileSync(join(RESOURCES_DIR, name), formatResource(resource));
  report.imported++;
}

writeFileSync(topicsPath, JSON.stringify(topics, null, 2) + '\n');
console.log(`Imported ${report.imported} of ${rows.length} rows.`);
for (const [k, list] of Object.entries(report)) {
  if (Array.isArray(list) && list.length) console.log(`\n${k} (${list.length}):\n  - ${list.join('\n  - ')}`);
}
if (report.invalid.length) process.exitCode = 1;
