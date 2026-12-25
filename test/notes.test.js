import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migrate } from '../server/db.js';
import { startTestServer, addUser } from './helpers.js';

test('notes written before the content column existed still show their text', async () => {
  const t = await startTestServer();
  addUser(t.db, { id: 1, role: 'admin', team: 'sales' });
  t.db.exec("INSERT INTO leads (id, name, email, message) VALUES (1, 'A', 'a@mail.example', 'Hi')");

  // Recreate production: 001 to 003 have run, and an old note has only `body`.
  t.db.exec("DELETE FROM schema_migrations WHERE name > '003_notes_content.sql'");
  t.db.exec("INSERT INTO notes (lead_id, author_id, body) VALUES (1, 1, 'Old note')");
  migrate(t.db);

  const res = await t.request('/api/leads/1', { userId: 1 });
  await t.close();
  assert.equal(res.body.notes[0].text, 'Old note');
});