import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadResources, loadTopics, validateResource, normalizeUrl } from '../scripts/lib.mjs';

test('every resource file is valid and every link is unique', () => {
  const topics = loadTopics();
  const seen = new Map();
  for (const { file, data } of loadResources()) {
    assert.deepEqual(validateResource(data, topics), [], file);
    const key = normalizeUrl(data.url);
    assert.ok(!seen.has(key), `${file} duplicates ${seen.get(key)}`);
    seen.set(key, file);
  }
});
