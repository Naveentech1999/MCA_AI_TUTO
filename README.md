# OU MCA AI Tutor (2026–27)

AI tutor and exam-prep web app for Osmania University MCA **Artificial Intelligence**
(five-unit syllabus, textbook: Russell & Norvig, *AI: A Modern Approach*, 4th Ed.).

Features: AI tutor chat, five-unit syllabus with search, important-question bank,
previous-paper PDF preview and question tagging, SEE model paper generator
(70 marks: Part A 10×2, Part B 5×10 with OR), 3-hour mock exam with AI-estimated
marks, revision notes, and progress tracking.

## Project structure

```
public/            Static frontend (HTML, CSS, JavaScript)
  index.html
  css/style.css
  js/app.js
api/chat.js        Vercel serverless function: the only place the API key is used
lib/prompt.js      Server-side system prompt (syllabus and tutor rules)
vercel.json        Function timeout and security headers
package.json
.env.example       Environment variable template
```

## APIs used

| API | Where | Purpose |
|-----|-------|---------|
| Anthropic Messages API (`POST https://api.anthropic.com/v1/messages`) | `api/chat.js` (server only) | Tutor chat, question banks, notes, model papers, mock-exam evaluation |
| Internal `POST /api/chat` | `public/js/app.js` | Browser-to-server proxy. Replaces the Claude artifact's built-in `sample` capability |
| Browser APIs | `public/js/app.js` | `localStorage` (progress), `Blob`/object URLs (PDF preview, file download), `window.print` (PDF via print dialog) |

The original artifact used the artifact runtime's `sample` (AI) and `downloads` capabilities.
These are now replaced by `/api/chat` and a browser download helper. Features are unchanged.

## Run locally

1. Install Node.js 18+ and the Vercel CLI: `npm i -g vercel`
2. `cp .env.example .env.local` and set `ANTHROPIC_API_KEY` (get one at https://console.anthropic.com).
3. Run `vercel dev` and open http://localhost:3000.

## Deploy to GitHub and Vercel

1. Create a GitHub repo and push:
   ```
   git init && git add . && git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/<you>/ou-mca-ai-tutor.git
   git push -u origin main
   ```
2. In Vercel: **Add New → Project**, import the repo. Framework preset: **Other**. No build command; leave the output directory empty (the app serves `public/`).
   If Vercel asks for an output directory, set it to `public`.
3. Under **Settings → Environment Variables**, add `ANTHROPIC_API_KEY` (and optionally `ANTHROPIC_MODEL`, `MAX_TOKENS`, `RATE_LIMIT_PER_MIN`) for Production and Preview.
4. Deploy. Redeploy after changing environment variables.

## Security notes

- The API key lives only in server environment variables; it is never sent to the browser. `.env*` files are git-ignored.
- `/api/chat` validates input and has a basic per-instance rate limit. The endpoint is public, so anyone with the URL can spend your API credits. Before sharing widely, set a spending limit in the Anthropic console and consider Vercel Firewall rate limiting or adding login.
- Answers, predicted questions and marks are AI-generated: they are not official papers, repeated-question statistics or marking schemes.

## Known limits

- Student progress is stored in the browser (`localStorage`) only; there is no database or accounts. Uploaded PDFs are previewed locally and not stored or parsed.
- Automatic PDF question extraction and cross-year comparison are not implemented (they need a PDF parser and storage); pasted questions can be tagged by unit instead.
- Long generations (model papers, mock evaluation) can take 20–60 seconds; `maxDuration` is set to 60 seconds in `vercel.json`.
