import { test } from 'node:test';
import assert from 'node:assert/strict';
import { merge, totals } from '../scripts/traffic.mjs';

const day = (d, count, uniques) => ({ timestamp: `${d}T00:00:00Z`, count, uniques });

test('traffic archive keeps old days and replaces a day GitHub has updated', () => {
  const first = merge({}, {
    views: { views: [day('2026-12-01', 5, 2), day('2026-12-02', 3, 1)] },
    clones: { clones: [day('2026-12-02', 1, 1)] },
    referrers: [{ referrer: 'github.com', count: 4, uniques: 2 }],
    paths: [{ path: '/x', title: 'X', count: 4, uniques: 2, extra: 'dropped' }],
  }, '2026-12-02');
  const second = merge(first, {
    views: { views: [day('2026-12-02', 7, 3), day('2026-12-03', 1, 1)] },
    clones: { clones: [] }, referrers: [], paths: [],
  }, '2026-12-03');
  assert.deepEqual(Object.keys(second.views), ['2026-12-01', '2026-12-02', '2026-12-03']);
  assert.deepEqual(second.views['2026-12-02'], { count: 7, uniques: 3 });
  assert.deepEqual(second.paths['2026-12-02'], [{ path: '/x', title: 'X', count: 4, uniques: 2 }]);
  assert.deepEqual(totals(second), { days: 3, first: '2026-12-01', last: '2026-12-03', views: 13, clones: 1 });
});
