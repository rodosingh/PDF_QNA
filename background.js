chrome.runtime.onInstalled.addListener((details) => {
  chrome.storage.local.get(['provider', '_v', 'model_openrouter'], (items) => {
    if (!items.provider) {
      chrome.storage.local.set({
        provider: 'openrouter',
        autoFallback: true,
        _v: 2,
      });
    }
    if (items._v < 2) {
      const updates = { _v: 2 };
      if (!items.model_openrouter || items.model_openrouter === 'openrouter/auto' || items.model_openrouter === 'meta-llama/llama-3.3-70b-instruct:free') {
        updates.model_openrouter = 'openai/gpt-oss-120b:free';
      }
      if (items.provider === 'groq') {
        updates.provider = 'openrouter';
      }
      chrome.storage.local.set(updates);
    }
  });
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === 'webSearch') {
    chrome.tabs.create({
      url: `https://www.google.com/search?q=${encodeURIComponent(msg.query)}`,
    });
    sendResponse({ ok: true });
  }
  return false;
});
