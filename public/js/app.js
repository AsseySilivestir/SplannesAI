/* =========================================================
   SplannesAI v2.0 — Frontend logic
   Auth · Multi-model chat · Voice I/O · Image generation
   ========================================================= */

(() => {
  'use strict';

  // ─── DOM refs ───────────────────────────────────────────────────
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);

  // Auth screen
  const authScreen = $('#authScreen');
  const loginForm = $('#loginForm');
  const registerForm = $('#registerForm');
  const authError = $('#authError');
  const authLoading = $('#authLoading');

  // App
  const app = $('#app');
  const chatView = $('#chatView');
  const imageView = $('#imageView');
  const chatScroll = $('#chatScroll');
  const chatInner = $('#chatInner');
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
  const topbarTitle = $('#topbarTitle');
  const toast = $('#toast');

  // User profile
  const userAvatar = $('#userAvatar');
  const userName = $('#userName');
  const userHandle = $('#userHandle');
  const logoutBtn = $('#logoutBtn');

  // Mode + model
  const modelSelect = $('#modelSelect');
  const imgModelSelect = $('#imgModelSelect');
  const modelSection = $('#modelSection');
  const imgModelSection = $('#imgModelSection');
  const quickPromptsSection = $('#quickPromptsSection');

  // Voice
  const voiceOutputToggle = $('#voiceOutputToggle');
  const micBtn = $('#micBtn');

  // Image
  const imageForm = $('#imageForm');
  const imagePrompt = $('#imagePrompt');
  const imgGenBtn = $('#imgGenBtn');
  const imageGallery = $('#imageGallery');
  const galleryEmpty = $('#galleryEmpty');

  // ─── State ───────────────────────────────────────────────────────
  let currentUser = null;
  let isSending = false;
  let currentMode = 'chat';
  let recognition = null;
  let isRecording = false;

  // ─── Token management ────────────────────────────────────────────
  const TOKEN_KEY = 'splannesai_token';
  const MODEL_KEY = 'splannesai_model';
  const VOICE_KEY = 'splannesai_voice';

  function getToken() { return localStorage.getItem(TOKEN_KEY) || ''; }
  function setToken(t) { localStorage.setItem(TOKEN_KEY, t); }
  function clearToken() { localStorage.removeItem(TOKEN_KEY); }

  function getSavedModel() { return localStorage.getItem(MODEL_KEY) || 'openai'; }
  function saveModel(m) { localStorage.setItem(MODEL_KEY, m); }

  function getSavedVoice() { return localStorage.getItem(VOICE_KEY) === 'true'; }
  function saveVoice(v) { localStorage.setItem(VOICE_KEY, v ? 'true' : 'false'); }

  // ─── API helpers ────────────────────────────────────────────────
  function authHeaders() {
    const h = {};
    const t = getToken();
    if (t) h['Authorization'] = `Bearer ${t}`;
    return h;
  }

  const api = {
    get: (path) => fetch(path, { method: 'GET', headers: authHeaders() }).then(r => r.json()),
    post: (path, body) => fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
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
  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function renderMarkdown(text) {
    let s = escapeHtml(text);
    s = s.replace(/```(\w+)?\n([\s\S]*?)```/g, (m, lang, code) =>
      `<pre><code>${code.replace(/\n$/, '')}</code></pre>`);
    s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
    s = s.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '<em>$1</em>');
    s = s.replace(/^### (.+)$/gm, '<h3>$1</h3>');
    s = s.replace(/^## (.+)$/gm, '<h2>$1</h2>');
    s = s.replace(/^# (.+)$/gm, '<h1>$1</h1>');
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener">$1</a>');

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

  // ════════════════════════════════════════════════════════════════
  //  AUTH
  // ════════════════════════════════════════════════════════════════

  function showAuthError(msg) {
    authError.textContent = msg;
    authError.classList.add('show');
  }
  function clearAuthError() {
    authError.classList.remove('show');
  }

  function showAuthLoading(show) {
    authLoading.classList.toggle('show', show);
  }

  // Tab switching
  $$('.auth-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      $$('.auth-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const target = tab.dataset.tab;
      loginForm.classList.toggle('hidden', target !== 'login');
      registerForm.classList.toggle('hidden', target !== 'register');
      clearAuthError();
    });
  });

  // Login submit
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAuthError();
    const fd = new FormData(loginForm);
    const body = { username: fd.get('username'), password: fd.get('password') };
    showAuthLoading(true);
    try {
      const r = await api.post('/api/auth/login', body);
      showAuthLoading(false);
      if (r.ok && r.token) {
        setToken(r.token);
        currentUser = r.user;
        enterApp();
      } else {
        showAuthError(r.error || 'Login failed');
      }
    } catch (err) {
      showAuthLoading(false);
      showAuthError('Network error. Is the server running?');
    }
  });

  // Register submit
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAuthError();
    const fd = new FormData(registerForm);
    const body = {
      username: fd.get('username'),
      password: fd.get('password'),
      displayName: fd.get('displayName')
    };
    showAuthLoading(true);
    try {
      const r = await api.post('/api/auth/register', body);
      showAuthLoading(false);
      if (r.ok && r.token) {
        setToken(r.token);
        currentUser = r.user;
        enterApp();
      } else {
        showAuthError(r.error || 'Registration failed');
      }
    } catch (err) {
      showAuthLoading(false);
      showAuthError('Network error. Is the server running?');
    }
  });

  // Logout
  logoutBtn.addEventListener('click', async () => {
    try { await api.post('/api/auth/logout', {}); } catch (e) {}
    clearToken();
    currentUser = null;
    messagesEl.innerHTML = '';
    imageGallery.innerHTML = '';
    imageGallery.appendChild(galleryEmpty);
    galleryEmpty.style.display = '';
    welcome.classList.remove('hidden');
    authScreen.classList.remove('hidden');
    app.classList.add('hidden');
    // Reset forms
    loginForm.reset();
    registerForm.reset();
    // Switch to login tab
    $$('.auth-tab').forEach(t => t.classList.remove('active'));
    $('.auth-tab[data-tab="login"]').classList.add('active');
    loginForm.classList.remove('hidden');
    registerForm.classList.add('hidden');
    showToast('Logged out');
  });

  // ─── Enter app after auth ───────────────────────────────────────
  async function enterApp() {
    authScreen.classList.add('hidden');
    app.classList.remove('hidden');

    // Display user info
    if (currentUser) {
      userName.textContent = currentUser.displayName || currentUser.username;
      userHandle.textContent = '@' + currentUser.username;
      userAvatar.textContent = (currentUser.displayName || currentUser.username)[0].toUpperCase();
    }

    // Restore preferences
    modelSelect.value = getSavedModel();
    voiceOutputToggle.checked = getSavedVoice();

    // Load chat history
    await loadHistory();
    // Load image gallery
    await loadImageGallery();
    // Health check
    checkHealth();
    setInterval(checkHealth, 30000);
    input.focus();
  }

  // ─── Check existing token on page load ──────────────────────────
  async function checkExistingAuth() {
    const token = getToken();
    if (!token) {
      authScreen.classList.remove('hidden');
      return;
    }
    try {
      const r = await api.get('/api/auth/me');
      if (r.ok && r.user) {
        currentUser = r.user;
        enterApp();
      } else {
        clearToken();
        authScreen.classList.remove('hidden');
      }
    } catch (e) {
      clearToken();
      authScreen.classList.remove('hidden');
    }
  }

  // ════════════════════════════════════════════════════════════════
  //  CHAT
  // ════════════════════════════════════════════════════════════════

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

  function addAIMessage(text, animate = true, speak = false) {
    const el = document.createElement('div');
    el.className = 'msg msg-ai';
    el.innerHTML = `
      <div class="avatar ai-avatar">S</div>
      <div class="bubble">
        ${renderMarkdown(text)}
        <button class="speak-btn" title="Read aloud">
          <i class="fa-solid fa-volume-high"></i> Read
        </button>
      </div>
    `;
    // Speak button
    const speakBtn = el.querySelector('.speak-btn');
    speakBtn.addEventListener('click', () => speakText(text, el));
    messagesEl.appendChild(el);
    if (animate) el.scrollIntoView({ behavior: 'smooth', block: 'end' });
    if (speak) speakText(text, el);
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
      const model = modelSelect.value;
      const r = await api.post('/api/chat', { message: text, model });
      setTyping(false);
      if (r.ok && r.reply) {
        const shouldSpeak = voiceOutputToggle.checked;
        addAIMessage(r.reply, true, shouldSpeak);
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

  // ════════════════════════════════════════════════════════════════
  //  VOICE I/O (Web Speech API)
  // ════════════════════════════════════════════════════════════════

  // ─── Text-to-Speech (output) ────────────────────────────────────
  function speakText(text, msgEl) {
    if (!('speechSynthesis' in window)) {
      showToast('Voice output not supported in this browser');
      return;
    }
    // Stop any ongoing speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    // Try to pick a pleasant voice
    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      // Prefer English voices, prefer female if available
      const enVoice = voices.find(v => v.lang.startsWith('en') && v.name.toLowerCase().includes('female'))
        || voices.find(v => v.lang.startsWith('en'))
        || voices[0];
      if (enVoice) utterance.voice = enVoice;
    }

    if (msgEl) {
      msgEl.classList.add('speaking');
      utterance.onend = () => msgEl.classList.remove('speaking');
      utterance.onerror = () => msgEl.classList.remove('speaking');
    }

    window.speechSynthesis.speak(utterance);
  }

  // Voice output toggle
  voiceOutputToggle.addEventListener('change', () => {
    saveVoice(voiceOutputToggle.checked);
    if (voiceOutputToggle.checked) {
      showToast('Voice output enabled — replies will be read aloud');
    } else {
      window.speechSynthesis.cancel();
    }
  });

  // ─── Speech Recognition (input) ─────────────────────────────────
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRecognition) {
    micBtn.classList.add('supported');
    recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onresult = (e) => {
      const text = e.results[0][0].transcript;
      input.value = text;
      input.dispatchEvent(new Event('input'));
      input.focus();
    };
    recognition.onerror = (e) => {
      console.error('Speech recognition error:', e.error);
      isRecording = false;
      micBtn.classList.remove('recording');
      micBtn.innerHTML = '<i class="fa-solid fa-microphone"></i>';
      if (e.error !== 'aborted') {
        showToast('Voice input error: ' + e.error);
      }
    };
    recognition.onend = () => {
      isRecording = false;
      micBtn.classList.remove('recording');
      micBtn.innerHTML = '<i class="fa-solid fa-microphone"></i>';
    };
  }

  micBtn.addEventListener('click', () => {
    if (!recognition) {
      showToast('Voice input not supported in this browser');
      return;
    }
    if (isRecording) {
      recognition.stop();
    } else {
      try {
        recognition.start();
        isRecording = true;
        micBtn.classList.add('recording');
        micBtn.innerHTML = '<i class="fa-solid fa-stop"></i>';
      } catch (e) {
        console.error(e);
      }
    }
  });

  // ════════════════════════════════════════════════════════════════
  //  IMAGE GENERATION
  // ════════════════════════════════════════════════════════════════

  imageForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const prompt = imagePrompt.value.trim();
    if (!prompt) return;
    if (isSending) return;

    isSending = true;
    imgGenBtn.disabled = true;
    imagePrompt.value = '';

    // Create placeholder card
    const card = createImageCard({
      prompt,
      url: null,
      model: imgModelSelect.value,
      loading: true
    });
    imageGallery.insertBefore(card, imageGallery.firstChild);
    galleryEmpty.style.display = 'none';

    try {
      const r = await api.post('/api/image/generate', {
        prompt,
        width: 1024,
        height: 1024,
        model: imgModelSelect.value
      });

      if (r.ok && r.image) {
        // Replace placeholder with actual image
        updateImageCard(card, r.image);
      } else {
        card.querySelector('.img-placeholder').innerHTML =
          `<i class="fa-solid fa-triangle-exclamation"></i><span>${r.error || 'Failed'}</span>`;
      }
    } catch (e) {
      card.querySelector('.img-placeholder').innerHTML =
        '<i class="fa-solid fa-triangle-exclamation"></i><span>Network error</span>';
    } finally {
      isSending = false;
      imgGenBtn.disabled = false;
    }
  });

  function createImageCard(img) {
    const card = document.createElement('div');
    card.className = 'img-card';

    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'img-thumb-wrap';

    if (img.loading) {
      thumbWrap.innerHTML = `
        <div class="img-placeholder">
          <div class="spinner"></div>
          <span>Generating…</span>
        </div>
      `;
    } else {
      thumbWrap.innerHTML = `
        <img src="${img.url}" alt="${escapeHtml(img.prompt)}" />
        <div class="img-actions">
          <a class="img-action" href="${img.url}" target="_blank" download title="Download">
            <i class="fa-solid fa-download"></i>
          </a>
          <button class="img-action" title="Reuse prompt" data-prompt="${escapeHtml(img.prompt)}">
            <i class="fa-solid fa-rotate-right"></i>
          </button>
        </div>
      `;
    }

    const info = document.createElement('div');
    info.className = 'img-info';
    info.innerHTML = `
      <div class="img-prompt">${escapeHtml(img.prompt)}</div>
      <div class="img-meta">
        <span class="badge">${img.model || 'flux'}</span>
        <span>${img.width || 1024}×${img.height || 1024}</span>
      </div>
    `;

    card.appendChild(thumbWrap);
    card.appendChild(info);
    return card;
  }

  function updateImageCard(card, img) {
    const thumbWrap = card.querySelector('.img-thumb-wrap');
    thumbWrap.innerHTML = `
      <img src="${img.url}" alt="${escapeHtml(img.prompt)}" />
      <div class="img-actions">
        <a class="img-action" href="${img.url}" target="_blank" download title="Download">
          <i class="fa-solid fa-download"></i>
        </a>
        <button class="img-action" title="Reuse prompt" data-prompt="${escapeHtml(img.prompt)}">
          <i class="fa-solid fa-rotate-right"></i>
        </button>
      </div>
    `;
    // Wire up reuse button
    const reuseBtn = thumbWrap.querySelector('[data-prompt]');
    if (reuseBtn) {
      reuseBtn.addEventListener('click', () => {
        imagePrompt.value = reuseBtn.dataset.prompt;
        imagePrompt.focus();
      });
    }
  }

  async function loadImageGallery() {
    try {
      const r = await api.get('/api/image/list');
      if (r.ok && r.images && r.images.length > 0) {
        galleryEmpty.style.display = 'none';
        r.images.forEach(img => {
          const card = createImageCard(img);
          imageGallery.appendChild(card);
        });
      }
    } catch (e) {
      console.warn('Image gallery load failed', e);
    }
  }

  // ════════════════════════════════════════════════════════════════
  //  MODE SWITCHING
  // ════════════════════════════════════════════════════════════════

  $$('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      $$('.mode-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const mode = btn.dataset.mode;
      switchMode(mode);
    });
  });

  function switchMode(mode) {
    currentMode = mode;
    if (mode === 'chat') {
      chatView.classList.remove('hidden');
      imageView.classList.add('hidden');
      modelSection.classList.remove('hidden');
      imgModelSection.classList.add('hidden');
      quickPromptsSection.classList.remove('hidden');
      topbarTitle.textContent = 'SplannesAI Chat';
      input.placeholder = 'Message SplannesAI…';
      input.focus();
    } else {
      chatView.classList.add('hidden');
      imageView.classList.remove('hidden');
      modelSection.classList.add('hidden');
      imgModelSection.classList.remove('hidden');
      quickPromptsSection.classList.add('hidden');
      topbarTitle.textContent = 'Image Generation';
      imagePrompt.focus();
    }
    closeSidebar();
  }

  // ════════════════════════════════════════════════════════════════
  //  COMPOSER & CONTROLS
  // ════════════════════════════════════════════════════════════════

  input.addEventListener('input', () => {
    sendBtn.disabled = !input.value.trim() || isSending;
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

  // Model selector
  modelSelect.addEventListener('change', () => {
    saveModel(modelSelect.value);
    showToast(`Switched to ${modelSelect.options[modelSelect.selectedIndex].text}`);
  });

  // New chat
  newChatBtn.addEventListener('click', () => {
    input.value = '';
    input.style.height = 'auto';
    input.focus();
    closeSidebar();
  });

  // Clear history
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
      sendMessage(btn.dataset.prompt);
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
      // Stop voice recording if active
      if (isRecording && recognition) recognition.stop();
    }
  });

  // ════════════════════════════════════════════════════════════════
  //  INIT
  //════════════════════════════════════════════════════════════════

  // Preload voices (Chrome needs this)
  if ('speechSynthesis' in window) {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
  }

  // Check if already authenticated
  checkExistingAuth();

})();
