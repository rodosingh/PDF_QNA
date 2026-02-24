# Provider Setup Guides

> Step-by-step instructions for setting up each AI provider with the PDF Q&A extension.

---

## 1. Groq Setup (Default — Recommended)

**Time:** ~2 minutes | **Cost:** Free | **Requires:** Internet

### Steps

1. Go to [console.groq.com](https://console.groq.com)
2. Sign up with Google, GitHub, or email
3. Navigate to **API Keys** in the left sidebar
4. Click **Create API Key**
5. Give it a name (e.g., "PDF QA") and click **Submit**
6. Copy the key (starts with `gsk_...`) — you won't see it again
7. In the extension: click ⚙ → **Settings**
8. Provider: **Groq (free tier)**
9. Paste the API key
10. Model will auto-fill to `llama-3.3-70b-versatile`
11. Click **Save Settings**

### Changing the model

Other free Groq models you can type into the Model field:
- `gemma2-9b-it` — faster, lighter
- `mixtral-8x7b-32768` — 32K context window (good for large PDFs)
- `llama-3.1-8b-instant` — fastest response times

### Verifying it works

1. Open any PDF in Chrome
2. Click the PDF Q&A extension icon
3. Go to the **Ask** tab
4. Type: "What is this document about?"
5. You should get a response within 1-2 seconds

---

## 2. Google AI Studio Setup

**Time:** ~2 minutes | **Cost:** Free | **Requires:** Google account, internet

### Steps

1. Go to [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)
2. Sign in with your Google account
3. Click **Create API Key**
4. Select a Google Cloud project (or create one — free)
5. Copy the generated key (starts with `AIza...`)
6. In the extension: click ⚙ → **Settings**
7. Provider: **Google AI Studio (free tier)**
8. Paste the API key
9. Model will auto-fill to `gemini-2.5-flash`
10. Click **Save Settings**

### Changing the model

Other Gemini models you can use:
- `gemini-2.5-flash` — best balance (default)
- `gemini-1.5-flash` — lighter, faster
- `gemini-1.5-pro` — most capable, slightly slower

### Notes

- The extension uses Google's OpenAI-compatible endpoint:
  `https://generativelanguage.googleapis.com/v1beta/openai/chat/completions`
- This is auto-configured when you select "Google AI Studio" — no manual endpoint entry needed
- Free tier allows **60 requests per minute**

---

## 3. OpenRouter Setup

**Time:** ~2 minutes | **Cost:** Free for select models | **Requires:** Internet

### Steps

1. Go to [openrouter.ai](https://openrouter.ai)
2. Sign up with Google, GitHub, or email
3. Click your avatar → **Keys** (or go to [openrouter.ai/keys](https://openrouter.ai/keys))
4. Click **Create Key**
5. Copy the key (starts with `sk-or-...`)
6. In the extension: click ⚙ → **Settings**
7. Provider: **OpenRouter (free models)**
8. Paste the API key
9. Model will auto-fill to `meta-llama/llama-3.3-70b-instruct:free`
10. Click **Save Settings**

### Free models you can use

Type any of these into the Model field:
- `meta-llama/llama-3.3-70b-instruct:free` — default, Google's Gemma 9B
- `meta-llama/llama-3.1-8b-instruct:free` — Meta's Llama 8B
- `mistralai/mistral-7b-instruct:free` — Mistral 7B

> **Important:** Free models on OpenRouter have the `:free` suffix. Without it, you may be charged.

### Notes

- OpenRouter is an aggregator — it routes requests to various providers
- Free models may have slower responses during peak hours
- You can browse all available models at [openrouter.ai/models](https://openrouter.ai/models) — filter by "Free"

---

## 4. OpenAI Setup (Paid)

**Time:** ~3 minutes | **Cost:** Pay-per-use (~$0.002/question with GPT-3.5) | **Requires:** Credit card, internet

### Steps

1. Go to [platform.openai.com/api-keys](https://platform.openai.com/api-keys)
2. Sign up or log in
3. Add a payment method (Settings → Billing)
4. Click **Create new secret key**
5. Copy the key (starts with `sk-...`)
6. In the extension: click ⚙ → **Settings**
7. Provider: **OpenAI (paid)**
8. Paste the API key
9. Model will auto-fill to `gpt-3.5-turbo`
10. Click **Save Settings**

### Models

- `gpt-3.5-turbo` — cheapest, fast, good enough for most Q&A
- `gpt-4o` — most capable, ~15x more expensive
- `gpt-4o-mini` — good balance of cost and quality

---

## 5. Ollama Setup (Local / Offline)

**Time:** ~5-10 minutes (includes model download) | **Cost:** Free | **Requires:** 8GB+ RAM, one-time internet for install

### Steps

#### Linux / WSL

```bash
curl -fsSL https://ollama.com/install.sh | sh
```

#### macOS

```bash
# Using Homebrew
brew install ollama

# Or download from https://ollama.com/download
```

#### Windows

Download the installer from [ollama.com/download](https://ollama.com/download)

### Pull a model

```bash
# Recommended — good balance of quality and speed
ollama pull llama3

# Lighter alternative — less RAM needed
ollama pull phi3

# Other good options
ollama pull mistral
ollama pull qwen2.5:7b
```

### Start Ollama (if not auto-started)

```bash
ollama serve
```

Ollama runs on `http://localhost:11434` by default.

### Configure the extension

1. In the extension: click ⚙ → **Settings**
2. Provider: **Ollama (local, free)**
3. Leave API key **blank**
4. Model: `llama3` (or whichever you pulled)
5. Click **Save Settings**

### Verifying Ollama is running

```bash
# Should return a list of installed models
ollama list

# Quick test
curl http://localhost:11434/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"llama3","messages":[{"role":"user","content":"hello"}]}'
```

### Choosing a model by hardware

| RAM Available | GPU | Recommended Model | Command |
|---------------|-----|-------------------|---------|
| 8 GB | None | `phi3` (3.8B) | `ollama pull phi3` |
| 8 GB | Yes | `llama3` (8B) | `ollama pull llama3` |
| 16 GB | None | `llama3` (8B) | `ollama pull llama3` |
| 16 GB | Yes | `qwen2.5:14b` | `ollama pull qwen2.5:14b` |
| 32 GB+ | Yes | `llama3:70b` | `ollama pull llama3:70b` |

### When to use Ollama

- No internet connection available
- Working with sensitive/confidential PDFs
- You don't want any data leaving your machine
- You have decent hardware and prefer self-hosting

---

## 6. Custom Endpoint Setup

For any OpenAI-compatible provider not listed above (Together AI, Fireworks, Deepseek, Anyscale, etc.).

### Steps

1. In the extension: click ⚙ → **Settings**
2. Provider: **Custom Endpoint**
3. Enter the **API Endpoint** (must end in `/chat/completions`)
4. Enter the **API Key** from your provider
5. Enter the **Model** name exactly as the provider documents it
6. Click **Save Settings**

### Common custom endpoints

| Provider | Endpoint | Example Model |
|----------|----------|---------------|
| Together AI | `https://api.together.xyz/v1/chat/completions` | `meta-llama/Llama-3-70b-chat-hf` |
| Fireworks | `https://api.fireworks.ai/inference/v1/chat/completions` | `accounts/fireworks/models/llama-v3-70b-instruct` |
| Deepseek | `https://api.deepseek.com/v1/chat/completions` | `deepseek-chat` |
