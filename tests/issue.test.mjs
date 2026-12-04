import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseIssueForm, resourceFromForm } from '../scripts/issue-to-resource.mjs';
import { loadTopics, TYPES, ROOT } from '../scripts/lib.mjs';

const body = `### Title

Attention Is All You Need

### Link

https://arxiv.org/abs/1706.03762

### Type

Paper

### Topics

Transformers, General

### Difficulty

Advanced

### Short description

The paper that introduced
the Transformer.

### Prerequisites

_No response_

### Estimated time

1 hour

### Checks

- [X] The link works
`;

test('parses a GitHub issue form into a resource', () => {
  const r = resourceFromForm(parseIssueForm(body), '2026-12-04');
  assert.deepEqual(r, {
    title: 'Attention Is All You Need', url: 'https://arxiv.org/abs/1706.03762', type: 'Paper',
    topics: ['Transformers', 'General'], difficulty: 'advanced',
    summary: 'The paper that introduced the Transformer.', prerequisites: '', estimated_time: '1 hour', added: '2026-12-04',
  });
});

test('"Not sure" difficulty becomes empty', () => {
  const r = resourceFromForm(parseIssueForm(body.replace('Advanced', 'Not sure')));
  assert.equal(r.difficulty, null);
});

test('the issue form offers exactly the allowed topics and types', () => {
  const form = readFileSync(`${ROOT}/.github/ISSUE_TEMPLATE/suggest-resource.yml`, 'utf8');
  const block = (id) => form.split(`id: ${id}`)[1].split('validations')[0];
  const options = (id) => [...block(id).matchAll(/^\s+- "?([^"\n]+)"?$/gm)].map((m) => m[1]);
  assert.deepEqual(options('topics'), loadTopics());
  assert.deepEqual(options('type'), TYPES);
});
