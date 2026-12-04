#!/usr/bin/env node
// Turns a "Suggest a resource" issue into data/resources/<slug>.json.
// Reads the issue from the environment (never from the command line, so issue text is
// never interpreted by a shell): ISSUE_BODY, ISSUE_NUMBER.
// On success prints the file path; on failure writes the problems to stderr and exits 1.
import { existsSync, writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  RESOURCES_DIR, DIFFICULTIES, loadResources, loadTopics, slugify, formatResource,
  validateResource, normalizeUrl, checkUrl,
} from './lib.mjs';

/** Parses the markdown GitHub renders for an issue form into { label: value }. */
export function parseIssueForm(body) {
  const out = {};
  const parts = String(body || '').replace(/\r\n/g, '\n').split(/^###\s+/m).slice(1);
  for (const part of parts) {
    const nl = part.indexOf('\n');
    const label = part.slice(0, nl === -1 ? undefined : nl).trim();
    let value = nl === -1 ? '' : part.slice(nl + 1).trim();
    if (value === '_No response_' || value === 'None') value = '';
    out[label] = value;
  }
  return out;
}

export function resourceFromForm(form, today = new Date().toISOString().slice(0, 10)) {
  const difficulty = (form['Difficulty'] || '').toLowerCase();
  return {
    title: (form['Title'] || '').trim(),
    url: (form['Link'] || '').trim(),
    type: (form['Type'] || '').trim(),
    topics: (form['Topics'] || '').split(',').map((t) => t.trim()).filter(Boolean),
    difficulty: DIFFICULTIES.includes(difficulty) ? difficulty : null,
    summary: (form['Short description'] || '').replace(/\s+/g, ' ').trim(),
    prerequisites: (form['Prerequisites'] || '').trim(),
    estimated_time: (form['Estimated time'] || '').trim(),
    added: today,
  };
}

async function main() {
  const resource = resourceFromForm(parseIssueForm(process.env.ISSUE_BODY));
  const errors = validateResource(resource, loadTopics());

  const dupe = loadResources().find((r) => normalizeUrl(r.data.url) === normalizeUrl(resource.url));
  if (dupe) errors.push(`this link is already in the hub as "${dupe.data.title}"`);

  if (!errors.length) {
    const res = await checkUrl(resource.url);
    if (!res.ok) errors.push(`the link did not load (${res.error || 'HTTP ' + res.status})`);
  }

  if (errors.length) {
    console.error(errors.map((e) => `- ${e}`).join('\n'));
    process.exit(1);
  }

  let name = `${slugify(resource.title)}.json`;
  for (let i = 2; existsSync(join(RESOURCES_DIR, name)); i++) name = `${slugify(resource.title)}-${i}.json`;
  writeFileSync(join(RESOURCES_DIR, name), formatResource(resource));
  const path = `data/resources/${name}`;
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `file=${path}\ntitle=${resource.title.replace(/[\r\n]/g, ' ')}\n`);
  console.log(path);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
