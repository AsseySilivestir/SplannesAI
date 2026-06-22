/* =========================================================
   SplannesAI — Frontend logic
   Vanilla JS, no build step
   ========================================================= */

(() => {
  'use strict';

  // ─── DOM refs ───────────────────────────────────────────────────
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);

  const chatInner = $('#chatInner');
  const chatScroll = $('#chatScroll');
  const messagesEl = $('#messages');
  const welcome = $('#welcome');
  const input = $('#input');
  const composer = $('#composer');
  const sendBtn = $('#sendBtn');
  const typingEl = $('#typing');
  const newChatBtn = $('#newChatBtn');
  const clearBtn = $('#clearBtn');
  const menuBtn = $('#menuBtn');
  const sidebar = $('#sidebar');
  const sidebarOverlay = $('#sidebarOverlay');
  const infoBtn = $('#infoBtn');
  const infoModal = $('#infoModal');
  const modalClose = $('#modalClose');
  const modalBackdrop = $('#modalBackdrop');
  const statusDot = $('#statusDot');
  const statusText = $('#statusText');
  const statusMeta = $('#statusMeta');
  const topbarSub = $('#topbarSub');
  const toast = $('#toast');

  let isSending = false;

  // ─── API helpers ────────────────────────────────────────────────
  const api = {
    get:  (path) => fetch(path, { method: 'GET' }).then(r => r.json()),
    post: (path, body) => fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(r => r.json()),
  };

  // ─── Toast ──────────────────────────────────────────────────────
  let toastTimer;
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2500);
  }

  // ─── Markdown-lite renderer ─────────────────────────────────────
  // Converts a subset of markdown to safe HTML.
  function escapeHtml(s) {
    return s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function renderMarkdown(text) {
    let s = escapeHtml(text);

    // Code blocks ```
    s = s.replace(/```(\w+)?\n([\s\S]*?)```/g, (m, lang, code) =>
      `<pre><code>${code.replace(/\n$/, '')}</code></pre>`);

    // Inline code
    s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>');

    // Bold
    s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__([^_\n]+)__/g, '<strong>$1</strong>');

    // Italics
    s = s.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '<em>$1</em>');

    // Headers
    s = s.replace(/^### (.+)$/gm, '<h3>$1</h3>');
    s = s.replace(/^## (.+)$/gm, '<h2>$1</h2>');
    s = s.replace(/^# (.+)$/gm, '<h1>$1</h1>');

    // Links
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener">$1</a>');

    // Lists
    const lines = s.split('\n');
    let html = '';
    let inUl = false, inOl = false;
    for (let line of lines) {
      const ulMatch = line.match(/^\s*[-*]\s+(.+)$/);
      const olMatch = line.match(/^\s*\d+\.\s+(.+)$/);
      if (ulMatch) {
        if (!inUl) { html += '<ul>'; inUl = true; }
        if (inOl) { html += '</ol>'; inOl = false; }
        html += `<li>${ulMatch[1]}</li>`;
      } else if (olMatch) {
        if (!inOl) { html += '<ol>'; inOl = true; }
        if (inUl) { html += '</ul>'; inUl = false; }
        html += `<li>${olMatch[1]}</li>`;
      } else {
        if (inUl) { html += '</ul>'; inUl = false; }
        if (inOl) { html += '</ol>'; inOl = false; }
        if (line.trim() === '') {
          html += '';
        } else if (!/^<(h\d|pre|ul|ol|li)/.test(line.trim())) {
          html += `<p>${line}</p>`;
        } else {
          html += line;
        }
      }
    }
    if (inUl) html += '</ul>';
    if (inOl) html += '</ol>';
    return html;
  }

  // ─── Message rendering ──────────────────────────────────────────
  function addUserMessage(text) {
    welcome.classList.add('hidden');
    const el = document.createElement('div');
    el.className = 'msg msg-user';
    el.innerHTML = `
      <div class="avatar user-avatar"><i class="fa-solid fa-user"></i></div>
      <div class="bubble">${escapeHtml(text).replace(/\n/g, '<br>')}</div>
    `;
    messagesEl.appendChild(el);
    scrollToBottom();
  }

  function addAIMessage(text, animate = true) {
    const el = document.createElement('div');
    el.className = 'msg msg-ai';
    el.innerHTML = `
      <div class="avatar ai-avatar">S</div>
      <div class="bubble">${renderMarkdown(text)}</div>
    `;
    messagesEl.appendChild(el);
    if (animate) el.scrollIntoView({ behavior: 'smooth', block: 'end' });
    return el;
  }

  function scrollToBottom() {
    requestAnimationFrame(() => {
      chatScroll.scrollTop = chatScroll.scrollHeight;
    });
  }

  function setTyping(show) {
    typingEl.classList.toggle('hidden', !show);
    if (show) {
      welcome.classList.add('hidden');
      scrollToBottom();
    }
  }

  // ─── Send message ───────────────────────────────────────────────
  async function sendMessage(text) {
    if (isSending) return;
    if (!text || !text.trim()) return;
    isSending = true;
    sendBtn.disabled = true;
    input.value = '';
    input.style.height = 'auto';

    addUserMessage(text);
    setTyping(true);

    try {
      const r = await api.post('/api/chat', { message: text });
      setTyping(false);
      if (r.ok && r.reply) {
        addAIMessage(r.reply);
      } else {
        addAIMessage('Sorry — something went wrong. ' + (r.error || 'Please try again.'));
      }
    } catch (e) {
      setTyping(false);
      addAIMessage('Network error. Please check your connection and try again.');
      console.error(e);
    } finally {
      isSending = false;
      sendBtn.disabled = !input.value.trim();
      input.focus();
    }
  }

  // ─── Load history ───────────────────────────────────────────────
  async function loadHistory() {
    try {
      const r = await api.get('/api/history');
      if (r.ok && r.messages && r.messages.length > 0) {
        welcome.classList.add('hidden');
        r.messages.forEach(m => {
          if (m.role === 'user') {
            addUserMessage(m.content);
          } else {
            addAIMessage(m.content, false);
          }
        });
        scrollToBottom();
      }
    } catch (e) {
      console.warn('History load failed', e);
    }
  }

  // ─── Health check ───────────────────────────────────────────────
  async function checkHealth() {
    try {
      const r = await api.get('/api/health');
      if (r.ok) {
        statusDot.classList.remove('offline');
        statusDot.classList.add('online');
        statusText.textContent = 'Online';
        topbarSub.textContent = 'online · ready';
        if (r.language) statusMeta.textContent = `${r.language} · ${r.framework}`;
      } else {
        throw new Error('not ok');
      }
    } catch (e) {
      statusDot.classList.remove('online');
      statusDot.classList.add('offline');
      statusText.textContent = 'Offline';
      topbarSub.textContent = 'offline';
    }
  }

  // ─── Composer input ─────────────────────────────────────────────
  input.addEventListener('input', () => {
    sendBtn.disabled = !input.value.trim() || isSending;
    // Auto-grow textarea
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 200) + 'px';
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!sendBtn.disabled) sendMessage(input.value);
    }
  });

  composer.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!sendBtn.disabled) sendMessage(input.value);
  });

  // ─── Buttons ────────────────────────────────────────────────────
  newChatBtn.addEventListener('click', () => {
    input.value = '';
    input.style.height = 'auto';
    input.focus();
    closeSidebar();
  });

  clearBtn.addEventListener('click', async () => {
    if (!confirm('Clear all conversation history? This cannot be undone.')) return;
    try {
      await api.post('/api/clear', {});
      messagesEl.innerHTML = '';
      welcome.classList.remove('hidden');
      showToast('History cleared');
    } catch (e) {
      showToast('Failed to clear history');
    }
  });

  // Quick prompts
  $$('.qp').forEach(btn => {
    btn.addEventListener('click', () => {
      const prompt = btn.dataset.prompt;
      sendMessage(prompt);
      closeSidebar();
    });
  });

  // Welcome cards
  $$('.wc').forEach(btn => {
    btn.addEventListener('click', () => {
      sendMessage(btn.dataset.prompt);
    });
  });

  // Sidebar
  menuBtn.addEventListener('click', () => openSidebar());
  sidebarOverlay.addEventListener('click', () => closeSidebar());

  function openSidebar() {
    sidebar.classList.add('open');
    sidebarOverlay.classList.add('show');
  }
  function closeSidebar() {
    sidebar.classList.remove('open');
    sidebarOverlay.classList.remove('show');
  }

  // Info modal
  infoBtn.addEventListener('click', () => infoModal.classList.add('show'));
  modalClose.addEventListener('click', () => infoModal.classList.remove('show'));
  modalBackdrop.addEventListener('click', () => infoModal.classList.remove('show'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      infoModal.classList.remove('show');
      closeSidebar();
    }
  });

  // ─── Init ───────────────────────────────────────────────────────
  checkHealth();
  loadHistory();
  setInterval(checkHealth, 30000);  // re-check every 30s
  input.focus();

})();
