(function () {
  'use strict';

  // ── Provider presets ──
  const PROVIDERS = {
    groq:       { name: 'Groq',       endpoint: 'https://api.groq.com/openai/v1/chat/completions',                         model: 'llama-3.3-70b-versatile', requiresKey: true },
    google:     { name: 'Google AI',   endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', model: 'gemini-2.5-flash',        requiresKey: true },
    openrouter: { name: 'OpenRouter',  endpoint: 'https://openrouter.ai/api/v1/chat/completions',                           model: 'openai/gpt-oss-120b:free', requiresKey: true },
    ollama:     { name: 'Ollama',      endpoint: 'http://localhost:11434/v1/chat/completions',                               model: 'llama3',                  requiresKey: false },
    openai:     { name: 'OpenAI',      endpoint: 'https://api.openai.com/v1/chat/completions',                               model: 'gpt-3.5-turbo',          requiresKey: true },
    custom:     { name: 'Custom',      endpoint: '',                                                                         model: '',                        requiresKey: true },
  };

  const TOOLS = [{
    type: 'function',
    function: {
      name: 'web_search',
      description: 'Search the web when the answer is not found in the PDF document. Use when the user asks about something not covered in the document.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'The search query to find relevant information' },
        },
        required: ['query'],
      },
    },
  }];

  const MAX_CHATS = 50;

  // ── State ──
  let pdfData = null;
  let isLoading = false;
  let activeChatId = null;

  // ── DOM refs ──
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const dom = {
    statusDot:     $('#status-dot'),
    statusText:    $('#status-text'),
    urlInput:      $('#url-input'),
    loadBtn:       $('#load-btn'),
    settingsBtn:   $('#settings-btn'),
    providerBadge: $('#provider-badge'),
    providerMenu:  $('#provider-menu'),
    searchInput:   $('#search-input'),
    matchCount:    $('#match-count'),
    searchResults: $('#search-results'),
    chatMessages:  $('#chat-messages'),
    chatInput:     $('#chat-input'),
    sendBtn:       $('#send-btn'),
    historyList:   $('#history-list'),
    historyFilter: $('#history-filter'),
    newChatBtn:    $('#new-chat-btn'),
    resizeHandle:  $('#resize-handle'),
  };

  // ── Initialise ──
  async function init() {
    bindEvents();
    restorePopupSize();
    initResize();
    await updateProviderBadge();
    await detectCurrentTab();
  }

  function bindEvents() {
    dom.loadBtn.addEventListener('click', () => {
      const url = dom.urlInput.value.trim();
      if (url) loadPDF(url);
    });

    dom.urlInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const url = dom.urlInput.value.trim();
        if (url) loadPDF(url);
      }
    });

    dom.settingsBtn.addEventListener('click', () => {
      chrome.runtime.openOptionsPage();
    });

    dom.searchInput.addEventListener('input', debounce(() => {
      searchPDF(dom.searchInput.value.trim());
    }, 250));

    dom.sendBtn.addEventListener('click', handleAsk);
    dom.chatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleAsk();
      }
    });

    $$('.tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        switchTab(tab.dataset.tab);
        if (tab.dataset.tab === 'history') loadChatList();
      });
    });

    dom.newChatBtn.addEventListener('click', startNewChat);
    dom.historyFilter.addEventListener('input', debounce(() => loadChatList(), 200));

    dom.providerBadge.addEventListener('click', (e) => {
      e.stopPropagation();
      dom.providerMenu.classList.toggle('hidden');
    });

    $$('.provider-option').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        switchProvider(btn.dataset.provider);
      });
    });

    document.addEventListener('click', () => {
      dom.providerMenu.classList.add('hidden');
    });
  }

  // ── Provider badge & switcher ──
  async function updateProviderBadge() {
    chrome.storage.local.get(['provider'], (items) => {
      const p = items.provider || 'openrouter';
      const preset = PROVIDERS[p];
      dom.providerBadge.textContent = preset ? preset.name : p;
      $$('.provider-option').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.provider === p);
      });
    });
  }

  function switchProvider(provider) {
    dom.providerMenu.classList.add('hidden');
    chrome.storage.local.set({ provider }, () => {
      updateProviderBadge();
    });
  }

  // ── Resize handle ──
  function initResize() {
    const handle = dom.resizeHandle;
    if (!handle) return;

    let startX, startY, startW, startH;

    handle.addEventListener('mousedown', (e) => {
      e.preventDefault();
      startX = e.screenX;
      startY = e.screenY;
      startW = document.body.offsetWidth;
      startH = document.body.offsetHeight;
      document.addEventListener('mousemove', onDrag);
      document.addEventListener('mouseup', onRelease);
      document.body.style.userSelect = 'none';
    });

    function onDrag(e) {
      const dw = startX - e.screenX;
      const dh = e.screenY - startY;
      const newW = Math.max(320, Math.min(startW + dw, 800));
      const newH = Math.max(400, Math.min(startH + dh, 600));
      document.body.style.width = newW + 'px';
      document.body.style.height = newH + 'px';
    }

    function onRelease() {
      document.removeEventListener('mousemove', onDrag);
      document.removeEventListener('mouseup', onRelease);
      document.body.style.userSelect = '';
      chrome.storage.local.set({
        _popupW: document.body.offsetWidth,
        _popupH: document.body.offsetHeight,
      });
    }
  }

  function restorePopupSize() {
    chrome.storage.local.get(['_popupW', '_popupH'], (items) => {
      if (items._popupW) document.body.style.width = items._popupW + 'px';
      if (items._popupH) document.body.style.height = items._popupH + 'px';
    });
  }

  // ── Tab switching ──
  function switchTab(name) {
    $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
    $$('.panel').forEach((p) => p.classList.remove('active'));
    $(`#${name}-panel`).classList.add('active');
  }

  // ── PDF detection ──
  async function detectCurrentTab() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !tab.url) {
        setStatus('idle', 'Open a PDF to get started');
        return;
      }

      const url = tab.url;
      const isPDF = url.endsWith('.pdf') ||
                    url.includes('.pdf?') ||
                    url.includes('type=pdf') ||
                    url.match(/\/pdf\//i);

      if (isPDF) {
        dom.urlInput.value = url;
        await loadPDF(url);
      } else {
        setStatus('idle', 'Not a PDF page — paste a URL above');
      }
    } catch (err) {
      setStatus('error', 'Could not detect tab');
    }
  }

  // ── PDF loading ──
  async function loadPDF(url) {
    if (isLoading) return;
    if (typeof pdfjsLib === 'undefined') {
      setStatus('error', 'pdf.js not found — run setup.sh first');
      return;
    }

    isLoading = true;
    setStatus('loading', 'Loading PDF...');
    dom.searchInput.disabled = true;
    dom.chatInput.disabled = true;
    dom.sendBtn.disabled = true;

    try {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';

      const loadingTask = pdfjsLib.getDocument({
        url: url,
        cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/',
        cMapPacked: true,
      });

      const pdfDoc = await loadingTask.promise;

      const pages = [];
      for (let i = 1; i <= pdfDoc.numPages; i++) {
        setStatus('loading', `Extracting page ${i}/${pdfDoc.numPages}...`);
        const page = await pdfDoc.getPage(i);
        const content = await page.getTextContent();
        const text = extractTextFromItems(content.items);
        pages.push({ pageNum: i, text });
      }

      pdfData = {
        url,
        numPages: pdfDoc.numPages,
        pages,
        fullText: pages.map((p) => p.text).join('\n\n'),
      };

      const charCount = pdfData.fullText.length;
      setStatus('loaded', `Loaded — ${pdfDoc.numPages} pages, ${charCount.toLocaleString()} chars`);
      dom.searchInput.disabled = false;
      dom.chatInput.disabled = false;
      dom.sendBtn.disabled = false;

      dom.searchResults.innerHTML =
        '<div class="empty-state"><p>Type to search the PDF</p></div>';

      await loadActiveChat(url);
    } catch (err) {
      console.error('PDF load error:', err);
      setStatus('error', 'Failed to load PDF — check the URL');
    } finally {
      isLoading = false;
    }
  }

  // ── Text extraction (position-aware) ──
  function extractTextFromItems(items) {
    if (!items.length) return '';

    let text = '';
    let prevX = 0;
    let prevY = null;
    let prevWidth = 0;

    for (const item of items) {
      if (!item.str) continue;

      const x = item.transform[4];
      const y = item.transform[5];
      const fontSize = Math.abs(item.transform[0]) || Math.abs(item.transform[3]) || 12;

      if (prevY !== null) {
        const yDelta = Math.abs(y - prevY);

        if (yDelta > fontSize * 0.5) {
          text += '\n';
        } else {
          const gap = x - (prevX + prevWidth);
          if (gap > fontSize * 0.3) {
            text += ' ';
          }
        }
      }

      text += item.str;
      prevX = x;
      prevY = y;
      prevWidth = item.width || item.str.length * fontSize * 0.5;
    }

    return text.replace(/\n{3,}/g, '\n\n').trim();
  }

  // ── Search ──
  function searchPDF(query) {
    if (!pdfData || !query) {
      dom.matchCount.textContent = '';
      dom.searchResults.innerHTML = pdfData
        ? '<div class="empty-state"><p>Type to search the PDF</p></div>'
        : '<div class="empty-state"><p>Load a PDF to start searching</p></div>';
      return;
    }

    const escaped = escapeRegex(query);
    const regex = new RegExp(escaped, 'gi');
    const results = [];

    for (const page of pdfData.pages) {
      let match;
      while ((match = regex.exec(page.text)) !== null) {
        const start = Math.max(0, match.index - 60);
        const end = Math.min(page.text.length, match.index + match[0].length + 60);
        let snippet = page.text.slice(start, end);
        if (start > 0) snippet = '…' + snippet;
        if (end < page.text.length) snippet += '…';

        results.push({ pageNum: page.pageNum, snippet, matchText: match[0] });
      }
    }

    dom.matchCount.textContent = `${results.length} match${results.length !== 1 ? 'es' : ''}`;

    if (results.length === 0) {
      dom.searchResults.innerHTML = '<div class="empty-state"><p>No matches found</p></div>';
      return;
    }

    const MAX_DISPLAY = 100;
    const shown = results.slice(0, MAX_DISPLAY);
    dom.searchResults.innerHTML = shown
      .map((r) => {
        const highlighted = r.snippet.replace(
          new RegExp(escapeRegex(query), 'gi'),
          (m) => `<mark>${m}</mark>`
        );
        return `
          <div class="search-result">
            <div class="result-page">Page ${r.pageNum}</div>
            <div class="result-text">${highlighted}</div>
          </div>`;
      })
      .join('');

    if (results.length > MAX_DISPLAY) {
      dom.searchResults.innerHTML +=
        `<div class="empty-state"><p>Showing first ${MAX_DISPLAY} of ${results.length} results</p></div>`;
    }
  }

  // ══════════════════════════════════════
  // ── Chat History: Storage Functions ──
  // ══════════════════════════════════════

  function getPdfTitle() {
    if (!pdfData || !pdfData.pages.length) return 'Unknown PDF';
    const firstPage = pdfData.pages[0].text;
    const firstLine = firstPage.split('\n').find((l) => l.trim().length > 5) || '';
    return firstLine.trim().slice(0, 80) || 'Untitled PDF';
  }

  const saveChatToStorage = debounce(function () {
    if (!activeChatId) return;

    const msgs = [];
    dom.chatMessages.querySelectorAll('.msg').forEach((el) => {
      const role = el.classList.contains('user') ? 'user' : 'assistant';
      const bubble = el.querySelector('.msg-bubble');
      if (!bubble) return;
      const sourceEl = el.querySelector('.msg-source');
      msgs.push({
        role,
        html: bubble.innerHTML,
        source: sourceEl ? sourceEl.textContent.replace('Source: ', '') : '',
      });
    });

    if (msgs.length === 0) return;

    const chatData = {
      id: activeChatId,
      pdfUrl: pdfData ? pdfData.url : '',
      pdfTitle: getPdfTitle(),
      messages: msgs,
      createdAt: null,
      updatedAt: Date.now(),
    };

    chrome.storage.local.get([activeChatId, 'chatIndex'], (items) => {
      const existing = items[activeChatId];
      chatData.createdAt = existing ? existing.createdAt : chatData.updatedAt;

      const index = items.chatIndex || [];
      const entry = {
        id: chatData.id,
        pdfUrl: chatData.pdfUrl,
        pdfTitle: chatData.pdfTitle,
        preview: getPreviewFromMsgs(msgs),
        updatedAt: chatData.updatedAt,
        createdAt: chatData.createdAt,
      };

      const filtered = index.filter((e) => e.id !== chatData.id);
      filtered.unshift(entry);

      // Prune old chats beyond limit
      const pruned = filtered.slice(0, MAX_CHATS);
      const removedIds = filtered.slice(MAX_CHATS).map((e) => e.id);

      const toStore = { [activeChatId]: chatData, chatIndex: pruned };
      for (const rid of removedIds) toStore[rid] = undefined;

      chrome.storage.local.set(toStore);
      if (removedIds.length) chrome.storage.local.remove(removedIds);
    });
  }, 500);

  function getPreviewFromMsgs(msgs) {
    const first = msgs.find((m) => m.role === 'user');
    if (!first) return 'Empty chat';
    const tmp = document.createElement('div');
    tmp.innerHTML = first.html;
    return (tmp.textContent || '').slice(0, 60);
  }

  async function loadActiveChat(pdfUrl) {
    return new Promise((resolve) => {
      chrome.storage.local.get(['chatIndex'], (items) => {
        const index = items.chatIndex || [];
        const existing = index.find((e) => e.pdfUrl === pdfUrl);

        if (existing) {
          restoreChat(existing.id).then(resolve);
        } else {
          startNewChat();
          resolve();
        }
      });
    });
  }

  function startNewChat() {
    activeChatId = 'chat_' + Date.now();
    dom.chatMessages.innerHTML = `
      <div class="welcome-msg">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#6c63ff" stroke-width="1.5"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
        <p>Ask anything about this PDF.<br><span class="muted">If the answer isn't found, I'll search the web.</span></p>
      </div>`;
  }

  async function restoreChat(chatId) {
    return new Promise((resolve) => {
      chrome.storage.local.get([chatId], (items) => {
        const chat = items[chatId];
        if (!chat || !chat.messages.length) {
          startNewChat();
          resolve();
          return;
        }

        activeChatId = chatId;
        dom.chatMessages.innerHTML = '';

        for (const msg of chat.messages) {
          const wrapper = document.createElement('div');
          wrapper.className = `msg ${msg.role}`;
          let extra = '';
          if (msg.source) {
            extra = `<div class="msg-source">Source: ${msg.source}</div>`;
          }
          wrapper.innerHTML = `<div class="msg-bubble">${msg.html}</div>${extra}`;
          dom.chatMessages.appendChild(wrapper);
        }

        rebindWebSearchButtons();
        dom.chatMessages.scrollTop = dom.chatMessages.scrollHeight;
        switchTab('ask');
        resolve();
      });
    });
  }

  function rebindWebSearchButtons() {
    dom.chatMessages.querySelectorAll('.btn-web-search').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.dataset.query;
        chrome.tabs.create({ url: `https://www.google.com/search?q=${encodeURIComponent(q)}` });
      });
    });
  }

  // ══════════════════════════════════
  // ── Chat History: UI Rendering  ──
  // ══════════════════════════════════

  function loadChatList() {
    chrome.storage.local.get(['chatIndex'], (items) => {
      const index = items.chatIndex || [];
      const filter = dom.historyFilter.value.trim().toLowerCase();

      let entries = index;
      if (filter) {
        entries = index.filter(
          (e) =>
            e.pdfTitle.toLowerCase().includes(filter) ||
            e.preview.toLowerCase().includes(filter)
        );
      }

      if (entries.length === 0) {
        dom.historyList.innerHTML = '<div class="empty-state"><p>No chats yet</p></div>';
        return;
      }

      // Group by PDF
      const groups = new Map();
      for (const entry of entries) {
        const key = entry.pdfUrl || 'Unknown';
        if (!groups.has(key)) {
          groups.set(key, { title: entry.pdfTitle, items: [] });
        }
        groups.get(key).items.push(entry);
      }

      let html = '';
      for (const [, group] of groups) {
        html += `<div class="history-group-header">${escapeHtml(group.title)}</div>`;
        for (const entry of group.items) {
          const isActive = entry.id === activeChatId;
          const timeStr = formatTime(entry.updatedAt);
          html += `
            <div class="history-item ${isActive ? 'active' : ''}" data-chat-id="${entry.id}">
              <div class="history-item-body">
                <div class="history-item-preview">${escapeHtml(entry.preview)}</div>
              </div>
              <div class="history-item-time">${timeStr}</div>
              <button class="history-item-delete" data-delete-id="${entry.id}" title="Delete">&times;</button>
            </div>`;
        }
      }

      dom.historyList.innerHTML = html;

      dom.historyList.querySelectorAll('.history-item').forEach((el) => {
        el.addEventListener('click', (e) => {
          if (e.target.closest('.history-item-delete')) return;
          const chatId = el.dataset.chatId;
          restoreChat(chatId);
        });
      });

      dom.historyList.querySelectorAll('.history-item-delete').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          deleteChat(btn.dataset.deleteId);
        });
      });
    });
  }

  function deleteChat(chatId) {
    chrome.storage.local.get(['chatIndex'], (items) => {
      const index = (items.chatIndex || []).filter((e) => e.id !== chatId);
      chrome.storage.local.set({ chatIndex: index });
      chrome.storage.local.remove([chatId]);

      if (chatId === activeChatId) {
        startNewChat();
      }

      loadChatList();
    });
  }

  function formatTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    const now = new Date();
    const diffMs = now - d;
    const diffMin = Math.floor(diffMs / 60000);

    if (diffMin < 1) return 'just now';
    if (diffMin < 60) return `${diffMin}m ago`;

    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;

    const diffDays = Math.floor(diffHr / 24);
    if (diffDays < 7) return `${diffDays}d ago`;

    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  // ── Ask / Q&A ──
  async function handleAsk() {
    const question = dom.chatInput.value.trim();
    if (!question) return;

    dom.chatInput.value = '';
    clearWelcome();
    appendMsg('user', question);

    const config = await getApiConfig();

    const needsKey = PROVIDERS[config.provider]?.requiresKey !== false;
    if (!config || !config.endpoint || (needsKey && !config.apiKey)) {
      appendMsg(
        'assistant',
        "No AI API configured yet. Go to <strong>Settings</strong> to add your API key.<br><br>Free options: <strong>Groq</strong>, <strong>Google AI Studio</strong>, <strong>OpenRouter</strong>, or <strong>Ollama</strong> (local).",
        { webSearch: question }
      );
      return;
    }

    if (!pdfData) {
      appendMsg('assistant', 'No PDF is loaded. Please load a PDF first, or I can search the web.', {
        webSearch: question,
      });
      return;
    }

    const typingEl = showTyping();

    try {
      const context = await getRelevantContext(config, question);
      const systemPrompt = buildSystemPrompt(context);

      const messages = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: question },
      ];

      const response = await callAI(config, messages, true);
      removeTyping(typingEl);

      await handleAIResponse(response, config, question);
    } catch (err) {
      removeTyping(typingEl);
      console.error('AI call error:', err);

      if (config.autoFallback && config.provider !== 'ollama') {
        await tryOllamaFallback(question, err);
      } else {
        appendMsg(
          'assistant',
          `API error: <code>${escapeHtml(err.message)}</code>. Check your API key and endpoint in Settings.`,
          { webSearch: question }
        );
      }
    }
  }

  async function handleAIResponse(response, config, question) {
    const message = response.choices[0].message;

    if (message.tool_calls && message.tool_calls.length > 0) {
      for (const toolCall of message.tool_calls) {
        if (toolCall.function.name === 'web_search') {
          const args = JSON.parse(toolCall.function.arguments);
          appendMsg('assistant',
            `<div class="tool-call-indicator">Web search: "${escapeHtml(args.query)}"</div>` +
            'The answer wasn\'t found in the PDF. Use the button below to search the web.',
            { webSearch: args.query, source: 'PDF Context' }
          );
          return;
        }
      }
    }

    const answer = message.content || '';
    const notInPDF =
      answer.toLowerCase().includes('not found in the pdf') ||
      answer.toLowerCase().includes('not mentioned in the') ||
      answer.toLowerCase().includes('does not contain') ||
      answer.toLowerCase().includes('no information about') ||
      answer.toLowerCase().includes('not available in');

    appendMsg('assistant', renderMarkdown(answer), {
      webSearch: notInPDF ? question : null,
      source: 'PDF Context',
    });

    if (notInPDF) {
      await tryGeneralKnowledge(config, question);
    }
  }

  async function tryGeneralKnowledge(config, question) {
    const typingEl = showTyping();
    try {
      const webSystemPrompt =
        'You are a helpful assistant. Answer the following question using your general knowledge. Be concise and accurate.';
      const response = await callAI(config, [
        { role: 'system', content: webSystemPrompt },
        { role: 'user', content: question },
      ], false);
      removeTyping(typingEl);
      appendMsg('assistant', renderMarkdown(response.choices[0].message.content), {
        source: 'General Knowledge',
        webSearch: question,
      });
    } catch {
      removeTyping(typingEl);
    }
  }

  async function tryOllamaFallback(question, originalError) {
    const typingEl = showTyping();
    try {
      const ollamaConfig = {
        provider: 'ollama',
        apiKey: '',
        endpoint: PROVIDERS.ollama.endpoint,
        model: PROVIDERS.ollama.model,
        autoFallback: false,
      };

      const context = await getRelevantContext(ollamaConfig, question);
      const systemPrompt = buildSystemPrompt(context);
      const messages = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: question },
      ];

      const response = await callAI(ollamaConfig, messages, false);
      removeTyping(typingEl);

      appendMsg('assistant', renderMarkdown(response.choices[0].message.content), {
        source: 'Ollama (fallback)',
        webSearch: question,
        fallbackNote: 'Cloud provider failed. Answered using local Ollama.',
      });
    } catch (fallbackErr) {
      removeTyping(typingEl);
      appendMsg(
        'assistant',
        `API error: <code>${escapeHtml(originalError.message)}</code>.<br>Ollama fallback also failed. Check Settings or ensure Ollama is running.`,
        { webSearch: question }
      );
    }
  }

  // ── AI-powered keyword expansion ──
  async function expandQueryWithAI(config, question) {
    if (!pdfData || !pdfData.pages.length) return [];
    const abstract = (pdfData.pages[0]?.text || '').slice(0, 1500);
    const prompt = `Given this document abstract and a user question, produce a JSON array of 5-15 single-word search keywords (lowercase) that would help locate the answer in the full document. Include synonyms, technical terms, abbreviations, and related jargon. Return ONLY a JSON array of strings, nothing else.

Abstract:
${abstract}

Question: "${question}"`;

    try {
      const res = await callAI(config, [
        { role: 'system', content: 'You output ONLY valid JSON arrays of lowercase strings. No markdown, no explanation.' },
        { role: 'user', content: prompt },
      ]);
      const raw = res.choices[0].message.content.trim();
      const match = raw.match(/\[[\s\S]*\]/);
      if (match) {
        const arr = JSON.parse(match[0]);
        if (Array.isArray(arr)) return arr.map((s) => String(s).toLowerCase().trim()).filter((s) => s.length > 1);
      }
    } catch {
      // Expansion failed — fall back to original keywords only
    }
    return [];
  }

  // ── Context extraction ──
  async function getRelevantContext(config, question) {
    if (!pdfData) return '';

    const stopWords = new Set(['the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'for', 'with', 'this', 'that', 'from', 'are', 'was', 'were', 'been', 'has', 'have', 'had', 'but', 'not', 'what', 'how', 'who', 'when', 'where', 'why', 'can', 'does', 'do']);

    const queryWords = question
      .toLowerCase()
      .replace(/[^\w\s]/g, '')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stopWords.has(w));

    const aiKeywords = await expandQueryWithAI(config, question);

    const weightedTerms = new Map();
    for (const w of queryWords) weightedTerms.set(w, 2);
    for (const w of aiKeywords) {
      if (!weightedTerms.has(w)) weightedTerms.set(w, 1);
    }

    const scored = pdfData.pages.map((page) => {
      const lower = page.text.toLowerCase();
      let score = 0;
      let hasOriginalHit = false;
      for (const [term, weight] of weightedTerms) {
        const matches = lower.match(new RegExp(escapeRegex(term), 'g'));
        if (matches) {
          score += matches.length * weight;
          if (weight === 2) hasOriginalHit = true;
        }
      }
      return { ...page, score, hasOriginalHit };
    });

    scored.sort((a, b) => {
      if (a.hasOriginalHit !== b.hasOriginalHit) return a.hasOriginalHit ? -1 : 1;
      return b.score - a.score;
    });

    const MAX_CHARS = 8000;
    const usedPages = new Set();
    let context = '';

    const page1 = pdfData.pages[0];
    if (page1) {
      context += `[Page 1]\n${page1.text}\n\n`;
      usedPages.add(1);
    }

    for (const page of scored) {
      if (usedPages.has(page.pageNum)) continue;
      if (page.score === 0) continue;
      const block = `[Page ${page.pageNum}]\n${page.text}\n\n`;
      if (context.length + block.length > MAX_CHARS) {
        if (page.hasOriginalHit) continue;
        break;
      }
      context += block;
      usedPages.add(page.pageNum);
    }

    return context || pdfData.fullText.slice(0, MAX_CHARS);
  }

  function buildSystemPrompt(context) {
    return `You are a helpful assistant answering questions about a PDF document.
The extracted text from the PDF is provided below. Answer ONLY from this content.

---PDF CONTENT---
${context}
---END---

Rules:
1. First, QUOTE the exact relevant sentences from the text that answer the question. Then explain or summarize.
2. Always include specific details exactly as they appear: model numbers (e.g. "A100"), specs (e.g. "80GB VRAM"), exact names, exact values, versions. NEVER omit or abstract away concrete details.
3. If the text says "We evaluate on X", and the user asks "what is used?", the answer IS X — state it directly.
4. Only say information is missing if you truly cannot find anything relevant in the text above.`;
  }

  // ── AI API call ──
  async function callAI(config, messages, useTools = false, _isRetry = false) {
    const body = {
      model: config.model || 'gpt-3.5-turbo',
      messages,
      max_tokens: 1500,
      temperature: 0.3,
    };

    if (useTools) {
      body.tools = TOOLS;
      body.tool_choice = 'auto';
    }

    const headers = {
      'Content-Type': 'application/json',
    };
    if (config.apiKey) {
      headers['Authorization'] = `Bearer ${config.apiKey}`;
    }

    if (config.provider === 'openrouter') {
      headers['HTTP-Referer'] = chrome.runtime.getURL('');
      headers['X-Title'] = 'PDF Q&A';
    }

    const res = await fetch(config.endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errorText = await res.text();
      if (res.status === 429 && config.provider === 'openrouter' && !_isRetry && config.model !== 'openrouter/auto') {
        const fallbackConfig = { ...config, model: 'openrouter/auto' };
        return callAI(fallbackConfig, messages, useTools, true);
      }
      throw new Error(`${res.status} — ${errorText.slice(0, 200)}`);
    }

    return res.json();
  }

  // ── Settings ──
  async function getApiConfig() {
    return new Promise((resolve) => {
      chrome.storage.local.get(['provider', 'autoFallback', 'endpoint_custom'], (base) => {
        const provider = base.provider || 'groq';
        const preset = PROVIDERS[provider] || {};

        chrome.storage.local.get([`apiKey_${provider}`, `model_${provider}`], (prov) => {
          resolve({
            provider,
            apiKey: prov[`apiKey_${provider}`] || '',
            endpoint: (provider === 'custom' ? base.endpoint_custom : '') || preset.endpoint || '',
            model: prov[`model_${provider}`] || preset.model || '',
            autoFallback: base.autoFallback !== false,
          });
        });
      });
    });
  }

  // ── Chat UI helpers ──
  function clearWelcome() {
    const w = dom.chatMessages.querySelector('.welcome-msg');
    if (w) w.remove();
  }

  function appendMsg(role, html, opts = {}) {
    const wrapper = document.createElement('div');
    wrapper.className = `msg ${role}`;

    let extra = '';
    if (opts.source) {
      extra += `<div class="msg-source">Source: ${opts.source}</div>`;
    }
    if (opts.fallbackNote) {
      extra += `<div class="msg-fallback-note">${opts.fallbackNote}</div>`;
    }
    if (opts.webSearch) {
      extra += `
        <div class="msg-actions">
          <button class="btn-web-search" data-query="${escapeAttr(opts.webSearch)}">
            Search Google
          </button>
        </div>`;
    }

    wrapper.innerHTML = `<div class="msg-bubble">${html}</div>${extra}`;
    dom.chatMessages.appendChild(wrapper);
    dom.chatMessages.scrollTop = dom.chatMessages.scrollHeight;

    wrapper.querySelectorAll('.btn-web-search').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.dataset.query;
        chrome.tabs.create({ url: `https://www.google.com/search?q=${encodeURIComponent(q)}` });
      });
    });

    saveChatToStorage();
  }

  function showTyping() {
    const el = document.createElement('div');
    el.className = 'msg assistant';
    el.innerHTML =
      '<div class="msg-bubble typing-indicator"><span></span><span></span><span></span></div>';
    dom.chatMessages.appendChild(el);
    dom.chatMessages.scrollTop = dom.chatMessages.scrollHeight;
    return el;
  }

  function removeTyping(el) {
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  // ── Status ──
  function setStatus(state, text) {
    dom.statusDot.className = 'status-dot ' + state;
    dom.statusText.textContent = text;
  }

  // ── Markdown (lightweight) ──
  function renderMarkdown(text) {
    return escapeHtml(text)
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/`(.*?)`/g, '<code>$1</code>')
      .replace(/\n{2,}/g, '<br><br>')
      .replace(/\n/g, '<br>');
  }

  // ── Utilities ──
  function debounce(fn, delay) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function escapeHtml(text) {
    const d = document.createElement('div');
    d.textContent = text;
    return d.innerHTML;
  }

  function escapeAttr(str) {
    return str.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // ── Boot ──
  document.addEventListener('DOMContentLoaded', init);
})();
