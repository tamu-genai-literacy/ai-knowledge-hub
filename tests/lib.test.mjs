import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeUrl, urlHash, slugify, validateResource, formatResource, parseCsv } from '../scripts/lib.mjs';

const topics = ['General', 'Transformers'];
const good = {
  title: 'Attention Is All You Need', url: 'https://arxiv.org/abs/1706.03762', type: 'Paper',
  topics: ['Transformers'], added: '2026-01-31',
};

test('normalizeUrl treats trivially different links as the same', () => {
  assert.equal(normalizeUrl('https://WWW.Example.org/a/'), normalizeUrl('https://example.org/a'));
  assert.equal(normalizeUrl('https://youtu.be/abc?si=xyz'), 'https://youtube.com/watch?v=abc');
  assert.equal(normalizeUrl('https://site.org/p?utm_source=x&b=2&a=1#top'), 'https://site.org/p?a=1&b=2');
  assert.notEqual(normalizeUrl('https://site.org/p?id=1'), normalizeUrl('https://site.org/p?id=2'));
  assert.equal(urlHash('https://example.org/a/'), urlHash('https://example.org/a'));
});

test('slugify makes stable file names', () => {
  assert.equal(slugify('Attention Is All You Need'), 'attention-is-all-you-need');
  assert.equal(slugify('Hugging Face & Gradio: Intro!'), 'hugging-face-and-gradio-intro');
  assert.equal(slugify('***'), 'resource');
});

test('a complete resource is valid', () => {
  assert.deepEqual(validateResource(good, topics), []);
  assert.deepEqual(validateResource({ ...good, difficulty: 'beginner', ai_generated: ['summary'], ai_model: 'm', summary: 'x' }, topics), []);
});

test('missing or wrong fields are reported', () => {
  assert.ok(validateResource({ ...good, title: '' }, topics).length);
  assert.ok(validateResource({ ...good, url: 'http://insecure.org' }, topics).length);
  assert.ok(validateResource({ ...good, type: 'Podcast' }, topics).length);
  assert.ok(validateResource({ ...good, topics: ['Nope'] }, topics).length);
  assert.ok(validateResource({ ...good, added: 'yesterday' }, topics).length);
  assert.ok(validateResource({ ...good, extra: 1 }, topics).length);
  assert.ok(validateResource({ ...good, ai_generated: ['summary'] }, topics).length, 'ai_model required');
});

test('test entries and unusable links from the old hub are rejected', () => {
  assert.ok(validateResource({ ...good, title: 'testing_single' }, topics).length);
  assert.ok(validateResource({ ...good, url: 'https://example12345.co' }, topics).length);
  assert.ok(validateResource({ ...good, url: 'https://www.google.com/search?q=nn' }, topics).length);
  assert.ok(validateResource({ ...good, url: 'https://tamucs-my.sharepoint.com/:b:/g/personal/x' }, topics).length);
});

test('formatResource drops empty fields and keeps key order', () => {
  const text = formatResource({ topics: ['General'], title: 'T', url: 'https://a.org', type: 'Site', added: '2026-01-01', summary: '', difficulty: null });
  assert.deepEqual(Object.keys(JSON.parse(text)), ['title', 'url', 'type', 'topics', 'added']);
  assert.ok(text.endsWith('\n'));
});

test('parseCsv handles quotes, commas and newlines', () => {
  const rows = parseCsv('a,b\n"x, y","line1\nline2 ""q"""\n');
  assert.deepEqual(rows, [{ a: 'x, y', b: 'line1\nline2 "q"' }]);
});
