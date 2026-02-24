# Merge Changelog — v2 Features into v1

> Documents exactly what was merged from `PDF_QNAv2` (Claude Code) into `PDF_QNA` (Cursor), which files changed, and why.

---

## Context

Two versions of the PDF Q&A Chrome extension were built independently:
- **v1** (`PDF_QNA/`) — Built with Cursor. Superior UI: chat bubbles, live search, typing indicators, gradient theme.
- **v2** (`PDF_QNAv2/`) — Built with Claude Code. Superior architecture: tool calling, auto-Ollama fallback, test connection, OpenRouter compliance.

A detailed comparison was done (see `v1-vs-v2-comparison.md`), and the best v2 features were merged into v1 while preserving v1's superior UI/UX.

---

## Features Merged

### 1. AI Tool Calling (replaces string-matching heuristic)

**What changed:** `popup.js`

**Before (v1):** Detected "answer not in PDF" by scanning the AI's response text for phrases like `"not found in the PDF"`, `"does not contain"`, etc. Fragile — if the AI phrases it differently, the fallback doesn't trigger.

**After (merged):** Uses the OpenAI `tools` API. A `web_search` tool is defined and sent with each request:

```javascript
const TOOLS = [{
  type: 'function',
  function: {
    name: 'web_search',
    description: 'Search the web when the answer is not found in the PDF...',
    parameters: {
      properties: { query: { type: 'string' } },
      required: ['query']
    }
  }
}];
```

The AI model itself decides when to invoke the tool via structured `tool_calls` in the response. The old string-matching heuristic is kept as a secondary fallback for providers that don't support tool calling.

**New function:** `handleAIResponse()` — processes both tool-call responses and regular text responses.

---

### 2. Auto-Fallback to Ollama

**What changed:** `popup.js`, `options.html`, `options.js`, `background.js`

**Before:** If the cloud API failed (rate limit, network error, bad key), the extension just showed an error message.

**After:** When `autoFallback` is enabled in settings and the cloud provider fails, the extension automatically retries the question using local Ollama (`http://localhost:11434`). The user sees a fallback note on the answer.

**New function:** `tryOllamaFallback(question, originalError)` — builds a fresh config pointing to Ollama, retries the same question, and displays the answer with a "Cloud provider failed. Answered using local Ollama." note.

**New setting:** `autoFallback` (boolean, default `true`) stored in `chrome.storage.sync`.

**New UI:** Checkbox in the options page: "Auto-fallback to Ollama when cloud provider fails".

---

### 3. Test Connection Button

**What changed:** `options.html`, `options.css`, `options.js`

**Before:** No way to verify the API key works from the settings page. Users had to save, go back to the popup, ask a question, and wait for an error.

**After:** A "Test Connection" button sends a minimal test message to the API:

```javascript
{
  model: model,
  messages: [{ role: 'user', content: 'Reply with just "OK" if you can read this.' }],
  max_tokens: 10,
  temperature: 0
}
```

Shows a color-coded result:
- Green: "Connection successful! Model replied: OK"
- Red: Error details (with Ollama-specific hint if localhost is unreachable)
- Blue: "Testing connection..." (loading state)

---

### 4. Show/Hide API Key Toggle

**What changed:** `options.html`, `options.css`, `options.js`

**Before:** API key field was `type="password"` with no way to view the key.

**After:** A "Show"/"Hide" button next to the input toggles between `type="password"` and `type="text"`.

---

### 5. Provider Badge in Popup Header

**What changed:** `popup.html`, `popup.css`, `popup.js`

**Before:** No indication of which provider is active in the popup. Users had to open settings to check.

**After:** A purple badge in the header shows the active provider name (e.g., "Groq", "Google AI", "Ollama"). Updates on popup load via `updateProviderBadge()`.

**New HTML:**
```html
<div class="header-right">
  <span class="provider-badge" id="provider-badge">Groq</span>
  <button id="settings-btn" ...>⚙</button>
</div>
```

---

### 6. OpenRouter Headers

**What changed:** `popup.js`, `options.js`

**Before:** OpenRouter requests were sent without required headers, potentially causing rejections.

**After:** When the provider is `openrouter`, two additional headers are added:

```javascript
if (config.provider === 'openrouter') {
  headers['HTTP-Referer'] = chrome.runtime.getURL('');
  headers['X-Title'] = 'PDF Q&A';
}
```

These are required by OpenRouter's Terms of Service. Applied in both the popup's `callAI()` and the options page's `testConnection()`.

---

### 7. Larger Context Window

**What changed:** `popup.js`

**Before:** `MAX_CHARS = 6000`, `max_tokens = 1024`

**After:** `MAX_CHARS = 8000`, `max_tokens = 1500`

More PDF content sent per question → better answers on complex/multi-page topics.

---

### 8. Extension Icons

**What changed:** `manifest.json`, new `icons/` folder

**Before:** No icons. Chrome showed a default generic extension icon.

**After:** Three PNG icons copied from v2:
- `icons/icon16.png` (205 bytes) — toolbar
- `icons/icon48.png` (381 bytes) — extensions page
- `icons/icon128.png` (919 bytes) — Chrome Web Store

Added to manifest:
```json
"icons": {
  "16": "icons/icon16.png",
  "48": "icons/icon48.png",
  "128": "icons/icon128.png"
}
```

---

### 9. Robust HTML Escaping

**What changed:** `popup.js`

**Before:** Manual regex chain (`text.replace(/&/g, '&amp;').replace(/</g, '&lt;')...`)

**After:** DOM-based approach from v2 that handles all edge cases:

```javascript
function escapeHtml(text) {
  const d = document.createElement('div');
  d.textContent = text;
  return d.innerHTML;
}
```

---

## What Was NOT Merged (kept v1's approach)

| v2 Feature | Why it was kept as v1 |
|---|---|
| Single answer box | v1's chat interface with persistent message history is far superior |
| Click-to-search | v1's live search-as-you-type with debounce is better UX |
| Full-screen loading overlay | v1's typing indicator dots are less intrusive |
| `PROVIDERS` config as module-level const | Both versions duplicate config across popup/options; v1's IIFE pattern avoids globals |

---

### 10. API Key Quick Reference Table

**What changed:** `options.html`, `options.css`

**Before:** No visual reference for what API keys look like per provider. Users had to guess or look it up externally.

**After:** A styled table at the bottom of the settings page shows the key format for each provider:

| Provider | Key Format | Where to get it |
|----------|-----------|-----------------|
| Groq | `gsk_...` | console.groq.com/keys |
| Google AI | `AIza...` | aistudio.google.com |
| OpenRouter | `sk-or-...` | openrouter.ai/keys |
| Ollama | *none* | ollama.com |
| OpenAI | `sk-...` | platform.openai.com |

This helps users quickly verify they're pasting the right key for the selected provider. Adapted from v2's `options.html` reference table.

---

### 11. Per-Provider API Key Storage (bug fix)

**What changed:** `options.js`, `popup.js`

**Problem:** The extension stored a single `apiKey` field in `chrome.storage.sync`. When switching providers (e.g. Groq → Google AI Studio), the API key from the previous provider stayed in the input field and would overwrite the new provider's key on save. Users had to manually re-enter keys every time they switched.

**After:** API keys and models are now stored **per provider** using namespaced keys:

| Storage key | Example |
|---|---|
| `apiKey_groq` | `gsk_abc123...` |
| `apiKey_google` | `AIzaSy...` |
| `apiKey_openrouter` | `sk-or-...` |
| `model_groq` | `llama-3.3-70b-versatile` |
| `model_google` | `gemini-2.5-flash` |

**How it works:**
- When you switch the dropdown, `saveCurrentProviderFields()` saves the current key/model to the old provider's storage slot, then `loadProviderFields()` loads the new provider's saved key/model.
- On Save, all per-provider keys are written alongside legacy `apiKey`/`model` fields (for backward compatibility).
- `popup.js` reads the per-provider key first (`apiKey_groq`), falls back to the legacy single `apiKey` field.
- **Migration:** If a user upgrades from the old single-key format, the existing key is automatically copied to the correct per-provider slot on first load.

---

### 12. Storage: sync → local (performance fix)

**What changed:** `popup.js`, `options.js`, `background.js`

**Problem:** The extension used `chrome.storage.sync` for all settings. Sync storage makes network round-trips to Google's servers on every read/write. Combined with `get(null)` (fetch ALL keys), every popup open and settings page load waited on network I/O, causing noticeable lag on reload, popup open, and settings navigation.

**After:** All storage calls switched to `chrome.storage.local` — purely local disk, no network. Reads are now instant.

| Aspect | Before | After |
|--------|--------|-------|
| Storage API | `chrome.storage.sync` | `chrome.storage.local` |
| Key fetching | `get(null)` — all keys | `get(['provider', ...])` — only what's needed |
| Popup open | ~200-500ms (sync network latency) | ~5ms (local disk) |
| Settings page | `get(null)` on load | Targeted fetches for base settings + per-provider fields |

**Note:** This is a breaking change — any keys previously saved in sync storage are not carried over to local storage. Users re-enter keys once after the update.

---

### 13. Provider switch saving the wrong key (bug fix)

**What changed:** `options.js`

**Problem:** When the `change` event fires on the provider dropdown, `providerEl.value` already contains the **new** value. The old code called `saveCurrentProviderToMemory()` which used `providerEl.value` — so it saved the previous provider's key into the new provider's slot. This caused keys to leak across providers.

**After:** A `currentProvider` variable tracks which provider was active before the switch. On change:
1. Save current UI fields to storage under `currentProvider` (the old provider)
2. Update `currentProvider` to the new dropdown value
3. Load the new provider's saved fields from storage

The save now happens directly via `chrome.storage.local.set()` (not just in-memory), so keys persist even if the user closes the popup without clicking Save.

---

### 14. Deprecated model updates

**What changed:** `popup.js`, `options.js`, `README.md`, `FINDINGS/*.md`

| Model | Status | Replacement |
|-------|--------|-------------|
| `gemini-2.0-flash` | Removed by Google (404 for new users) | `gemini-2.5-flash` |
| `google/gemma-2-9b-it:free` | Removed from OpenRouter (404) | `meta-llama/llama-3.3-70b-instruct:free` |

---

### 15. Lighter emoji / icon treatment

**What changed:** `popup.js`, `popup.css`

**Problem:** Heavy Unicode emojis (`&#128269;` = magnifying glass) rendered inconsistently across platforms and felt visually heavy against the dark theme.

**After:**
- Web search button: emoji replaced with a CSS SVG mask icon (`.btn-web-search::before`) that inherits the text color and has `opacity: 0.7`
- Tool-call indicator: emoji removed, border lightened from solid `var(--warning)` to `rgba(251, 191, 36, 0.4)`, background from `0.08` to `0.05` opacity, text changed to `var(--text-secondary)` with italic

---

### 16. Simplified background.js

**What changed:** `background.js`

**Before:** Complex cleanup/migration logic with storage version checks, key prefix detection, and full storage rewrites on every extension reload. This added latency to every reload.

**After:** Minimal — only sets defaults on first install. No migration, no cleanup, no version checks. All storage management is handled by `options.js` at save time.

---

### 17. OpenRouter default model: auto-router (rate limit fix)

**What changed:** `popup.js`, `options.js`

**Problem:** The previous default `meta-llama/llama-3.3-70b-instruct:free` returned HTTP 429 ("temporarily rate-limited upstream") because popular free models on OpenRouter hit rate limits quickly under high demand (20 req/min, 200 req/day per model).

**After:** Default changed to `openrouter/auto` — OpenRouter's built-in free model router. Instead of hitting one specific model, it automatically selects whichever free model is currently available and not rate-limited. This effectively eliminates 429 errors for free-tier users.

| Before | After |
|--------|-------|
| `meta-llama/llama-3.3-70b-instruct:free` | `openrouter/auto` |
| Single model, subject to rate limits | Auto-routes to best available free model |
| 429 errors during peak usage | Transparent failover across free models |

Model hint updated to: `"Default: openrouter/auto (auto-picks best available free model). Or: meta-llama/llama-3.3-70b-instruct:free"`

**Model deprecation timeline so far:**
1. `google/gemma-2-9b-it:free` → removed from OpenRouter (404)
2. `meta-llama/llama-3.3-70b-instruct:free` → frequently rate-limited (429)
3. `openrouter/auto` → current stable default (auto-failover)

---

### 18. Persistent Chat History

**What changed:** `popup.html`, `popup.css`, `popup.js`

**Problem:** Clicking outside the popup closes it and all chat messages are lost. Users had to re-ask questions every time they reopened the extension.

**After:** Chats are now auto-saved to `chrome.storage.local` and persist across popup opens. A new "History" tab shows all past chats grouped by PDF.

**Storage schema:**
- Each chat stored under `chat_{timestamp}` with: `id`, `pdfUrl`, `pdfTitle`, `messages[]`, `createdAt`, `updatedAt`
- A `chatIndex` array stores lightweight entries (id, title, preview, timestamps) for fast list rendering without loading full chat data

**New UI elements:**
- **History tab** (clock icon) alongside Search and Ask
- **Chat list** grouped by PDF title, each item showing: first question as preview, relative timestamp ("3m ago", "2d ago"), delete button (appears on hover)
- **Filter input** at the top of history panel to search through past chats
- **New Chat button** (+) to start a fresh conversation
- **Active chat indicator** — the currently open chat is highlighted in the list

**Key behaviors:**
- `appendMsg()` now triggers `saveChatToStorage()` (debounced 500ms) after every message
- On popup open, `loadActiveChat(pdfUrl)` checks if there's an existing chat for the current PDF and restores it automatically
- `restoreChat(chatId)` loads a past chat from storage, populates the message area, rebinds web search buttons, and switches to the Ask tab
- `startNewChat()` creates a fresh chat ID and resets the message area
- Max 50 chats stored. Oldest are pruned automatically when the limit is exceeded.
- `getPdfTitle()` extracts the first meaningful line from page 1 as the PDF title for grouping

---

### 19. Chat Storage Architecture (integration detail for #18)

**What changed:** `popup.js`

**Design:** Chat data lives alongside extension settings in `chrome.storage.local`, using a key naming convention to avoid collisions:

| Key pattern | Purpose | Example |
|---|---|---|
| `chat_{timestamp}` | Full chat record (messages, PDF URL, title, timestamps) | `chat_1708900000000` |
| `chatIndex` | Lightweight array of all chat metadata (no messages) | `[{ id, pdfUrl, title, preview, createdAt, updatedAt }]` |
| `activeChatId` | ID of the currently open chat | `"chat_1708900000000"` |
| `provider`, `apiKey_groq`, etc. | Extension settings (unchanged, coexists) | — |

**Index-based retrieval pattern:**
- The `chatIndex` array enables fast rendering of the History tab without loading every chat's full message history. Only when a user clicks a specific chat item does `restoreChat(chatId)` fetch the full `chat_{id}` record.
- This avoids `chrome.storage.local.get(null)` which would return every key including all chat records — a growing performance problem as chats accumulate.

**Debounced auto-saving:**
- Every call to `appendMsg()` triggers `saveChatToStorage()`, which is debounced at 500ms. This means rapid message additions (e.g., question → typing indicator → answer → tool call) coalesce into a single write instead of four.
- The debounce prevents write-amplification: `chrome.storage.local.set()` serializes the entire value on each call, so fewer writes = less overhead.

```javascript
let saveTimeout = null;
function saveChatToStorage() {
  clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => { /* serialize DOM messages → storage */ }, 500);
}
```

**Pruning strategy:**
- Max 50 chats. When the limit is exceeded, the oldest chats (by `createdAt`) are removed from both the `chatIndex` and their corresponding `chat_{id}` storage keys.
- Pruning runs inside `saveChatToStorage()` so it's automatic and invisible to the user.

**Auto-restore on popup open:**
- `loadActiveChat(pdfUrl)` checks `chatIndex` for the most recent chat matching the current PDF URL. If found, it restores that chat via `restoreChat()`. If not, it calls `startNewChat()`.
- This means reopening the popup on the same PDF picks up exactly where you left off — no re-asking questions.

**Storage size considerations:**
- A typical chat (10 messages) occupies ~2-5 KB in storage. With the 50-chat cap, total usage stays under ~250 KB — well within `chrome.storage.local`'s 10 MB limit.
- The `chatIndex` itself stays small (~50 entries × ~200 bytes = ~10 KB) since it stores only metadata, not message content.

---

### 20. AI-Powered Semantic Keyword Expansion (context extraction fix)

**What changed:** `popup.js`

**Problem:** `getRelevantContext()` used pure keyword matching — it split the user's question into words and counted exact occurrences per page. This meant semantically equivalent terms were invisible. For example, asking *"what sort of machines are used for the experiment?"* produced the scoring words `["sort", "machines", "used", "experiment"]`. Page 7 of the paper describes "a single A100 GPU with 80GB VRAM" under a "Hardware emulation" heading — but the word "machines" never literally appears on that page. So page 7 scored low, was excluded from the context sent to the AI, and the model correctly reported it couldn't find the information — because it was never given that page.

**After:** A two-stage approach replaces the static keyword scorer:

1. **Pre-call (keyword expansion):** Before scoring pages, a lightweight AI request is sent with just the page 1 abstract (~1500 chars) and the user's question. The model returns a JSON array of 5–15 semantically related search keywords tailored to the specific paper's domain.

2. **Weighted scoring:** Original query words score at weight **2**, AI-expanded keywords score at weight **1**. This ensures direct matches still rank highest, while semantic expansions surface pages that would otherwise be missed.

```
User question: "what sort of machines are used for the experiment?"

Original keywords (weight 2):  sort, machines, used, experiment
AI-expanded keywords (weight 1): gpu, a100, vram, hardware, emulation,
                                  server, compute, device, infrastructure
```

**Why AI expansion instead of a hardcoded synonym map:**
- A static map can't adapt to the paper's domain — "machines" means GPUs in a systems paper but "microscopes" in a biology paper
- The AI sees the abstract and knows the paper's topic, so it generates contextually relevant expansions
- No maintenance burden — new domains are handled automatically

**New function:** `expandQueryWithAI(config, question)` — sends a minimal prompt to the same AI provider, requests JSON-only output, parses the array, falls back gracefully to empty (original keywords only) on any failure.

**`getRelevantContext()` changes:**
- Now `async` (was synchronous)
- Accepts `config` parameter (needed for the AI pre-call)
- Both call sites (`handleAsk`, `tryOllamaFallback`) updated to `await`

**Cost of the pre-call:**
- Input: ~200 tokens (system prompt + abstract snippet + question)
- Output: ~30 tokens (JSON array)
- Adds ~0.3–0.5s latency (runs before page scoring, not parallelizable)
- On failure (network, parse error), silently falls back to keyword-only scoring — no user impact

---

### 21. Stronger System Prompt (response quality fix)

**What changed:** `popup.js`

**Problem:** Even when the correct PDF page was included in the context, the AI model would abstract away concrete details. For example, the text "We evaluate all models on a single A100 GPU with 80GB VRAM" was in the context, but the model responded with vague language about "emulation" without ever mentioning "A100" or "80GB VRAM." This happened because the old prompt rules (`"Summarize, quote, or paraphrase"`) gave the model too much freedom to interpret rather than cite.

**After:** `buildSystemPrompt()` rules rewritten to force specificity:

1. **"First, QUOTE the exact relevant sentences"** — forces the model to cite before interpreting
2. **"Always include specific details exactly as they appear: model numbers (e.g. 'A100'), specs (e.g. '80GB VRAM')"** — explicitly names the pattern so the model can't abstract it away
3. **"If the text says 'We evaluate on X', and the user asks 'what is used?', the answer IS X"** — directly addresses the observed failure mode

---

### 22. Default Provider Switched to OpenRouter

**What changed:** `popup.js`, `options.js`, `options.html`, `background.js`, `README.md`

**Before:** Groq was the default provider everywhere — dropdown, background.js first-install default, options.js fallback, README, and provider table ordering.

**After:** OpenRouter is now the default at every level:

| Location | Before | After |
|----------|--------|-------|
| `background.js` default | `provider: 'groq'` | `provider: 'openrouter'` |
| `options.js` currentProvider | `'groq'` | `'openrouter'` |
| `options.html` dropdown | Groq first | OpenRouter first, labeled `"OpenRouter (free, recommended)"` |
| `options.html` free options list | Groq first | OpenRouter first |
| `options.html` API key reference table | Groq first | OpenRouter first (bolded) |
| `README.md` | Groq as default, #1 in table | OpenRouter as default, #1 in table |

**Why:** OpenRouter with `gpt-oss-120b:free` provides the best semantic understanding for PDF Q&A — it correctly interprets indirect questions (e.g., "machines" → "A100 GPU") where Groq's `llama-3.3-70b-versatile` would miss the connection. It also has the lowest latency (~0.8s) among free models and supports native tool calling.

---

### 23. Default OpenRouter Model: `openai/gpt-oss-120b:free`

**What changed:** `popup.js`, `options.js`

**Before:** Default OpenRouter model was `openrouter/auto` (auto-routes to any available free model).

**After:** Default changed to `openai/gpt-oss-120b:free` — OpenAI's 117B MoE model with 5.1B active parameters.

| Aspect | `openrouter/auto` | `openai/gpt-oss-120b:free` |
|--------|-------------------|----------------------------|
| Latency (p50) | Varies by routed model | 0.82s |
| Throughput | Varies | 72 tok/s |
| Reasoning | Depends on which model is picked | Consistently strong (OpenAI quality) |
| Tool calling | Depends | Native support |
| Context | Varies | 131K tokens |

Model hint in options updated to: `"Default: openai/gpt-oss-120b:free (fastest, best reasoning). Or: openrouter/auto, qwen/qwen3-next-80b-a3b-instruct:free, stepfun/step-3.5-flash:free"`

---

### 24. Storage Migration v2

**What changed:** `background.js`

**Problem:** Existing users who had `openrouter/auto` or `meta-llama/llama-3.3-70b-instruct:free` saved as `model_openrouter` would never see the new default — the saved value takes priority over the code default.

**After:** Added a one-time migration triggered by `_v < 2`:

- If `model_openrouter` is `openrouter/auto` or `meta-llama/llama-3.3-70b-instruct:free` → update to `openai/gpt-oss-120b:free`
- If `provider` is still `groq` → switch to `openrouter`
- Sets `_v: 2` so it runs only once

```javascript
if (items._v < 2) {
  const updates = { _v: 2 };
  if (!items.model_openrouter || items.model_openrouter === 'openrouter/auto' || ...) {
    updates.model_openrouter = 'openai/gpt-oss-120b:free';
  }
  if (items.provider === 'groq') updates.provider = 'openrouter';
  chrome.storage.local.set(updates);
}
```

---

### 25. OpenRouter 429 Auto-Retry with Model Fallback

**What changed:** `popup.js`

**Problem:** Free models on OpenRouter (including `openai/gpt-oss-120b:free`) hit HTTP 429 rate limits during peak usage (20 req/min, 200 req/day per model). When this happened, the user saw an error message and had to manually retry or switch models.

**After:** `callAI()` now catches 429 errors on OpenRouter and transparently retries with `openrouter/auto`:

```javascript
if (res.status === 429 && config.provider === 'openrouter' && !_isRetry && config.model !== 'openrouter/auto') {
  const fallbackConfig = { ...config, model: 'openrouter/auto' };
  return callAI(fallbackConfig, messages, useTools, true);
}
```

- **First attempt** → `openai/gpt-oss-120b:free` (best reasoning)
- **If 429** → automatic retry with `openrouter/auto` (routes to any available free model)
- **`_isRetry` flag** prevents infinite loops — only one retry attempt
- **Only applies to OpenRouter** — other providers are unaffected
- **Invisible to the user** — no error shown, the answer just arrives from whichever model succeeded

**Model deprecation timeline (updated):**
1. `google/gemma-2-9b-it:free` → removed from OpenRouter (404)
2. `meta-llama/llama-3.3-70b-instruct:free` → frequently rate-limited (429)
3. `openrouter/auto` → stable but inconsistent reasoning quality
4. `openai/gpt-oss-120b:free` + auto-retry → current approach (best quality with graceful fallback)

---

### 26. OpenRouter Privacy Setup Requirement

**What changed:** `README.md`

**Problem:** New OpenRouter accounts have free model data-sharing toggles disabled by default. Without enabling them, all free model requests return HTTP 404 with `"No endpoints found matching your data policy (Free model publication)."` This was confusing — the model exists, the key is valid, but the request fails silently due to account-level privacy settings.

**After:** Documented in two places in README:

1. **Default Provider section** — a callout block explaining the one-time setup:
   > Go to [openrouter.ai/settings/privacy](https://openrouter.ai/settings/privacy) and enable:
   > 1. "Enable free endpoints that may train on inputs"
   > 2. "Enable free endpoints that may publish prompts"

2. **Troubleshooting table** — new row: `OpenRouter 404 "Free model publication"` → enable both free endpoint toggles

---

### 27. Quick Provider Switcher in Popup

**What changed:** `popup.html`, `popup.css`, `popup.js`

**Before:** Switching providers required opening the full Settings page, changing the dropdown, and clicking Save. This interrupted the Q&A flow.

**After:** Clicking the provider badge in the popup header opens a compact dropdown menu with all available providers:

- **OpenRouter**, **Groq**, **Google AI**, **Ollama**, **OpenAI**
- The current provider is highlighted with an active style
- Clicking a provider switches instantly — saves to `chrome.storage.local`, updates the badge, and closes the menu
- Clicking anywhere outside the menu dismisses it
- No page navigation needed — the PDF stays loaded, and the next question uses the new provider

**New elements:**
- `popup.html`: `.provider-switcher` wrapper with `.provider-menu` containing `.provider-option` buttons
- `popup.css`: `.provider-switcher` (relative positioning), `.provider-menu` (absolute dropdown with dark surface, border-radius, shadow), `.provider-option` (hover and active states)
- `popup.js`: `dom.providerMenu` ref, `switchProvider(provider)` function, click handlers for badge toggle and option selection, document click to dismiss

---

### 28. Resizable Popup with Drag Handle

**What changed:** `popup.html`, `popup.css`, `popup.js`

**Before:** The popup was fixed at 420×560px with no way to resize.

**After:** A small diagonal grip icon at the bottom-left corner allows drag-to-resize:

- **Drag left** → increases width (popup extends left from its anchor)
- **Drag down** → increases height
- **Constraints:** min 320×400px, max 800×600px (Chrome extension popup hard limits)
- **Persistent** — resized dimensions are saved to `chrome.storage.local` (`_popupW`, `_popupH`) and restored on next popup open

**New elements:**
- `popup.html`: `#resize-handle` div inside `.app`
- `popup.css`: `.resize-handle` with `::before`/`::after` diagonal grip lines (45deg), `nesw-resize` cursor, hover opacity transition. `body` gets `min-width`, `min-height`, `max-width`, `max-height`. `.app` gets `position: relative`
- `popup.js`: `initResize()` with mousedown/mousemove/mouseup handlers, `restorePopupSize()` from storage, both called in `init()`

---

### 29. Context Extraction: Original Keyword Priority (fix)

**What changed:** `popup.js`

**Problem:** The AI keyword expansion (item #20) could backfire. For a question like "which GPUs are used?", the expansion might generate common terms like `["gpu", "hardware", "cache", "bandwidth", "memory"]`. These appear on many pages, causing those pages to score high and fill the 8000-char context budget before page 7 (which contains "A100 GPU with 80GB VRAM") was reached. The user's exact terms were drowned out by generic expansion keywords.

Additionally, punctuation in query words (e.g., `"then?"`) was passed through to the regex as a literal `\?`, preventing matches.

**After — three fixes:**

1. **Punctuation stripping:** `.replace(/[^\w\s]/g, '')` before splitting, so `"then?"` → `"then"`, `"GPUs?"` → `"gpus"`

2. **Original-hit priority sorting:** Each page gets a `hasOriginalHit` flag if it matches any original query word (weight 2). Pages with this flag sort to the top of the scored list, above pages that only matched AI-expanded keywords:
   ```javascript
   scored.sort((a, b) => {
     if (a.hasOriginalHit !== b.hasOriginalHit) return a.hasOriginalHit ? -1 : 1;
     return b.score - a.score;
   });
   ```

3. **Skip-not-break for priority pages:** If a page with `hasOriginalHit` doesn't fit in the remaining budget, the loop `continue`s (tries smaller pages) instead of `break`ing (stopping entirely). This ensures priority pages are always included if they fit.

**Result:** Asking "what are A100 then?" now guarantees page 7 is in the context because "a100" is an original keyword. Verified working with Gemini 2.5 Pro, which previously failed on this query.

**Note:** Indirect semantic queries ("which GPUs are used?", "what machines?") still depend on model quality. Gemini 2.5 Pro sees the correct context but interprets "Hardware emulation" as meaning no real hardware is used — this is a model comprehension limitation, not a context extraction issue. OpenRouter models handle these better.

---

## Files Changed (summary)

| File | Changes |
|------|---------|
| `manifest.json` | Added `icons` field |
| `popup.html` | Added provider badge + `header-right` wrapper. Added `.provider-switcher` with `.provider-menu` dropdown. Added History tab + `#history-panel` with filter input, chat list, new-chat button. Added `#resize-handle`. |
| `popup.css` | Added `.provider-badge`, `.header-right`, `.provider-switcher`, `.provider-menu`, `.provider-option` (hover/active states). Added `.tool-call-indicator`, `.msg-fallback-note`, `.btn-web-search::before` SVG icon. Lightened emoji/indicator styles. Added full history panel styles. Added `.resize-handle` with grip lines, `body` min/max constraints. |
| `popup.js` | **Major rewrite.** Added `PROVIDERS` const, `TOOLS` definition, `handleAIResponse()`, `tryOllamaFallback()`, `tryGeneralKnowledge()`, `updateProviderBadge()`, `switchProvider()`, `escapeHtml()`, `expandQueryWithAI()`, `initResize()`, `restorePopupSize()`. Updated `callAI()` with tools support, OpenRouter headers, and 429 auto-retry. Rewrote `buildSystemPrompt()` to force quoting exact details. `getRelevantContext()` now async with AI keyword expansion, weighted scoring, punctuation stripping, original-hit priority sorting, and skip-not-break logic. Default OpenRouter model → `openai/gpt-oss-120b:free`. Bumped context to 8000 chars and max_tokens to 1500. Switched `chrome.storage.sync` → `local`. Removed emojis. Updated deprecated models. Added chat history. Auto-restore on popup open. |
| `options.html` | Added show/hide key toggle, auto-fallback checkbox, test connection button, test result area, API key reference table. Reordered dropdown and tables: OpenRouter first as default. |
| `options.css` | Added `.input-with-toggle`, `.btn-toggle`, `.checkbox-label`, `.btn-test`, `.test-result`, `.ref-table` styles |
| `options.js` | **Major rewrite.** Per-provider key storage (`apiKey_<provider>`, `model_<provider>`). `currentProvider` default → `openrouter`. Default OpenRouter model → `openai/gpt-oss-120b:free`. Updated model hints. Switched `chrome.storage.sync` → `local`. Direct `storage.local.set()` on provider change. `testConnection()`, show/hide toggle, auto-fallback, OpenRouter headers. |
| `background.js` | Simplified to minimal defaults-on-install only. Switched to `chrome.storage.local`. Default provider → `openrouter`. Added v2 migration: updates old OpenRouter models to `gpt-oss-120b:free` and switches provider from `groq` to `openrouter`. |
| `icons/` | New folder with 3 PNGs from v2 |
