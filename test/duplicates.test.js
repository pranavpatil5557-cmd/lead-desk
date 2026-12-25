import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migrate } from '../server/db.js';
import { startTestServer, addUser } from './helpers.js';

const count = (db, table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;

test('sending the same enquiry again creates one lead and one email', async () => {
  const t = await startTestServer();
  const body = { name: 'A', email: 'a@mail.example', message: 'Hi', submission_id: 'form-1' };
  const send = () => t.request('/api/leads', { method: 'POST', body });

  const [first, second] = await Promise.all([send(), send()]); // double tap
  const third = await send(); // retry later
  const leads = count(t.db, 'leads');
  const emails = count(t.db, 'outbox');
  await t.close();

  assert.equal(leads, 1);
  assert.equal(emails, 1);
  assert.equal(second.body.id, first.body.id);
  assert.equal(third.body.id, first.body.id);
});

test('migration merges old duplicates and keeps their notes and owner', async () => {
  const t = await startTestServer();
  addUser(t.db, { id: 1, role: 'admin', team: 'sales' });

  // Recreate production before 006: the same enquiry was saved twice.
  t.db.exec(`
    DROP INDEX IF EXISTS idx_leads_submission_id;
    DELETE FROM schema_migrations WHERE name LIKE '006%';
    INSERT INTO leads (id, name, email, message, submission_id, owner_id) VALUES
      (1, 'A', 'a@mail.example', 'Hi', 'form-1', NULL),
      (2, 'A', 'a@mail.example', 'Hi', 'form-1', 1),
      (3, 'B', 'b@mail.example', 'Hi', NULL, NULL),
      (4, 'C', 'c@mail.example', 'Hi', NULL, NULL);
    INSERT INTO notes (lead_id, author_id, body, content) VALUES (2, 1, 'Called', 'Called'), (3, 1, 'Other', 'Other');
  `);
  migrate(t.db);

  const leads = t.db.prepare('SELECT id, owner_id FROM leads ORDER BY id').all();
  const notes = t.db.prepare('SELECT lead_id FROM notes ORDER BY id').all();
  await t.close();
  assert.deepEqual(leads.map((l) => [l.id, l.owner_id]), [[1, 1], [3, null], [4, null]]);
  assert.deepEqual(notes.map((n) => n.lead_id), [1, 3]);
});