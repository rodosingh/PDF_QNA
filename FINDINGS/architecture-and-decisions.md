# Architecture & Design Decisions

> Documents the technical decisions made while building the PDF Q&A Chrome extension and why alternatives were chosen or rejected.

---

## Why a Chrome Extension?

The goal was to answer questions about PDFs directly in the browser — right where people already view PDFs. A Chrome extension with Manifest V3 gives us:
- Direct access to the current tab's URL (to fetch the PDF)
- A popup UI that's one click away
- Persistent settings via `chrome.storage`
- No separate app or server to run (unless using Ollama)

**Alternatives considered:**
- Web app — would require uploading PDFs, more friction
- Desktop app (Electron) — heavier, harder to distribute
- CLI tool — not user-friendly for non-developers

---

## PDF Text Extraction: pdf.js

We use Mozilla's **pdf.js** (v4.4.168) to parse PDFs and extract text.

**Why pdf.js:**
- Industry standard, used by Firefox's built-in PDF viewer
- Pure JavaScript — no native dependencies
- Handles complex PDFs (multi-column, embedded fonts, CJK text)
- Well-maintained by Mozilla

**Why not Chrome's built-in PDF viewer:**
- Chrome's PDF viewer renders into an `<embed>` element
- The text content inside the embed is not accessible to extensions
- No API to extract structured text from Chrome's viewer

**How it works in the extension:**
1. Popup gets the current tab URL
2. Fetches the PDF as binary data using `fetch()` (enabled by `<all_urls>` host permission)
3. pdf.js parses the binary into a document object
4. We iterate over each page and extract text content
5. Text is stored in memory, organized by page number

**CSP consideration:** Manifest V3 enforces `script-src 'self'`. This means pdf.js must be bundled locally — it cannot be loaded from a CDN. The `setup.sh` script handles downloading it into the `lib/` folder. We also need `'wasm-unsafe-eval'` in the CSP because some pdf.js operations use WebAssembly.

---

## AI Integration: OpenAI-Compatible API

All supported providers expose an OpenAI-compatible `/v1/chat/completions` endpoint. This means one `callAI()` function works for every provider — we only change the URL, key, and model name.

**Request format (same for all providers):**
```json
{
  "model": "llama-3.3-70b-versatile",
  "messages": [
    { "role": "system", "content": "..." },
    { "role": "user", "content": "..." }
  ],
  "max_tokens": 1024,
  "temperature": 0.3
}
```

**Why OpenAI-compatible format:**
- De facto industry standard — every provider supports it
- One codebase, multiple providers
- Users can switch providers by changing 3 settings (endpoint, key, model)
- New providers can be added without code changes (use "Custom Endpoint")

---

## Context Selection Strategy

When the user asks a question, we don't send the entire PDF to the AI. Instead, we select the most relevant pages:

1. **Split** text by pages (preserved from extraction)
2. **Score** each page by keyword overlap with the question
3. **Sort** pages by relevance score (descending)
4. **Select** top pages until we hit ~6000 characters
5. **Fallback** — if no page scores above 0, send the first 6000 chars

**Why this approach:**
- Keeps API calls within token limits (even on free tiers)
- Improves answer quality — AI focuses on relevant content
- Fast — simple keyword matching, no embeddings needed

**Why not embeddings/RAG:**
- Would require an embedding API or local model — adds complexity
- For most PDFs (< 100 pages), keyword scoring works well enough
- Keeps the extension zero-dependency (no vector DB, no embedding service)

**Future improvement:** Could add TF-IDF scoring or a local embedding model for better relevance ranking on very large PDFs.

---

## Provider Priority & Default Choice

**Default: Groq** — chosen because:
1. Free (no credit card required)
2. Fastest free inference (~200ms latency)
3. Supports 70B models on free tier (high quality)
4. 2-minute signup

**Provider ordering rationale:**

| Priority | Provider | Rationale |
|----------|----------|-----------|
| 1 | Groq | Best speed + quality + free combination |
| 2 | Google AI Studio | Best model quality (Gemini), 60 RPM free |
| 3 | OpenRouter | Most model variety, one API key for many models |
| 4 | OpenAI | Paid — only if user already has a key |
| 5 | Custom | Power users with specific providers |
| 6 | Ollama | Last because: requires install, uses local resources, slower on most hardware |

**Ollama is last** not because it's bad, but because it has the highest setup friction:
- Requires installing software
- Requires downloading a model (2-8GB)
- Performance depends on user's hardware
- Best reserved for offline/privacy scenarios

---

## Web Search Fallback

When the AI determines the answer isn't in the PDF, we handle it in two ways:

1. **AI General Knowledge** — automatically asks the same AI to answer using its training data (without PDF context). This gives an instant answer from the model's built-in knowledge.

2. **Google Search Button** — a "Search Google" button appears that opens a new tab with a Google search for the question. This is the ultimate fallback when the AI's knowledge is insufficient.

**Detection heuristic:** We check the AI's response for phrases like "not found in the PDF", "does not contain", "no information about". If detected, the fallback triggers automatically.

**Why not a search API:** Search APIs (Google Custom Search, Bing, etc.) require API keys and often cost money. Opening a Google tab is reliable, free, and familiar to users.

---

## Security & Privacy Considerations

| Aspect | Detail |
|--------|--------|
| **PDF content** | Sent to the AI provider (except Ollama) |
| **API keys** | Stored in `chrome.storage.sync` (encrypted by Chrome, synced across devices) |
| **No telemetry** | The extension sends no data to us — only to the configured AI provider |
| **Ollama** | 100% local — nothing leaves your machine |
| **Permissions** | `activeTab` (current tab only), `storage`, `tabs`, `<all_urls>` (for fetching PDFs from any domain) |

**Recommendation for sensitive documents:** Use Ollama. It's the only option that guarantees zero data exfiltration.
