/**
 * DevVault — Developer Snippet & Tooling System
 * Built by: Priyanka Kumari (IIIT Agartala)
 * Stack: Node.js, Express.js, MongoDB / Mongoose, RESTful APIs
 */

const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// In-Memory Storage Fallback (Runs out of the box even without MongoDB URI)
let snippets = [
  {
    id: "1",
    title: "Express.js Async Handler Middleware",
    language: "javascript",
    tags: ["backend", "express", "error-handling"],
    code: "const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);",
    createdAt: new Date().toISOString()
  },
  {
    id: "2",
    title: "React Debounced Input Hook",
    language: "javascript",
    tags: ["frontend", "react", "hooks"],
    code: "function useDebounce(value, delay) {\n  const [debounced, setDebounced] = useState(value);\n  useEffect(() => {\n    const handler = setTimeout(() => setDebounced(value), delay);\n    return () => clearTimeout(handler);\n  }, [value, delay]);\n  return debounced;\n}",
    createdAt: new Date().toISOString()
  },
  {
    id: "3",
    title: "MongoDB Indexing Definition",
    language: "javascript",
    tags: ["database", "mongodb", "indexing"],
    code: "SnippetSchema.index({ tags: 1, title: 'text' });",
    createdAt: new Date().toISOString()
  }
];

// -------------------------------------------------------------
// REST API ROUTES
// -------------------------------------------------------------

// 1. Health check & API root
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: "healthy",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    author: "Priyanka Kumari - IIIT Agartala"
  });
});

// 2. GET all snippets (supports ?tag= and ?q= search)
app.get('/api/snippets', (req, res) => {
  const { tag, q } = req.query;
  let results = [...snippets];

  if (tag) {
    results = results.filter(s => s.tags.includes(tag.toLowerCase()));
  }

  if (q) {
    const query = q.toLowerCase();
    results = results.filter(s => 
      s.title.toLowerCase().includes(query) || 
      s.code.toLowerCase().includes(query)
    );
  }

  return res.status(200).json({
    success: true,
    count: results.length,
    data: results
  });
});

// 3. GET snippet by ID
app.get('/api/snippets/:id', (req, res) => {
  const snippet = snippets.find(s => s.id === req.params.id);
  if (!snippet) {
    return res.status(404).json({ success: false, message: "Snippet not found" });
  }
  return res.status(200).json({ success: true, data: snippet });
});

// 4. POST create a new snippet
app.post('/api/snippets', (req, res) => {
  const { title, language, code, tags } = req.body;

  if (!title || !code) {
    return res.status(400).json({ success: false, message: "Title and Code are mandatory fields." });
  }

  const newSnippet = {
    id: String(Date.now()),
    title: title.trim(),
    language: language || "javascript",
    tags: Array.isArray(tags) ? tags : (tags ? tags.split(',').map(t => t.trim().toLowerCase()) : []),
    code: code.trim(),
    createdAt: new Date().toISOString()
  };

  snippets.unshift(newSnippet);
  return res.status(201).json({ success: true, message: "Snippet created successfully", data: newSnippet });
});

// 5. DELETE a snippet
app.delete('/api/snippets/:id', (req, res) => {
  const index = snippets.findIndex(s => s.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ success: false, message: "Snippet not found" });
  }
  snippets.splice(index, 1);
  return res.status(200).json({ success: true, message: "Snippet deleted" });
});

// Start Server
app.listen(PORT, () => {
  console.log(`===============================================`);
  console.log(`🚀 DevVault Server running on http://localhost:${PORT}`);
  console.log(`👨‍💻 Built by Priyanka Kumari (IIIT Agartala)`);
  console.log(`===============================================`);
});
