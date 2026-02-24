# Free AI Provider Comparison

> Research compiled while building the PDF Q&A Chrome extension. All information as of February 2026.

## Overview

We evaluated AI providers that offer **completely free** access for powering the Q&A feature. The extension uses OpenAI-compatible chat completion endpoints, so any provider exposing that format works out of the box.

## Provider Comparison Matrix

| Provider | Free Tier | Rate Limit | Best Model (Free) | Latency | Key Format | Internet Required |
|----------|-----------|------------|-------------------|---------|------------|-------------------|
| **Groq** | Yes, generous | ~30 req/min | `llama-3.3-70b-versatile` | ~200ms (fastest) | `gsk_...` | Yes |
| **Google AI Studio** | Yes, 60 RPM | 60 req/min | `gemini-2.5-flash` | ~500ms | `AIza...` | Yes |
| **OpenRouter** | Yes, select models | Varies by model | `meta-llama/llama-3.3-70b-instruct:free` | ~800ms | `sk-or-...` | Yes |
| **Ollama** | Unlimited (local) | No limit | `llama3` (8B) | 1-10s (hardware dependent) | None | **No** |

## Detailed Analysis

### 1. Groq — Default Choice

**Why it's the default:** Fastest inference of any free provider. Groq uses custom LPU (Language Processing Unit) hardware that delivers tokens at 500+ tokens/sec — roughly 10x faster than typical GPU inference.

**Pros:**
- Extremely fast response times (~200ms for short answers)
- Generous free tier — sufficient for personal/daily use
- Supports large models (70B parameters) at no cost
- Standard OpenAI-compatible API

**Cons:**
- Requires internet connection
- Rate-limited on free tier (~30 requests/minute)
- Your PDF text is sent to Groq's servers

**Available free models:**
| Model | Parameters | Strength |
|-------|-----------|----------|
| `llama-3.3-70b-versatile` | 70B | Best quality, great reasoning |
| `gemma2-9b-it` | 9B | Fast, good for simple Q&A |
| `mixtral-8x7b-32768` | 8x7B MoE | Large context window (32K tokens) |
| `llama-3.1-8b-instant` | 8B | Fastest, basic tasks |

**Verdict:** Best for most users. Start here.

---

### 2. Google AI Studio — Best Model Quality

**Why consider it:** Gemini 2.0 Flash is arguably the most capable free model available. Google's AI Studio provides a generous free tier with 60 requests per minute.

**Pros:**
- Gemini models are very capable (strong reasoning, good with documents)
- 60 RPM free tier is generous
- Long context windows (up to 1M tokens on some models)
- OpenAI-compatible endpoint available

**Cons:**
- Requires internet connection
- Requires a Google account
- Google may use your data for training (check current ToS)
- Slightly slower than Groq

**Available free models:**
| Model | Strength |
|-------|----------|
| `gemini-2.5-flash` | Best balance of speed and quality |
| `gemini-1.5-flash` | Lighter, faster variant |
| `gemini-1.5-pro` | Most capable, slower |

**API compatibility note:** Google provides an OpenAI-compatible wrapper endpoint:
```
https://generativelanguage.googleapis.com/v1beta/openai/chat/completions
```
This means it works with the extension without any code changes — just set the endpoint and API key.

**Verdict:** Best model quality. Choose this if answer accuracy is your top priority.

---

### 3. OpenRouter — Most Variety

**Why consider it:** OpenRouter aggregates dozens of AI providers into a single API. Several models are available at zero cost, and you can switch models by just changing the model name.

**Pros:**
- Access to many providers through one API key
- Several free models available
- Easy to compare models (change one string)
- Transparent pricing on paid models

**Cons:**
- Free models are smaller (7-9B parameters)
- Free models may have queuing/slower speeds during peak
- Rate limits vary by model
- Requires internet

**Free models available:**
| Model | Parameters | Provider |
|-------|-----------|----------|
| `meta-llama/llama-3.3-70b-instruct:free` | 9B | Google |
| `meta-llama/llama-3.1-8b-instruct:free` | 8B | Meta |
| `mistralai/mistral-7b-instruct:free` | 7B | Mistral |

**Verdict:** Best if you want to experiment with different models without managing multiple API keys.

---

### 4. Ollama — Fully Local & Offline

**Why consider it:** Zero cost forever, complete privacy, works offline. Your PDF content never leaves your machine. Best when internet is unavailable or data sensitivity is a concern.

**Pros:**
- 100% free, no API key, no account needed
- Complete data privacy — nothing leaves your machine
- Works offline (after initial model download)
- No rate limits
- Hundreds of models available

**Cons:**
- Requires local installation (~100MB for Ollama + 2-8GB per model)
- Speed depends entirely on your hardware (GPU recommended)
- Smaller models (7-8B) may give lower quality answers than cloud 70B models
- Initial model download requires internet (one-time)
- Uses significant RAM/VRAM while running

**Recommended models by hardware:**
| Your Hardware | Recommended Model | Download Size | RAM Needed |
|---------------|-------------------|---------------|------------|
| 16GB+ RAM, GPU | `llama3` (8B) | 4.7 GB | ~6 GB |
| 16GB+ RAM, no GPU | `phi3` (3.8B) | 2.2 GB | ~4 GB |
| 8GB RAM | `qwen2.5:3b` | 1.9 GB | ~3 GB |
| 32GB+ RAM, good GPU | `qwen2.5:14b` | 8.9 GB | ~12 GB |

**Verdict:** Best for offline use, full privacy, or no-internet environments. Use as a fallback when cloud providers are unavailable.

---

## Decision Tree

```
Do you have internet?
├─ YES → Do you want the fastest responses?
│        ├─ YES → Use Groq (default)
│        └─ NO  → Do you want the best quality answers?
│                 ├─ YES → Use Google AI Studio
│                 └─ NO  → Do you want to try many models?
│                          ├─ YES → Use OpenRouter
│                          └─ NO  → Use Groq (simplest)
└─ NO  → Use Ollama (offline, local)
```

## Cost Summary

| Provider | Monthly Cost | What You Get |
|----------|-------------|--------------|
| Groq | $0 | ~30 req/min, 70B models |
| Google AI Studio | $0 | 60 req/min, Gemini models |
| OpenRouter | $0 | Free-tier models (7-9B) |
| Ollama | $0 + electricity | Unlimited, any model your hardware supports |
| OpenAI | ~$5-20/mo | GPT-4o, GPT-3.5 (only if you need these specifically) |
