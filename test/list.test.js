import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, addUser } from './helpers.js';

test('leads list uses the same number of queries however many leads there are', async () => {
  const t = await startTestServer();
  addUser(t.db, { id: 1, role: 'admin', team: 'sales' });
  const addLead = t.db.prepare("INSERT INTO leads (name, email, message, owner_id) VALUES (?, 'a@mail.example', 'Hi', ?)");
  for (let i = 1; i <= 20; i++) addLead.run(`Lead ${i}`, i === 1 ? 1 : null);
  t.db.exec("INSERT INTO notes (lead_id, author_id, body, content) VALUES (1, 1, 'x', 'x'), (1, 1, 'y', 'y')");

  // Count every query the API prepares while it builds the list.
  let queries = 0;
  const prepare = t.db.prepare.bind(t.db);
  t.db.prepare = (sql) => {
    queries += 1;
    return prepare(sql);
  };

  const res = await t.request('/api/leads', { userId: 1 });
  await t.close();

  assert.equal(res.body.length, 20);
  const first = res.body.find((lead) => lead.name === 'Lead 1');
  const second = res.body.find((lead) => lead.name === 'Lead 2');
  assert.equal(first.owner_name, 'User 1');
  assert.equal(first.notes_count, 2);
  assert.equal(second.owner_name, null);
  assert.equal(second.notes_count, 0);
  assert.equal(queries, 2); // one for the signed-in user, one for the list
});