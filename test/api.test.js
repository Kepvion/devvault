const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { app, resetSnippets } = require('../server');

let server;
let baseUrl;

describe('DevVault API', () => {
  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  beforeEach(() => {
    resetSnippets();
  });

  it('GET /api/health returns healthy status', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.status, 'healthy');
  });

  it('GET /api/snippets filters by tag, language, and query', async () => {
    const res = await fetch(`${baseUrl}/api/snippets?tag=backend&language=javascript&q=asyncHandler`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.count, 1);
    assert.equal(body.data[0].id, '1');
  });

  it('POST /api/snippets rejects non-string payloads with 400 instead of 500', async () => {
    const res = await fetch(`${baseUrl}/api/snippets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 123, code: 'console.log(1)' })
    });
    const body = await res.json();
    assert.equal(res.status, 400);
    assert.equal(body.success, false);
  });

  it('supports create, patch, and delete lifecycle', async () => {
    const createRes = await fetch(`${baseUrl}/api/snippets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Parameterised SQL',
        language: 'SQL',
        tags: 'Database, Security, database',
        code: 'SELECT * FROM users WHERE id = $1;'
      })
    });
    const created = await createRes.json();
    assert.equal(createRes.status, 201);
    assert.equal(created.data.language, 'sql');
    assert.deepEqual(created.data.tags, ['database', 'security']);

    const patchRes = await fetch(`${baseUrl}/api/snippets/${created.data.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Parameterised PostgreSQL Query' })
    });
    const patched = await patchRes.json();
    assert.equal(patchRes.status, 200);
    assert.equal(patched.data.title, 'Parameterised PostgreSQL Query');

    const delRes = await fetch(`${baseUrl}/api/snippets/${created.data.id}`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);

    const getRes = await fetch(`${baseUrl}/api/snippets/${created.data.id}`);
    assert.equal(getRes.status, 404);
  });
});
