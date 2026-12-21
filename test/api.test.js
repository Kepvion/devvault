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

  it('GET /api/health returns healthy status and security headers', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.status, 'healthy');
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
  });

  it('returns 400 for malformed JSON and 413 for oversized payloads', async () => {
    const badJson = await fetch(`${baseUrl}/api/snippets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"title":'
    });
    assert.equal(badJson.status, 400);

    const hugeCode = 'a'.repeat(120 * 1024);
    const oversized = await fetch(`${baseUrl}/api/snippets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Too Large', code: hugeCode })
    });
    assert.equal(oversized.status, 413);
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

  it('returns 404 for unknown snippet IDs and API routes, and validates empty PATCH payloads', async () => {
    const existing = await fetch(`${baseUrl}/api/snippets/1`);
    assert.equal(existing.status, 200);
    const existingBody = await existing.json();
    assert.equal(existingBody.data.id, '1');

    const emptyPatch = await fetch(`${baseUrl}/api/snippets/1`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    assert.equal(emptyPatch.status, 400);

    const missingPatch = await fetch(`${baseUrl}/api/snippets/nonexistent-id`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Updated' })
    });
    assert.equal(missingPatch.status, 404);

    const missingDelete = await fetch(`${baseUrl}/api/snippets/nonexistent-id`, {
      method: 'DELETE'
    });
    assert.equal(missingDelete.status, 404);

    const unknownApi = await fetch(`${baseUrl}/api/unknown-endpoint`);
    assert.equal(unknownApi.status, 404);
  });

  it('matches snippet language when filtering with ?q=', async () => {
    await fetch(`${baseUrl}/api/snippets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Strict Type Guard',
        language: 'TypeScript',
        tags: ['security'],
        code: 'export const isNonEmpty = (v: unknown): v is string => typeof v === "string" && v.length > 0;'
      })
    });

    const res = await fetch(`${baseUrl}/api/snippets?q=typescript`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.count, 1);
    assert.equal(body.data[0].title, 'Strict Type Guard');
  });

  it('handles repeated array query parameters on GET /api/snippets', async () => {
    const res = await fetch(
      `${baseUrl}/api/snippets?language=%20&language=javascript&language=python&tag=backend&tag=security&q=asyncHandler&q=other`
    );
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.count, 1);
    assert.equal(body.data[0].id, '1');
  });

  it('returns sorted languages and tags on GET /api/snippets/meta and caps tag lists', async () => {
    const badTagsRes = await fetch(`${baseUrl}/api/snippets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Invalid Tags Payload',
        code: 'console.log(1)',
        tags: ['valid', 123]
      })
    });
    assert.equal(badTagsRes.status, 400);

    const manyTags = Array.from({ length: 14 }, (_, idx) => `tag-${String(idx).padStart(2, '0')}`);
    const createRes = await fetch(`${baseUrl}/api/snippets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Rust Lifetime Note',
        language: 'Rust',
        tags: manyTags,
        code: "fn main() { println!(\"ok\"); }"
      })
    });
    const created = await createRes.json();
    assert.equal(createRes.status, 201);
    assert.equal(created.data.tags.length, 10);

    const metaRes = await fetch(`${baseUrl}/api/snippets/meta`);
    const meta = await metaRes.json();
    assert.equal(metaRes.status, 200);
    assert.equal(meta.success, true);
    assert.ok(meta.languages.includes('rust'));
    assert.ok(meta.tags.includes('tag-09'));
    assert.ok(!meta.tags.includes('tag-10'));

    const exportRes = await fetch(`${baseUrl}/api/snippets/export`);
    assert.equal(exportRes.status, 200);
    assert.match(exportRes.headers.get('content-disposition') || '', /devvault-snippets\.json/);
    const exported = await exportRes.json();
    assert.ok(Array.isArray(exported));
    assert.equal(exported.length, meta.total);

    const dupMissing = await fetch(`${baseUrl}/api/snippets/nonexistent-id/duplicate`, { method: 'POST' });
    assert.equal(dupMissing.status, 404);

    const dupRes = await fetch(`${baseUrl}/api/snippets/${created.data.id}/duplicate`, { method: 'POST' });
    const dupBody = await dupRes.json();
    assert.equal(dupRes.status, 201);
    assert.notEqual(dupBody.data.id, created.data.id);
    assert.equal(dupBody.data.title, `${created.data.title} (Copy)`);
    assert.deepEqual(dupBody.data.tags, created.data.tags);
  });
});
