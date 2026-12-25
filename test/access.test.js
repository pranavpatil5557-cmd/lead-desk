import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, addUser } from './helpers.js';

async function setup() {
  const t = await startTestServer();
  addUser(t.db, { id: 1, role: 'manager', team: 'accounts' });
  t.db.exec(`INSERT INTO leads (id, name, email, message, team) VALUES
    (1, 'Sales lead', 's@mail.example', 'Hi', 'sales'),
    (2, 'Accounts lead', 'a@mail.example', 'Hi', 'accounts')`);
  return t;
}

test('manager only lists leads from their own team', async () => {
  const t = await setup();
  const res = await t.request('/api/leads', { userId: 1 });
  await t.close();
  assert.deepEqual(res.body.map((lead) => lead.name), ['Accounts lead']);
});

test("manager cannot open or add notes to another team's lead", async () => {
  const t = await setup();
  const open = await t.request('/api/leads/1', { userId: 1 });
  const note = await t.request('/api/leads/1/notes', { method: 'POST', userId: 1, body: { text: 'Hello' } });
  const own = await t.request('/api/leads/2', { userId: 1 });
  await t.close();
  assert.equal(open.status, 404);
  assert.equal(note.status, 404);
  assert.equal(own.status, 200);
});