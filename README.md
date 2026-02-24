# PDF Q&A — Chrome Extension

![PDF Q&A Teaser](icons/teaser.png)

A Chrome extension that lets you **search through PDF documents** and **ask AI-powered questions** about their content. If the answer isn't in the PDF, it falls back to the AI's general knowledge or a Google web search.

## Features

- **PDF Text Extraction** — Extracts text from any PDF open in your browser using pdf.js
- **Full-Text Search** — Instant keyword search with highlighted results and page numbers
- **AI Q&A** — Ask natural language questions about the PDF content
- **Smart Context** — Automatically selects the most relevant PDF pages for each question
- **Web Fallback** — When the answer isn't in the PDF, the AI uses general knowledge or you can Google it
- **Multi-Provider** — Supports Groq, Google AI Studio, OpenRouter, Ollama, OpenAI, or any OpenAI-compatible API

## Setup

### 1. Download pdf.js

```bash
cd PDF_QNA
./setup.sh
```

This downloads `pdf.js` into the `lib/` folder. Requires `curl`.

### 2. Load the Extension

1. Open `chrome://extensions` in Chrome
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select the `PDF_QNA` folder

### 3. Configure AI Provider

1. Click the extension icon → gear icon (⚙) → **Settings**
2. Select your AI provider from the dropdown
3. Enter your API key (if required)
4. Click **Save Settings**

## Default Provider & Model

| Setting | Value |
|---------|-------|
| **Default provider** | **OpenRouter** (free, best reasoning) |
| **Default model** | `openai/gpt-oss-120b:free` |
| **Fallback behaviour** | If answer not in PDF → AI general knowledge → Google search |

OpenRouter is the default because `gpt-oss-120b` offers the **best semantic understanding** (reads between the lines of your questions), **lowest latency** (~0.8s), and native tool calling — all for free. You only need to sign up and paste an API key.

> **Important — OpenRouter privacy setup (one-time):** After creating your OpenRouter account, go to [openrouter.ai/settings/privacy](https://openrouter.ai/settings/privacy) and enable these two toggles:
> 1. **"Enable free endpoints that may train on inputs"**
> 2. **"Enable free endpoints that may publish prompts"**
>
> Without these, OpenRouter blocks all free model requests with a 404 error.

## Supported Providers (in recommended order)

| # | Provider | Cost | API Key | Internet | Best For |
|---|----------|------|---------|----------|----------|
| 1 | **OpenRouter** | Free models | Required | Yes | Best reasoning & semantic understanding — default choice |
| 2 | **Groq** | Free | Required | Yes | Fastest inference speed |
| 3 | **Google AI Studio** | Free | Required | Yes | Best model quality (Gemini) |
| 4 | **OpenAI** | Paid | Required | Yes | GPT-4o / GPT-3.5 if you already have a key |
| 5 | **Custom Endpoint** | Varies | Varies | Yes | Together AI, Fireworks, Deepseek, etc. |
| 6 | **Ollama** | Free | Not needed | **No** | Offline / privacy / no internet |

> **Ollama** is listed last because it requires local installation, uses your machine's resources (RAM/GPU), and is best suited for offline use or when you need full data privacy. Use it when you don't have internet or don't want any data leaving your machine.

## How to Switch Between Providers

Switching providers takes about 30 seconds. You can switch as often as you like — your PDF stays loaded.

### Step-by-step

1. **Open Settings** — Click the extension icon → click the ⚙ gear icon (top-right)
2. **Change the dropdown** — Select a new provider from the "AI Provider" dropdown
3. **Update the API key** — Paste the API key for the new provider (hints and links shown below the field)
4. **Model auto-fills** — The default model for that provider auto-fills. Change it if you want a different model.
5. **Click Save Settings** — Done. Go back to the popup and ask your question.

### Switching examples

#### OpenRouter → Groq
1. Settings → Provider: **Groq (free tier)**
2. Get a key at [console.groq.com/keys](https://console.groq.com/keys)
3. Paste the key → model auto-fills to `llama-3.3-70b-versatile` → Save

#### OpenRouter → Google AI Studio
1. Settings → Provider: **Google AI Studio (free tier)**
2. Get a key at [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)
3. Paste the key → model auto-fills to `gemini-2.5-flash` → Save

#### Any cloud provider → Ollama (offline)
1. Install Ollama: `curl -fsSL https://ollama.com/install.sh | sh`
2. Pull a model: `ollama pull llama3`
3. Settings → Provider: **Ollama (local, free)** → leave API key blank → Save
4. No internet needed from this point

#### Ollama → OpenRouter (back to cloud)
1. Settings → Provider: **OpenRouter (free, recommended)**
2. Paste your OpenRouter API key → Save
3. That's it — Ollama can keep running in the background, it won't interfere

### Quick reference: what to paste where

| Provider | API Key format | Where to get it |
|----------|---------------|-----------------|
| **OpenRouter** | `sk-or-...` | [openrouter.ai/keys](https://openrouter.ai/keys) |
| Groq | `gsk_...` | [console.groq.com/keys](https://console.groq.com/keys) |
| Google AI Studio | `AIza...` | [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey) |
| Ollama | *(none)* | [ollama.com](https://ollama.com) — install locally |
| OpenAI | `sk-...` | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) |

## Usage

1. Open any PDF in Chrome (navigate to a `.pdf` URL)
2. Click the **PDF Q&A** extension icon
3. The PDF is automatically detected and loaded
4. **Search tab** — Type keywords to find text in the PDF
5. **Ask tab** — Type a question in natural language

### Manual PDF Loading

If the PDF isn't auto-detected, paste the PDF URL into the URL bar at the top and click **Load**.

### Web Search Fallback

When the AI determines the answer isn't in the PDF:
- It automatically provides an answer from general knowledge
- A **Search Google** button appears to open a web search

## File Structure

```
PDF_QNA/
├── manifest.json       Chrome extension manifest (MV3)
├── popup.html          Main popup UI
├── popup.css           Popup styles (dark theme)
├── popup.js            Core logic: PDF parsing, search, AI Q&A
├── background.js       Service worker
├── options.html        Settings page
├── options.css         Settings styles
├── options.js          Settings logic
├── setup.sh            Downloads pdf.js library
├── lib/
│   ├── pdf.min.js           (downloaded by setup.sh)
│   └── pdf.worker.min.js   (downloaded by setup.sh)
├── FINDINGS/           Research docs on providers & setup
│   ├── free-providers-comparison.md
│   ├── provider-setup-guides.md
│   ├── architecture-and-decisions.md
│   ├── v1-vs-v2-comparison.md
│   └── merge-changelog.md
└── README.md
```

## Troubleshooting

| Problem | Solution |
|---------|----------|
| "pdf.js not found" | Run `./setup.sh` to download the library |
| "Failed to load PDF" | Check that the URL is accessible and points to a valid PDF |
| API errors | Verify your API key and endpoint in Settings |
| OpenRouter 404 "Free model publication" | Go to [openrouter.ai/settings/privacy](https://openrouter.ai/settings/privacy) → enable both free endpoint toggles |
| Local `file://` PDFs | Go to `chrome://extensions` → PDF Q&A → enable "Allow access to file URLs" |
| Ollama not connecting | Make sure Ollama is running: `ollama serve` |
| Slow responses | Try switching to OpenRouter `gpt-oss-120b:free` (fastest) or Groq |

## Further Reading

See the [`FINDINGS/`](./FINDINGS/) folder for detailed research on:
- [Free provider comparison](./FINDINGS/free-providers-comparison.md) — cost, limits, model quality
- [Provider setup guides](./FINDINGS/provider-setup-guides.md) — step-by-step for each provider
- [Architecture & decisions](./FINDINGS/architecture-and-decisions.md) — why we built it this way
- [v1 vs v2 comparison](./FINDINGS/v1-vs-v2-comparison.md) — PDF_QNA vs PDF_QNAv2 feature comparison
- [Merge changelog](./FINDINGS/merge-changelog.md) — merged features, bug fixes, and migration notes
