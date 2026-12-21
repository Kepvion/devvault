/**
 * DevVault — Developer Snippet & Tooling System
 * Built by: Priyanka Kumari (IIIT Agartala)
 * Stack: Node.js, Express.js, RESTful APIs
 */

const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});
app.use(cors());
app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(__dirname, 'public')));

const DEFAULT_SNIPPETS = [
  {
    id: '1',
    title: 'Express.js Async Handler Middleware',
    language: 'javascript',
    tags: ['backend', 'express', 'error-handling'],
    code: 'const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);',
    createdAt: '2026-11-24T00:00:00.000Z'
  },
  {
    id: '2',
    title: 'React Debounced Input Hook',
    language: 'javascript',
    tags: ['frontend', 'react', 'hooks'],
    code: 'function useDebounce(value, delay) {\n  const [debounced, setDebounced] = useState(value);\n  useEffect(() => {\n    const handler = setTimeout(() => setDebounced(value), delay);\n    return () => clearTimeout(handler);\n  }, [value, delay]);\n  return debounced;\n}',
    createdAt: '2026-11-24T00:00:00.000Z'
  },
  {
    id: '3',
    title: 'MongoDB Indexing Definition',
    language: 'javascript',
    tags: ['database', 'mongodb', 'indexing'],
    code: "SnippetSchema.index({ tags: 1, title: 'text' });",
    createdAt: '2026-11-24T00:00:00.000Z'
  }
];

let snippets = DEFAULT_SNIPPETS.map((item) => ({ ...item, tags: [...item.tags] }));

function resetSnippets() {
  snippets = DEFAULT_SNIPPETS.map((item) => ({ ...item, tags: [...item.tags] }));
}

function normalizeTags(rawTags) {
  if (rawTags === undefined) return [];
  const items = Array.isArray(rawTags)
    ? rawTags
    : typeof rawTags === 'string'
      ? rawTags.split(',')
      : null;

  if (!items) return null;

  const unique = new Set();
  for (const tag of items) {
    if (typeof tag !== 'string') return null;
    const clean = tag.trim().toLowerCase();
    if (clean) unique.add(clean);
  }
  return Array.from(unique).slice(0, 10);
}

function validateSnippetPayload(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a JSON object.' };
  }

  const updates = {};

  if (!partial || body.title !== undefined) {
    if (typeof body.title !== 'string' || !body.title.trim()) {
      return { error: 'Title must be a non-empty string.' };
    }
    if (body.title.trim().length > 160) {
      return { error: 'Title must be 160 characters or fewer.' };
    }
    updates.title = body.title.trim();
  }

  if (!partial || body.code !== undefined) {
    if (typeof body.code !== 'string' || !body.code.trim()) {
      return { error: 'Code must be a non-empty string.' };
    }
    if (body.code.length > 20000) {
      return { error: 'Code must be 20,000 characters or fewer.' };
    }
    updates.code = body.code.trim();
  }

  if (body.language !== undefined) {
    if (typeof body.language !== 'string' || !body.language.trim()) {
      return { error: 'Language must be a non-empty string.' };
    }
    updates.language = body.language.trim().toLowerCase().slice(0, 40);
  } else if (!partial) {
    updates.language = 'javascript';
  }

  if (body.tags !== undefined) {
    const normalized = normalizeTags(body.tags);
    if (!normalized) {
      return { error: 'Tags must be a comma-separated string or array of strings.' };
    }
    updates.tags = normalized;
  } else if (!partial) {
    updates.tags = [];
  }

  if (partial && Object.keys(updates).length === 0) {
    return { error: 'At least one updatable field (title, code, language, tags) is required.' };
  }

  return { data: updates };
}

// 1. Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    author: 'Priyanka Kumari - IIIT Agartala'
  });
});

// 2. GET all snippets (supports ?tag=, ?language=, and ?q= search)
function firstQueryString(val) {
  if (typeof val === 'string') return val.trim();
  if (Array.isArray(val)) {
    const first = val.find((item) => typeof item === 'string' && item.trim());
    return first ? first.trim() : '';
  }
  return '';
}

app.get('/api/snippets', (req, res) => {
  const cleanTag = firstQueryString(req.query.tag).toLowerCase();
  const cleanLang = firstQueryString(req.query.language).toLowerCase();
  const query = firstQueryString(req.query.q).toLowerCase();
  let results = [...snippets];

  if (cleanTag) {
    results = results.filter((s) => s.tags.includes(cleanTag));
  }

  if (cleanLang) {
    results = results.filter((s) => s.language.toLowerCase() === cleanLang);
  }

  if (query) {
    results = results.filter(
      (s) =>
        s.title.toLowerCase().includes(query) ||
        s.code.toLowerCase().includes(query) ||
        s.language.toLowerCase().includes(query) ||
        s.tags.some((t) => t.includes(query))
    );
  }

  return res.status(200).json({
    success: true,
    count: results.length,
    data: results
  });
});

// 2b. GET unique languages and tags metadata
app.get('/api/snippets/meta', (req, res) => {
  const languages = new Set();
  const tags = new Set();

  for (const item of snippets) {
    if (item.language) languages.add(item.language.toLowerCase());
    for (const tag of item.tags || []) {
      tags.add(tag);
    }
  }

  return res.status(200).json({
    success: true,
    total: snippets.length,
    languages: Array.from(languages).sort(),
    tags: Array.from(tags).sort()
  });
});

// 2c. GET downloadable JSON export of snippets
app.get('/api/snippets/export', (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="devvault-snippets.json"');
  return res.status(200).send(JSON.stringify(snippets, null, 2));
});

// 3. GET snippet by ID
app.get('/api/snippets/:id', (req, res) => {
  const snippet = snippets.find((s) => s.id === req.params.id);
  if (!snippet) {
    return res.status(404).json({ success: false, message: 'Snippet not found' });
  }
  return res.status(200).json({ success: true, data: snippet });
});

// 4. POST create a new snippet
app.post('/api/snippets', (req, res) => {
  const { error, data } = validateSnippetPayload(req.body);
  if (error) {
    return res.status(400).json({ success: false, message: error });
  }

  const newSnippet = {
    id: crypto.randomUUID(),
    ...data,
    createdAt: new Date().toISOString()
  };

  snippets.unshift(newSnippet);
  return res.status(201).json({
    success: true,
    message: 'Snippet created successfully',
    data: newSnippet
  });
});

// 5. PATCH update an existing snippet
app.patch('/api/snippets/:id', (req, res) => {
  const snippet = snippets.find((s) => s.id === req.params.id);
  if (!snippet) {
    return res.status(404).json({ success: false, message: 'Snippet not found' });
  }

  const { error, data } = validateSnippetPayload(req.body, { partial: true });
  if (error) {
    return res.status(400).json({ success: false, message: error });
  }

  Object.assign(snippet, data, { updatedAt: new Date().toISOString() });
  return res.status(200).json({
    success: true,
    message: 'Snippet updated successfully',
    data: snippet
  });
});

// 6. DELETE a snippet
app.delete('/api/snippets/:id', (req, res) => {
  const index = snippets.findIndex((s) => s.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ success: false, message: 'Snippet not found' });
  }
  snippets.splice(index, 1);
  return res.status(200).json({ success: true, message: 'Snippet deleted' });
});

// 7. POST duplicate an existing snippet
app.post('/api/snippets/:id/duplicate', (req, res) => {
  const original = snippets.find((s) => s.id === req.params.id);
  if (!original) {
    return res.status(404).json({ success: false, message: 'Snippet not found' });
  }

  const copyTitle = `${original.title} (Copy)`.slice(0, 160);
  const duplicated = {
    id: crypto.randomUUID(),
    title: copyTitle,
    language: original.language,
    tags: [...(original.tags || [])],
    code: original.code,
    createdAt: new Date().toISOString()
  };

  snippets.unshift(duplicated);
  return res.status(201).json({
    success: true,
    message: 'Snippet duplicated successfully',
    data: duplicated
  });
});

app.use('/api', (req, res) => {
  res.status(404).json({ success: false, message: 'API route not found' });
});

app.use((err, req, res, next) => {
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ success: false, message: 'JSON payload exceeds 100kb limit.' });
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Malformed JSON body.' });
  }
  return res.status(500).json({ success: false, message: 'Internal server error.' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log('===============================================');
    console.log(`DevVault Server running on http://localhost:${PORT}`);
    console.log('Built by Priyanka Kumari (IIIT Agartala)');
    console.log('===============================================');
  });
}

module.exports = { app, resetSnippets, normalizeTags, validateSnippetPayload };
