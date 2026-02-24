(function () {
  'use strict';

  const providerDefaults = {
    groq:       { endpoint: 'https://api.groq.com/openai/v1/chat/completions',                           model: 'llama-3.3-70b-versatile', requiresKey: true },
    google:     { endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',   model: 'gemini-2.5-flash',        requiresKey: true },
    openrouter: { endpoint: 'https://openrouter.ai/api/v1/chat/completions',                              model: 'openai/gpt-oss-120b:free', requiresKey: true },
    ollama:     { endpoint: 'http://localhost:11434/v1/chat/completions',                                  model: 'llama3',                  requiresKey: false },
    openai:     { endpoint: 'https://api.openai.com/v1/chat/completions',                                 model: 'gpt-3.5-turbo',          requiresKey: true },
    custom:     { endpoint: '', model: '', requiresKey: true },
  };

  const providerEl      = document.getElementById('provider');
  const apiKeyEl        = document.getElementById('api-key');
  const endpointEl      = document.getElementById('endpoint');
  const modelEl         = document.getElementById('model');
  const autoFallbackEl  = document.getElementById('auto-fallback');
  const form            = document.getElementById('settings-form');
  const saveStatus      = document.getElementById('save-status');
  const keyHint         = document.getElementById('key-hint');
  const modelHint       = document.getElementById('model-hint');
  const endpointField   = document.getElementById('endpoint-field');
  const apiKeyGroup     = document.getElementById('api-key-group');
  const toggleKeyBtn    = document.getElementById('toggle-key');
  const testBtn         = document.getElementById('test-btn');
  const testResult      = document.getElementById('test-result');

  let currentProvider = 'openrouter';

  function loadSettings() {
    chrome.storage.local.get(['provider', 'autoFallback', 'endpoint_custom'], (items) => {
      currentProvider = items.provider || 'groq';
      providerEl.value = currentProvider;
      autoFallbackEl.checked = items.autoFallback !== false;
      endpointEl.value = items.endpoint_custom || '';
      loadProviderFields(currentProvider);
      updateProviderHints();
    });
  }

  function loadProviderFields(provider) {
    const defaults = providerDefaults[provider];
    chrome.storage.local.get([`apiKey_${provider}`, `model_${provider}`], (items) => {
      apiKeyEl.value = items[`apiKey_${provider}`] || '';
      modelEl.value = items[`model_${provider}`] || defaults.model || '';
    });
  }

  function updateProviderHints() {
    const p = providerEl.value;
    const defaults = providerDefaults[p];

    endpointEl.placeholder = defaults.endpoint || 'https://...';
    modelEl.placeholder = defaults.model || 'model-name';

    const keyHints = {
      groq:       'Required. Free at console.groq.com/keys',
      google:     'Required. Free at aistudio.google.com/app/apikey',
      openrouter: 'Required. Free at openrouter.ai/keys',
      ollama:     'Not required — Ollama runs locally.',
      openai:     'Required. Paid — platform.openai.com/api-keys',
      custom:     'Depends on your provider.',
    };
    keyHint.textContent = keyHints[p] || keyHints.custom;

    const freeModels = {
      openrouter: 'Default: openai/gpt-oss-120b:free (fastest, best reasoning). Or: openrouter/auto, qwen/qwen3-next-80b-a3b-instruct:free, stepfun/step-3.5-flash:free',
      ollama:     'Run: ollama pull llama3  (or phi3, mistral, qwen2.5:7b)',
      google:     'Options: gemini-2.5-flash, gemini-2.5-pro, gemini-2.5-flash-lite',
      groq:       'Options: llama-3.3-70b-versatile, gemma2-9b-it, mixtral-8x7b-32768',
    };
    modelHint.textContent = freeModels[p] || `Default: ${defaults.model || 'none — please specify'}`;

    endpointField.style.display = p === 'custom' ? '' : 'none';
    apiKeyGroup.style.opacity = defaults.requiresKey ? '1' : '0.5';
  }

  // ── Show/Hide API key ──
  toggleKeyBtn.addEventListener('click', () => {
    const isPassword = apiKeyEl.type === 'password';
    apiKeyEl.type = isPassword ? 'text' : 'password';
    toggleKeyBtn.textContent = isPassword ? 'Hide' : 'Show';
  });

  // ── Provider change ──
  providerEl.addEventListener('change', () => {
    // Save the PREVIOUS provider's fields before switching
    chrome.storage.local.set({
      [`apiKey_${currentProvider}`]: apiKeyEl.value.trim(),
      [`model_${currentProvider}`]: modelEl.value.trim(),
    });

    currentProvider = providerEl.value;
    loadProviderFields(currentProvider);
    updateProviderHints();
  });

  // ── Save ──
  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const provider = providerEl.value;
    const defaults = providerDefaults[provider];

    chrome.storage.local.set({
      provider,
      autoFallback: autoFallbackEl.checked,
      endpoint_custom: endpointEl.value.trim(),
      [`apiKey_${provider}`]: apiKeyEl.value.trim(),
      [`model_${provider}`]: modelEl.value.trim() || defaults.model,
    }, () => {
      saveStatus.textContent = '✓ Saved';
      saveStatus.classList.add('visible');
      setTimeout(() => saveStatus.classList.remove('visible'), 2000);
    });
  });

  // ── Test Connection ──
  testBtn.addEventListener('click', async () => {
    const p = providerEl.value;
    const defaults = providerDefaults[p];
    const apiKey = apiKeyEl.value.trim();
    const model = modelEl.value.trim() || defaults.model;
    const endpoint = endpointEl.value.trim() || defaults.endpoint;

    if (defaults.requiresKey && !apiKey) {
      showTestResult('Please enter an API key first.', 'error');
      return;
    }

    if (!model) {
      showTestResult('Please enter a model name.', 'error');
      return;
    }

    showTestResult('Testing connection...', 'info');

    const headers = { 'Content-Type': 'application/json' };
    if (defaults.requiresKey && apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
    }
    if (p === 'openrouter') {
      headers['HTTP-Referer'] = chrome.runtime.getURL('');
      headers['X-Title'] = 'PDF Q&A';
    }

    const body = {
      model,
      messages: [{ role: 'user', content: 'Reply with just "OK" if you can read this.' }],
      max_tokens: 10,
      temperature: 0,
    };

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`HTTP ${res.status}: ${errorText.slice(0, 150)}`);
      }

      const data = await res.json();
      const reply = data.choices?.[0]?.message?.content || 'No response';
      showTestResult(`Connection successful! Model replied: "${reply}"`, 'success');
    } catch (e) {
      if (e.message.includes('Failed to fetch')) {
        const msg = p === 'ollama'
          ? 'Cannot connect to Ollama. Make sure it\'s running: ollama serve'
          : 'Network error. Check your internet connection.';
        showTestResult(msg, 'error');
      } else {
        showTestResult('Connection failed: ' + e.message, 'error');
      }
    }
  });

  function showTestResult(text, type) {
    testResult.textContent = text;
    testResult.className = `test-result ${type}`;
  }

  loadSettings();
})();
