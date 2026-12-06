# DevVault — Developer Snippet & Tooling API

Full-stack Node.js and Express REST API with a browser-based snippet dashboard, input validation, and automated API tests.

## Endpoints

- `GET /api/health` — Service health status and uptime
- `GET /api/snippets` — List snippets (supports `?tag=`, `?language=`, and `?q=`)
- `GET /api/snippets/:id` — Fetch a single snippet by ID
- `POST /api/snippets` — Create a snippet (`title`, `code`, optional `language` and `tags`)
- `PATCH /api/snippets/:id` — Partially update a snippet
- `DELETE /api/snippets/:id` — Remove a snippet

## Run Locally

```bash
npm install
npm start
```

Open `http://localhost:5000` in your browser.

## Run Tests

```bash
npm test
```
