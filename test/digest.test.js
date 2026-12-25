process.env.TZ = 'UTC'; // AWS Lambda runs in UTC

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { digestWindow } from '../server/lib/digest.js';

test('daily summary starts at midnight IST, even on a UTC server', () => {
  const now = new Date('2026-12-25T09:00:00+05:30');
  const { ymd, start, end } = digestWindow(now);
  assert.equal(ymd, '2026-12-24');
  assert.equal(start.toISOString(), '2026-12-23T18:30:00.000Z');
  assert.equal(end.toISOString(), '2026-12-24T18:29:59.999Z');
});