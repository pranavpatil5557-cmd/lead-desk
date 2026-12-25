import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';

test('leads today is counted from the database, using the IST day', async () => {
  const t = await startTestServer({ clock: () => new Date('2026-12-25T10:00:00+05:30') });

  // Added straight to the database, as if another copy of the API had saved them.
  const add = t.db.prepare("INSERT INTO leads (name, email, message, created_at) VALUES ('A', 'a@mail.example', 'Hi', ?)");
  add.run(new Date('2026-12-24T23:59:00+05:30').toISOString()); // yesterday
  add.run(new Date('2026-12-25T00:01:00+05:30').toISOString()); // today
  add.run(new Date('2026-12-25T09:00:00+05:30').toISOString()); // today

  const res = await t.request('/api/stats');
  await t.close();
  assert.equal(res.body.leadsToday, 2);
});