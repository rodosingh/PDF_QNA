# PDF Q&A v1 vs v2 — Head-to-Head Comparison

> v1 built with Cursor Agent (this repo), v2 built with Claude Code (`PDF_QNAv2/`).
> Both share the same pdf.js fix (v3.11.174 UMD builds).

---

## Quick Verdict

| Dimension | Winner | Why |
|-----------|--------|-----|
| **UI/UX polish** | v1 | Gradient header, chat bubbles, typing indicator, animated messages, custom scrollbars |
| **AI tool calling** | v2 | Proper OpenAI `tools` API — AI decides when to search the web |
| **Auto-fallback to Ollama** | v2 | If cloud fails, automatically retries with local Ollama |
| **Test Connection** | v2 | Options page lets you verify the API key works before saving |
| **Search UX** | v1 | Live search as-you-type (debounced) vs v2's click-to-search |
| **Chat experience** | v1 | Multi-turn chat with message bubbles vs v2's single answer box |
| **Context window** | v2 | 8000 chars vs v1's 6000 chars — more PDF context per question |
| **Provider badge** | v2 | Shows active provider in popup header |
| **Extension icons** | v2 | Includes 16/48/128px PNG icons |
| **OpenRouter compliance** | v2 | Sends required `HTTP-Referer` and `X-Title` headers |
| **Code structure** | Tie | Both clean; v1 uses IIFE, v2 uses module-level globals |
| **Documentation** | v1 | More thorough README, richer FINDINGS docs |

---

## Detailed Category Breakdown

### 1. UI / Visual Design

#### v1 — Superior

```
┌─────────────────────────────────┐
│ [SVG icon] PDF Q&A          [⚙] │ ← Gradient header, SVG logo
│ ● Loaded — 12 pages             │ ← Animated status dot
├─────────────────────────────────┤
│ [URL input............] [Load]  │
│ ┌─Search──┬──Ask──┐             │ ← Tabbed with icons
│ │                               │
│ │ ┌─ User ─────────────────┐    │ ← Chat bubbles (purple)
│ │ │ What is this about?    │    │
│ │ └────────────────────────┘    │
│ │ ┌─ Assistant ────────────┐    │ ← Chat bubbles (dark)
│ │ │ This document is...    │    │    with typing indicator
│ │ │ Source: PDF Context     │    │ ← Source attribution
│ │ │ [🔍 Search Google]     │    │
│ │ └────────────────────────┘    │
│ │                               │
│ ├───────────────────────────────┤
│ │ [Ask a question...     ] [▶]  │
│ └───────────────────────────────┘
└─────────────────────────────────┘
```

- CSS variables for consistent theming (13 design tokens)
- Gradient text on logo (`linear-gradient(135deg, #6c63ff, #00d4ff)`)
- SVG icons (no image files needed)
- Animated typing indicator (3 bouncing dots)
- Message fade-in animation (`@keyframes fadeIn`)
- Pulsing status dot for loading state
- Custom scrollbar styling
- Popup dimensions: `420×560px`
- More refined spacing and typography

#### v2 — Functional

```
┌─────────────────────────────────┐
│ PDF Q&A   [Groq]           [⚙] │ ← Provider badge (nice touch)
├─────────────────────────────────┤
│ [URL input............] [Load]  │
│ ✓ Loaded 12 pages (54,321 ch.) │ ← Character count (useful)
│ ┌─Search──┬──Ask AI──┐         │
│ │                               │
│ │ [Answer box - single output] │ ← Static answer box, no chat
│ │                               │
│ │ ☑ Enable web search fallback │ ← Toggle for tool use
│ │ [Ask]                         │
│ └───────────────────────────────┘
│ ┌─ Loading Overlay ─────────┐   │ ← Full-screen spinner
│ │       ◌ Thinking...       │   │
│ └───────────────────────────┘   │
└─────────────────────────────────┘
```

- Clean dark theme with red accent (`#e94560`)
- Provider badge in header (shows active provider — **unique to v2**)
- Full-screen loading overlay with spinner
- Character count shown after PDF load (helpful)
- Less animated, more static
- Popup: `420px` wide, `500px` min-height

**Winner: v1** — The chat interface with typing indicators, message bubbles, fade-in animations, and gradient accents creates a noticeably more polished experience. v2's provider badge is a nice touch though.

---

### 2. AI Integration Architecture

#### v2 — Superior (Tool Calling)

v2 uses the OpenAI **function calling / tools API**. This is a fundamentally better architecture:

```javascript
// v2 — AI decides when to search the web
const TOOLS = [{
  type: 'function',
  function: {
    name: 'web_search',
    description: 'Search the web when answer not in PDF...',
    parameters: {
      properties: { query: { type: 'string' } },
      required: ['query']
    }
  }
}];

// Sent in API request
body.tools = TOOLS;
body.tool_choice = 'auto';
```

The AI model itself decides whether the answer is in the PDF or needs a web search. This is more reliable than v1's string-matching heuristic.

#### v1 — Heuristic Detection

```javascript
// v1 — string matching on the response text
const notInPDF =
  answer.toLowerCase().includes("not found in the pdf") ||
  answer.toLowerCase().includes("does not contain") ||
  answer.toLowerCase().includes("no information about") ||
  answer.toLowerCase().includes("not available in");
```

This is fragile. If the AI phrases it differently (e.g., "The PDF doesn't discuss this topic"), the fallback won't trigger.

**Winner: v2** — Tool calling is the proper, production-grade approach. The AI uses structured output to signal "I need web search" rather than relying on text pattern matching. However, not all providers support tool calling equally (Ollama and some free models have limited support), so v1's approach is more universally compatible.

---

### 3. Fallback & Resilience

#### v2 — Superior (Auto-Ollama Fallback)

```javascript
// v2 — if cloud provider fails, try Ollama automatically
if (settings.autoFallback && settings.provider !== 'ollama') {
  setStatus('Cloud provider failed. Trying Ollama...', 'warning');
  const fallbackResponse = await callLLM(messages, false, 'ollama');
  displayAnswer(fallbackResponse.choices[0].message.content);
}
```

This is a smart design: if you have Ollama running locally, losing internet or hitting a rate limit doesn't kill the experience. The extension automatically falls back to local inference.

v2 also has a UI checkbox (`autoFallback`) in settings to enable/disable this.

#### v1 — Two-Phase Fallback

```javascript
// v1 — if answer not in PDF, retry with general knowledge
if (notInPDF) {
  await tryWebAnswer(config, question);
}
// Plus a "Search Google" button
```

v1's fallback is about content (PDF → general knowledge → Google), not about provider resilience. If the API itself is down, v1 just shows an error.

**Winner: v2** — Provider-level fallback (cloud → Ollama) is a real resilience feature. v1 only has content-level fallback.

---

### 4. Search Experience

#### v1 — Superior (Live Search)

```javascript
// v1 — debounced live search, triggers as you type
dom.searchInput.addEventListener('input', debounce(() => {
  searchPDF(dom.searchInput.value.trim());
}, 250));
```

- Searches on every keystroke (debounced 250ms)
- Regex-based matching with ±60 char context snippets
- Shows up to **100 results**
- Match count displayed (`"47 matches"`)

#### v2 — Click-to-Search

```javascript
// v2 — requires clicking button or pressing Enter
elements.searchBtn.addEventListener('click', performSearch);
```

- Must press Enter or click button
- Sentence-level results (splits on `.!?`)
- Limited to **20 results**
- No match count

**Winner: v1** — Live search with a match counter is a much better UX. v2's sentence-level splitting is an interesting approach but can miss partial matches or produce very long result items.

---

### 5. Chat vs Single-Answer

#### v1 — Chat Interface

```javascript
// v1 — persistent message history in the UI
function appendMsg(role, html, opts) {
  // Creates message bubbles that persist
  // User messages (purple), assistant messages (dark)
  // Source labels, Google search buttons
}
```

- Multi-turn conversation visible (ask follow-ups, all stay on screen)
- Visual distinction between user/assistant messages
- Typing indicator while AI thinks
- Source attribution on each answer

#### v2 — Single Answer Box

```javascript
// v2 — replaces answer content each time
elements.answer.innerHTML = '';
// ... later ...
displayAnswer(message.content);
```

- Answer box is overwritten on each question
- No conversation history visible
- Loading overlay blocks the entire UI during processing

**Winner: v1** — Chat-style with persistent messages is far better for Q&A. You can see your previous questions and answers, compare, and follow up naturally.

---

### 6. Options / Settings Page

#### v2 — Superior

| Feature | v1 | v2 |
|---------|----|----|
| Provider dropdown | ✓ | ✓ |
| API key input | ✓ | ✓ |
| Show/hide API key toggle | ✗ | ✓ |
| **Test Connection button** | ✗ | **✓** |
| **Auto-fallback checkbox** | ✗ | **✓** |
| Model hints per provider | ✓ | ✓ |
| Provider-specific tips | ✓ | ✓ (with HTML links) |
| Form validation | Basic | Better (required fields) |

The **Test Connection** button is a standout feature. It sends a tiny test message to the API and shows whether it worked:

```javascript
// v2 — test before committing
const body = {
  model: model,
  messages: [{ role: 'user', content: 'Hello! Reply with just "OK"...' }],
  max_tokens: 10,
};
```

This prevents the frustrating experience of configuring, saving, going back to the popup, asking a question, and THEN finding out the API key is wrong.

**Winner: v2** — Test Connection is a killer feature. Show/hide key toggle and auto-fallback checkbox are also nice additions.

---

### 7. Provider Handling

| Feature | v1 | v2 |
|---------|----|----|
| OpenRouter `HTTP-Referer` header | ✗ | ✓ |
| OpenRouter `X-Title` header | ✗ | ✓ |
| Provider config as constants | Settings-only | `PROVIDERS` object |
| Provider override for fallback | ✗ | ✓ (`providerOverride` param) |
| OpenAI default model | `gpt-3.5-turbo` | `gpt-4o-mini` |

**Winner: v2** — The OpenRouter headers are actually required by OpenRouter's ToS. Missing them in v1 could cause issues. The `PROVIDERS` config object is also cleaner than v1's duplicate preset definitions across popup.js and options.js.

---

### 8. Context Selection (Relevance Scoring)

| Aspect | v1 | v2 |
|--------|----|----|
| Max context | 6,000 chars | 8,000 chars |
| Scoring method | Word frequency (regex count) | Word presence (boolean) |
| Fallback | First 6000 chars of full text | First 3 pages |
| max_tokens in API | 1024 | 1500 |

v1's scoring is slightly more nuanced (counts occurrences, not just presence):

```javascript
// v1 — counts how many times each word appears
const matches = lower.match(new RegExp(escapeRegex(word), 'g'));
if (matches) score += matches.length;
```

```javascript
// v2 — binary: word present or not
const score = questionWords.reduce((sum, word) => {
  return sum + (lowerText.includes(word) ? 1 : 0);
}, 0);
```

**Winner: Tie** — v2 sends more context (8000 vs 6000) which helps with complex questions. v1 has better relevance scoring. Both work well enough in practice.

---

### 9. Code Quality & Structure

| Aspect | v1 | v2 |
|--------|----|----|
| Encapsulation | IIFE wrapper | Global scope |
| DOM caching | `$()` shorthand | `cacheElements()` |
| Async style | Callbacks + Promises | Modern async/await throughout |
| Error handling | try/catch in handlers | try/catch + fallback chain |
| Provider duplication | Presets defined in both popup.js and options.js | `PROVIDERS` const in both (also duplicated) |
| HTML escaping | Manual string replace | `document.createElement('div')` approach |

v2's HTML escaping is more robust:
```javascript
// v2 — DOM-based, handles all edge cases
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
```

Both duplicate the PROVIDERS config across popup.js and options.js (could be extracted to a shared module).

**Winner: Tie** — Both are clean, readable code. v1's IIFE is slightly better practice (no global leaks), v2's async/await is cleaner.

---

## Summary Scorecard

| Category | v1 | v2 | Notes |
|----------|:---:|:---:|-------|
| UI/Visual polish | **★★★** | ★★ | v1's chat UI, animations, gradients |
| AI architecture | ★★ | **★★★** | v2's tool calling is the right approach |
| Fallback resilience | ★ | **★★★** | v2's auto-Ollama fallback is great |
| Search UX | **★★★** | ★★ | v1's live search + match count |
| Chat experience | **★★★** | ★ | v1's persistent message history |
| Settings page | ★★ | **★★★** | v2's Test Connection + auto-fallback |
| Provider handling | ★★ | **★★★** | v2's OpenRouter headers, cleaner config |
| Documentation | **★★★** | ★★ | v1's README and FINDINGS are richer |
| Extension completeness | ★★ | **★★★** | v2 includes icons |

**Overall: Both are strong, but serve different priorities.**

- **v1** is the better **user experience** — the chat interface, live search, and visual polish make it feel like a finished product.
- **v2** is the better **architecture** — tool calling, auto-fallback, test connection, and proper OpenRouter headers make it more robust and production-ready under the hood.

---

## The Ideal Extension

The best version would combine:
- v1's **chat UI** with message bubbles, typing indicator, and animations
- v1's **live search** with match counter
- v2's **tool calling** for web search fallback (instead of string matching)
- v2's **auto-Ollama fallback** when cloud is down
- v2's **Test Connection** button in settings
- v2's **OpenRouter headers** and cleaner provider config
- v2's **extension icons**
- v1's **richer documentation**
