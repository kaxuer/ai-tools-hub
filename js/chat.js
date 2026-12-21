/* AI/HUB Grok Chat — voice + sidebar + memory */
(function () {
  const ENDPOINT = '/api/chat';
  const STORAGE_KEY = 'aihub-chat-history-v1';
  const CLOSED_MESSAGE = '本站 AI 助手暂时关闭，请稍后再来。工具、教程和账号功能可以继续使用。';
  const LOGIN_TITLE = '请先登录';
  const LOGIN_BODY = '未登录可以免费发送 3 条消息。请注册并登录后继续免费使用。';
  const DAILY_TITLE = '今日免费额度已用完';
  const DAILY_BODY = '登录后每天可免费发送 6 条消息。你可以明天再来，或现在付费继续使用。';
  const PAY_TITLE = '付费使用';
  const PAY_BODY = '付费通道还没有开通。这里会预留付款入口，目前不能收款，也不会自动开通付费额度。';
  let siteAiClosed = false;
  let quotaState = null;
  let gateMode = '';

  const fab = document.createElement('button');
  fab.className = 'chat-fab';
  fab.setAttribute('aria-label', '打开 AI 助手');
  fab.innerHTML = `<div class="pulse"></div><div class="ring"></div><div class="ring2"></div><div class="core">AI</div>`;
  document.body.appendChild(fab);

  const panel = document.createElement('div');
  panel.className = 'chat-panel';
  panel.hidden = true;
  panel.innerHTML = `
    <button class="chat-sidebar-toggle" type="button" aria-label="展开功能栏">☰</button>
    <aside class="chat-sidebar">
      <button type="button" class="new-chat" id="new-chat">＋ 新对话</button>
      <div class="section-title">最近对话</div>
      <div class="session-list" id="session-list"></div>
      <div class="section-title">工具</div>
      <button type="button" data-view="prompts">提示词模板</button>
      <button type="button" data-view="nav">站内导航</button>
      <button type="button" data-view="settings">设置</button>
    </aside>
    <div class="chat-main">
      <div class="chat-header">
        <div class="chat-brand">
          <div class="chat-avatar" aria-hidden="true">晓</div>
          <div>
            <strong>佛晓 · 本站助手</strong>
            <span id="chat-subtitle">写代码 · 做网站 · PPT</span>
          </div>
        </div>
        <div class="chat-header-meta">
          <span class="chat-quota" id="chat-quota">免费体验</span>
          <button class="chat-close" aria-label="关闭">×</button>
        </div>
      </div>
      <div class="chat-view" id="chat-view" hidden></div>
      <div class="chat-quick" id="chat-quick">
        <button type="button" data-prompt="请用 HTML+CSS+JS 写一个简单的单页网站，主题是：">做网站</button>
        <button type="button" data-prompt="请用 Python 写一个小程序，功能是：">写程序</button>
        <button type="button" data-prompt="请生成一份 PPT 大纲（含每页标题和要点），主题是：">PPT大纲</button>
        <button type="button" data-prompt="请帮我设计一个移动 App 的主要页面和功能流程，产品是：">做App</button>
        <button type="button" data-prompt="请总结下面内容：">总结</button>
        <button type="button" data-prompt="请改写下面内容，使其更专业：">改写</button>
      </div>
      <div class="chat-messages" id="chat-messages">
        <div class="chat-welcome">
          <strong>需要我帮你做什么？</strong>
          未登录可免费试用 3 条。登录后每天 6 条。支持语音、上传文件和代码示例。
        </div>
      </div>
      <div class="voice-status" id="voice-status"></div>
      <div class="file-preview" id="file-preview" hidden></div>
      <form class="chat-input-area" id="chat-form">
        <button class="chat-mic" type="button" id="chat-mic" title="语音输入">🎤</button>
        <textarea id="chat-input" rows="1" placeholder="输入问题，Enter 发送" aria-label="输入消息"></textarea>
        <button class="chat-upload" type="button" id="chat-upload-btn" title="上传文件">上传</button>
        <button class="chat-send" type="submit">发送</button>
        <input type="file" id="chat-file" accept=".txt,.md,.json,.csv,image/png,image/jpeg,image/webp" hidden>
      </form>
      <div class="chat-gate" id="chat-gate" hidden>
        <div class="chat-gate-card" role="dialog" aria-modal="true" aria-labelledby="chat-gate-title">
          <h3 id="chat-gate-title"></h3>
          <p id="chat-gate-body"></p>
          <div class="chat-gate-actions" id="chat-gate-actions"></div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(panel);

  const messagesEl = panel.querySelector('#chat-messages');
  const form = panel.querySelector('#chat-form');
  const input = panel.querySelector('#chat-input');
  const closeBtn = panel.querySelector('.chat-close');
  const uploadBtn = panel.querySelector('#chat-upload-btn');
  const fileInput = panel.querySelector('#chat-file');
  const previewEl = panel.querySelector('#file-preview');
  const micBtn = panel.querySelector('#chat-mic');
  const voiceStatus = panel.querySelector('#voice-status');
  const quickBtns = panel.querySelectorAll('#chat-quick button');
  const sidebarBtns = panel.querySelectorAll('.chat-sidebar button');

  const SKEY = 'aihub-chat-sessions-v2';
  const SETKEY = 'aihub-chat-settings-v1';
  const LANG_MAP = { zh: 'zh-CN', en: 'en-US', ja: 'ja-JP', ko: 'ko-KR' };
  let settings = { voiceLang: 'zh', speak: false };
  try { settings = Object.assign(settings, JSON.parse(localStorage.getItem(SETKEY) || '{}')); } catch (e) {}
  const saveSettings = () => { try { localStorage.setItem(SETKEY, JSON.stringify(settings)); } catch (e) {} };

  let store = { cur: null, list: [] };
  let pendingFile = null;
  let recognition = null;
  let isRecording = false;
  const cur = () => store.list.find(x => x.id === store.cur);
  const flat = (m) => Array.isArray(m.content)
    ? m.content.filter(x => x.type === 'text').map(x => x.text).join('\n') + (m.content.some(x => x.type === 'image_url') ? '\n[图片]' : '')
    : m.content;
  function newSession(msgs) {
    const x = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), title: '新对话', t: Date.now(), msgs: msgs || [] };
    store.list.unshift(x); store.cur = x.id; return x;
  }
  try {
    const saved = JSON.parse(localStorage.getItem(SKEY) || 'null');
    if (saved && Array.isArray(saved.list)) store = saved;
  } catch (e) { console.warn('load sessions failed', e); }
  if (!store.list.length) {                       // 把旧版的单条对话记录迁移过来
    let old = [];
    try { old = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch (e) {}
    newSession(Array.isArray(old) ? old.map(m => ({ role: m.role, content: flat(m) })) : []);
  }
  if (!cur()) store.cur = store.list[0].id;
  store.list.forEach(x => { x.msgs = (x.msgs || []).map(m => ({ role: m.role, content: flat(m) })); });
  let history = cur().msgs;
  store.list.forEach(x => {                         // 给迁移来的旧对话补上标题
    if (x.title === '新对话') { const f = x.msgs.find(m => m.role === 'user'); if (f) x.title = String(flat(f)).replace(/\s+/g, ' ').trim().slice(0, 18) || '新对话'; }
  });

  function saveHistory() {
    store.list.forEach(x => {
      if (x.msgs.length > 60) x.msgs.splice(0, x.msgs.length - 60);
      if (x.title === '新对话') {
        const f = x.msgs.find(m => m.role === 'user');
        if (f) x.title = String(flat(f)).replace(/\s+/g, ' ').trim().slice(0, 18) || '新对话';
      }
    });
    const c = cur(); c.t = Date.now();
    const keep = store.list.slice(0, 30); if (!keep.includes(c)) keep.push(c); store.list = keep;
    try {
      localStorage.setItem(SKEY, JSON.stringify(store, (k, v) => k === 'content' && Array.isArray(v) ? flat({ content: v }) : v));
    } catch (e) { console.warn('save history failed', e); }
    renderSessions();
  }

  function setPanelOpen(open) {
    panel.hidden = !open;
    fab.hidden = open;
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) {
      refreshQuota();
      input.focus();
    }
  }
  fab.addEventListener('click', () => setPanelOpen(panel.hidden));
  closeBtn.addEventListener('click', () => setPanelOpen(false));

  input.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 100) + 'px';
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      form.requestSubmit();
    }
  });
  window.addEventListener('hashchange', () => { if (!panel.hidden) refreshQuota(); });
  window.addEventListener('focus', () => { if (!panel.hidden) refreshQuota(); });

  quickBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      input.value = btn.dataset.prompt + (input.value ? '\n' + input.value : '');
      input.focus();
      input.dispatchEvent(new Event('input'));
    });
  });

  const toggleBtn = panel.querySelector('.chat-sidebar-toggle');
  const isMobile = () => window.innerWidth < 640;
  const collapseOnMobile = () => { if (isMobile()) { panel.classList.add('sidebar-collapsed'); toggleBtn.textContent = '☰'; } };
  toggleBtn.addEventListener('click', () => {
    panel.classList.toggle('sidebar-collapsed');
    toggleBtn.textContent = panel.classList.contains('sidebar-collapsed') ? '☰' : '×';
  });
  if (isMobile()) panel.classList.add('sidebar-collapsed');

  const listEl = panel.querySelector('#session-list');
  const viewEl = panel.querySelector('#chat-view');
  const toolBtns = panel.querySelectorAll('.chat-sidebar [data-view]');

  function renderMessages() {
    messagesEl.innerHTML = '';
    if (siteAiClosed) {
      messagesEl.innerHTML = '<div class="chat-welcome"><strong>AI 助手暂时关闭</strong>' + CLOSED_MESSAGE + '</div>';
      return;
    }
    if (!history.length) {
      messagesEl.innerHTML = '<div class="chat-welcome"><strong>需要我帮你做什么？</strong>未登录可免费试用 3 条。登录后每天 6 条。对话会自动保存在本机。</div>';
      return;
    }
    history.forEach(m => { if (m.role === 'user' || m.role === 'assistant') addMessage(m.role === 'user' ? 'user' : 'bot', String(m.content || ''), null); });
  }
  function applyClosedUi() {
    siteAiClosed = true;
    const subtitle = panel.querySelector('#chat-subtitle');
    if (subtitle) subtitle.textContent = '暂时关闭 · 工具、教程和账号仍可使用';
    const quotaEl = panel.querySelector('#chat-quota');
    if (quotaEl) { quotaEl.textContent = '暂时关闭'; quotaEl.className = 'chat-quota block'; }
    input.disabled = true;
    input.placeholder = 'AI 助手暂时关闭';
    form.querySelector('.chat-send').disabled = true;
    uploadBtn.disabled = true;
    micBtn.disabled = true;
    micBtn.title = 'AI 助手暂时关闭';
    quickBtns.forEach(btn => { btn.disabled = true; });
    hideGate();
    renderMessages();
  }
  const gateEl = panel.querySelector('#chat-gate');
  const quotaEl = panel.querySelector('#chat-quota');
  function hideGate() {
    gateMode = '';
    if (gateEl) gateEl.hidden = true;
    panel.classList.remove('gate-open');
  }
  function showGate(mode) {
    if (!gateEl || siteAiClosed) return;
    gateMode = mode;
    panel.classList.add('gate-open');
    const title = panel.querySelector('#chat-gate-title');
    const body = panel.querySelector('#chat-gate-body');
    const actions = panel.querySelector('#chat-gate-actions');
    if (mode === 'pay') {
      title.textContent = PAY_TITLE;
      body.textContent = PAY_BODY;
      actions.innerHTML = '<button type="button" class="primary" data-gate="close">我知道了</button>';
    } else if (mode === 'daily') {
      title.textContent = DAILY_TITLE;
      body.textContent = DAILY_BODY;
      actions.innerHTML = '<button type="button" class="secondary" data-gate="close">明天再来</button><button type="button" class="primary" data-gate="pay">现在付费</button>';
    } else {
      title.textContent = LOGIN_TITLE;
      body.textContent = LOGIN_BODY;
      actions.innerHTML = '<a class="primary" href="/#/auth/login">去登录</a><a class="secondary" href="/#/auth/register">免费注册</a>';
    }
    gateEl.hidden = false;
    messagesEl.scrollTop = messagesEl.scrollHeight;
    actions.querySelectorAll('[data-gate]').forEach(btn => {
      btn.onclick = () => {
        if (btn.dataset.gate === 'pay') showGate('pay');
        else hideGate();
      };
    });
    actions.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => { setPanelOpen(false); });
    });
  }
  function applyQuota(quota) {
    quotaState = quota || null;
    if (!quotaEl || siteAiClosed) return;
    quotaEl.className = 'chat-quota';
    if (!quota) { quotaEl.textContent = '免费体验'; return; }
    if (quota.paid) { quotaEl.textContent = '已开通付费'; return; }
    if (quota.loggedIn) {
      const left = Number(quota.remaining);
      quotaEl.textContent = left > 0 ? `今日还剩 ${left} 条` : '今日额度已用完';
      if (left <= 0) { quotaEl.classList.add('block'); showGate('daily'); }
      else if (left <= 2) quotaEl.classList.add('warn');
      else if (gateMode === 'daily' || gateMode === 'login') hideGate();
      return;
    }
    const left = Number(quota.remaining);
    quotaEl.textContent = left > 0 ? `还可试用 ${left} 条` : '请登录后继续';
    if (left <= 0) { quotaEl.classList.add('block'); showGate('login'); }
    else if (left <= 1) quotaEl.classList.add('warn');
    else if (gateMode === 'login') hideGate();
  }
  async function refreshQuota() {
    if (siteAiClosed) return;
    try {
      const res = await fetch(ENDPOINT, { method: 'GET', headers: { Accept: 'application/json' }, credentials: 'same-origin' });
      const data = await res.json().catch(() => ({}));
      if (data && data.enabled === false) { applyClosedUi(); return; }
      if (data && data.quota) applyQuota(data.quota);
    } catch (e) {}
  }
  function renderSessions() {
    listEl.innerHTML = '';
    store.list.forEach(x => {
      const row = document.createElement('div');
      row.className = 'session' + (x.id === store.cur ? ' active' : '');
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = x.title; b.title = x.title;
      b.onclick = () => { store.cur = x.id; history = x.msgs; closeView(); renderMessages(); renderSessions(); collapseOnMobile(); };
      const d = document.createElement('button');
      d.type = 'button'; d.className = 'del'; d.textContent = '×'; d.setAttribute('aria-label', '删除这条对话');
      d.onclick = (ev) => {
        ev.stopPropagation();
        if (!confirm('删除这条对话？')) return;
        store.list = store.list.filter(i => i.id !== x.id);
        if (!store.list.length) newSession([]);
        if (!cur()) store.cur = store.list[0].id;
        history = cur().msgs; saveHistory(); renderMessages();
      };
      row.append(b, d); listEl.appendChild(row);
    });
  }
  function startNew() {
    if (history.length) { newSession([]); history = cur().msgs; saveHistory(); renderMessages(); }
    closeView(); collapseOnMobile(); input.focus();
  }
  panel.querySelector('#new-chat').addEventListener('click', startNew);

  function closeView() { panel.classList.remove('view-open'); viewEl.hidden = true; toolBtns.forEach(b => b.classList.remove('active')); }
  const PROMPTS = {
    '写代码': ['请检查下面这段代码有什么问题，并给出修改后的完整代码：', '请把下面的需求拆成开发步骤，并给出每一步的示例代码：', '请逐行解释下面这段代码是做什么的：', '请用 Python 写一个脚本，功能是：'],
    '做网站': ['请用 HTML+CSS+JS 做一个响应式单页网站，风格是深色科技感，主题是：', '请为我的网站写 SEO 标题、描述和关键词，网站内容是：', '请帮我设计这个网站的页面结构和导航：'],
    'PPT 与文档': ['请生成一份 PPT 大纲（每页标题加 3 个要点），主题是：', '请把下面内容整理成会议纪要（结论、待办、负责人）：', '请把下面内容改写成给领导看的汇报版本：'],
    '学习': ['请用通俗的话解释下面的概念，并举 3 个生活中的例子：', '请为我制定一个 7 天学习计划，目标是：', '请出 5 道选择题，检验我对下面内容的理解：'],
    '翻译': ['请把下面内容翻译成地道的英文，并说明用词理由：', '请把下面内容翻译成日语，语气礼貌：', '请把下面内容翻译成中文，保持原文格式：']
  };
  const NAV = [['工具库', '#/'], ['新手入门', '#/start'], ['按职业找工具', '#/careers'], ['场景教程', '#/tutorials'], ['工具对比', '#/compare'], ['帮我选', '#/pick'], ['我的账号', '#/account']];
  const esc = (t) => String(t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  function openView(name) {
    let html = '';
    if (name === 'prompts') {
      html = '<h3>提示词模板</h3><p class="hint">点一下就会填进输入框，补全冒号后面的内容再发送。</p>' +
        Object.entries(PROMPTS).map(([cat, arr]) => `<div class="pcat">${cat}</div>` + arr.map(t => `<button type="button" class="ptpl" data-p="${esc(t)}">${esc(t)}</button>`).join('')).join('');
    } else if (name === 'nav') {
      html = '<h3>站内导航</h3><p class="hint">不用关掉助手就能跳到网站的其他页面。</p>' +
        NAV.map(([t, h]) => `<button type="button" class="ptpl" data-go="${h}">${t} →</button>`).join('');
    } else {
      html = `<h3>设置</h3>
        <label class="srow">语音输入语言<select id="set-lang">${[['zh', '中文'], ['en', 'English'], ['ja', '日本語'], ['ko', '한국어']].map(([v, t]) => `<option value="${v}"${settings.voiceLang === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
        <label class="srow"><input type="checkbox" id="set-speak"${settings.speak ? ' checked' : ''}> 朗读 AI 的回复</label>
        <p class="hint">语音输入：录音只用于本次转写，本站不保存录音。</p>
        <div class="sbtns"><button type="button" id="set-copy">复制当前对话（Markdown）</button><button type="button" id="set-clear">清空当前对话</button><button type="button" id="set-clearall" class="danger">删除全部对话</button></div>
        <p class="hint" id="set-msg" role="status"></p>`;
    }
    viewEl.innerHTML = html;
    panel.classList.add('view-open'); viewEl.hidden = false;
    toolBtns.forEach(b => b.classList.toggle('active', b.dataset.view === name));
    viewEl.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
      input.value = b.dataset.p + (input.value ? '\n' + input.value : '');
      closeView(); input.focus(); input.dispatchEvent(new Event('input'));
    });
    viewEl.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { location.hash = b.dataset.go; setPanelOpen(false); });
    if (name === 'settings') {
      const msg = viewEl.querySelector('#set-msg');
      viewEl.querySelector('#set-lang').onchange = (e) => { settings.voiceLang = e.target.value; saveSettings(); };
      viewEl.querySelector('#set-speak').onchange = (e) => { settings.speak = e.target.checked; saveSettings(); if (!settings.speak && 'speechSynthesis' in window) speechSynthesis.cancel(); };
      viewEl.querySelector('#set-copy').onclick = () => {
        const md = '# ' + cur().title + '\n\n' + history.filter(m => m.role !== 'system').map(m => (m.role === 'user' ? '**我：**' : '**AI：**') + '\n\n' + flat(m)).join('\n\n');
        (navigator.clipboard ? navigator.clipboard.writeText(md) : Promise.reject()).then(() => { msg.textContent = '已复制到剪贴板。'; }).catch(() => { msg.textContent = '复制失败，请长按对话内容手动复制。'; });
      };
      viewEl.querySelector('#set-clear').onclick = () => { if (confirm('清空当前这条对话？')) { history.length = 0; cur().title = '新对话'; saveHistory(); renderMessages(); closeView(); } };
      viewEl.querySelector('#set-clearall').onclick = () => {
        if (!confirm('确定删除全部对话记录吗？此操作无法恢复。')) return;
        store.list = []; newSession([]); history = cur().msgs; saveHistory(); renderMessages(); closeView();
      };
    }
  }
  toolBtns.forEach(b => b.addEventListener('click', () => { openView(b.dataset.view); collapseOnMobile(); }));
  renderMessages(); renderSessions();

  uploadBtn.addEventListener('click', () => fileInput.click());

  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { alert('文件请小于 8MB'); fileInput.value = ''; return; }
    const reader = new FileReader();
    reader.onload = () => {
      pendingFile = { name: file.name, type: file.type, content: reader.result };
      previewEl.hidden = false;
      previewEl.innerHTML = `<span>已选：${file.name}</span> <button type="button" id="clear-file">×</button>`;
      previewEl.querySelector('#clear-file').onclick = () => {
        pendingFile = null; previewEl.hidden = true; fileInput.value = '';
      };
    };
    if (file.type.startsWith('image/')) reader.readAsDataURL(file);
    else reader.readAsText(file);
  });

  // ---- 语音输入：录音 → 本站 /api/transcribe（Whisper）→ 文字；云端不可用时回退到浏览器自带识别 ----
  const AC = window.AudioContext || window.webkitAudioContext;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const canRecord = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && AC);
  const MAX_SEC = 60;
  let serverSttOk = true, rec = null;
  const say = (t) => { voiceStatus.textContent = t; };
  const setMic = (on) => { isRecording = on; micBtn.classList.toggle('recording', on); micBtn.textContent = on ? '⏹' : '🎤'; };
  const micError = (err) => {
    const n = err && err.name;
    if (n === 'NotAllowedError' || n === 'SecurityError') return '麦克风权限被拒绝。请在手机「设置」里允许本应用或浏览器使用麦克风，然后完全关闭并重新打开应用。';
    if (n === 'NotFoundError') return '没有找到麦克风设备。';
    if (n === 'NotReadableError') return '麦克风正被其他应用占用，请关闭后重试。';
    return '无法使用麦克风：' + ((err && err.message) || n || '未知错误');
  };

  function encodeWav(chunks, inRate) {              // 16kHz 单声道 16 位 WAV，所有设备通用
    let len = 0; chunks.forEach(c => { len += c.length; });
    if (!len) return null;
    const all = new Float32Array(len); let o = 0; chunks.forEach(c => { all.set(c, o); o += c.length; });
    const outRate = 16000, ratio = inRate / outRate, n = Math.floor(len / ratio), pcm = new Int16Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.floor(i * ratio), b = Math.min(len, Math.floor((i + 1) * ratio));
      let sum = 0; for (let j = a; j < b; j++) sum += all[j];
      const v = Math.max(-1, Math.min(1, sum / Math.max(1, b - a)));
      pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
    }
    const buf = new ArrayBuffer(44 + pcm.length * 2), dv = new DataView(buf);
    const w = (pos, str) => { for (let i = 0; i < str.length; i++) dv.setUint8(pos + i, str.charCodeAt(i)); };
    w(0, 'RIFF'); dv.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVEfmt '); dv.setUint32(16, 16, true);
    dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, outRate, true); dv.setUint32(28, outRate * 2, true);
    dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, pcm.length * 2, true);
    new Int16Array(buf, 44).set(pcm);
    return new Blob([buf], { type: 'audio/wav' });
  }

  async function startRecording() {
    if (!window.isSecureContext) { say('语音输入需要通过 https 访问。'); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (err) { say(micError(err)); return; }
    const ctx = new AC();
    try { await ctx.resume(); } catch (e) {}
    const src = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const mute = ctx.createGain(); mute.gain.value = 0;      // 不回放，避免啸叫
    const chunks = []; let level = 0;
    proc.onaudioprocess = (e) => {
      const d = e.inputBuffer.getChannelData(0); chunks.push(new Float32Array(d));
      let m = 0; for (let i = 0; i < d.length; i += 64) m = Math.max(m, Math.abs(d[i])); level = m;
    };
    src.connect(proc); proc.connect(mute); mute.connect(ctx.destination);
    const t0 = Date.now(); setMic(true);
    const tick = setInterval(() => {
      const sec = Math.floor((Date.now() - t0) / 1000);
      say('正在录音 ' + sec + ' 秒（再点一次结束）' + (level < 0.01 && sec >= 2 ? ' · 没听到声音，请靠近麦克风' : ''));
      if (sec >= MAX_SEC) stopRecording();
    }, 300);
    rec = { stream, ctx, src, proc, mute, chunks, tick, rate: ctx.sampleRate };
  }

  async function stopRecording() {
    if (!rec) return;
    const r = rec; rec = null; clearInterval(r.tick); setMic(false);
    try { r.proc.disconnect(); r.src.disconnect(); r.mute.disconnect(); } catch (e) {}
    r.stream.getTracks().forEach(t => t.stop());
    try { await r.ctx.close(); } catch (e) {}
    const wav = encodeWav(r.chunks, r.rate);
    if (!wav || wav.size < 8000) { say('录音太短，没有识别到内容。'); return; }
    say('识别中…');
    try {
      const res = await fetch('/api/transcribe?lang=' + encodeURIComponent(settings.voiceLang), { method: 'POST', headers: { 'Content-Type': 'audio/wav' }, body: wav });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { const e = new Error(data.error || '识别失败'); e.status = res.status; e.code = data.code; throw e; }
      if (!data.text) { say('没有听清，请再说一次。'); return; }
      input.value = (input.value + ' ' + data.text).trim();
      input.dispatchEvent(new Event('input')); input.focus(); say('');
    } catch (err) {
      if (err.code === 'SITE_AI_DISABLED' || err.message === CLOSED_MESSAGE) { applyClosedUi(); say(CLOSED_MESSAGE); }
      else if ((err.status === 503 || err.status === 404) && SR) { serverSttOk = false; say('云端识别暂不可用，已切换为浏览器自带识别，请再点一次麦克风。'); }
      else say(err.message || '识别失败，请重试');
    }
  }

  function startBrowserRecognition() {
    if (!SR) { say('当前浏览器不支持语音输入。'); return; }
    recognition = new SR();
    recognition.lang = LANG_MAP[settings.voiceLang] || 'zh-CN';
    recognition.interimResults = true; recognition.continuous = false;
    recognition.onresult = (e) => {
      let interim = '', fin = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) fin += t; else interim += t;
      }
      if (fin) { input.value = (input.value + ' ' + fin).trim(); input.dispatchEvent(new Event('input')); }
      say(interim ? '识别中：' + interim : '');
    };
    recognition.onerror = (e) => {
      const m = { 'not-allowed': '麦克风权限被拒绝，请在系统设置里允许后重试。', 'service-not-allowed': '系统不允许使用语音识别，请在设置里开启。', network: '浏览器自带的语音识别连不上服务（它依赖 Google 服务）。', 'no-speech': '没有听到声音，请靠近麦克风再试。', 'audio-capture': '没有找到麦克风设备。' };
      say(m[e.error] || '语音识别出错：' + e.error); setMic(false);
    };
    recognition.onend = () => { setMic(false); recognition = null; };
    setMic(true); say('正在听…');
    try { recognition.start(); } catch (err) { setMic(false); recognition = null; say('无法启动语音识别，请重试。'); }
  }

  if (!canRecord && !SR) { micBtn.disabled = true; micBtn.title = '当前浏览器不支持语音输入'; }
  micBtn.addEventListener('click', () => {
    if (siteAiClosed) { say(CLOSED_MESSAGE); return; }
    if (isRecording) { if (recognition) recognition.stop(); else stopRecording(); return; }
    if (canRecord && serverSttOk) startRecording(); else startBrowserRecognition();
  });

  function speakText(t) {
    if (!settings.speak || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(t).replace(/```[\s\S]*?```/g, '（代码略）').slice(0, 500));
    u.lang = LANG_MAP[settings.voiceLang] || 'zh-CN'; speechSynthesis.speak(u);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (siteAiClosed) { renderMessages(); return; }
    if (quotaState && quotaState.remaining === 0) {
      showGate(quotaState.loggedIn ? 'daily' : 'login');
      return;
    }
    const mine = history;
    const text = input.value.trim();
    if (!text && !pendingFile) return;

    const displayText = text || `(上传了文件：${pendingFile?.name})`;
    const pendingSnapshot = pendingFile;
    addMessage('user', displayText, pendingFile?.type?.startsWith('image/') ? pendingFile.content : null);

    const payloadMessages = [...history];
    const userContent = [];
    if (pendingFile) {
      if (pendingFile.type.startsWith('image/')) {
        userContent.push({ type: 'image_url', image_url: { url: pendingFile.content } });
      } else {
        userContent.push({ type: 'text', text: `【上传文件：${pendingFile.name}】\n${pendingFile.content.slice(0, 15000)}` });
      }
    }
    if (text) userContent.push({ type: 'text', text });

    if (userContent.length === 1 && userContent[0].type === 'text') {
      payloadMessages.push({ role: 'user', content: userContent[0].text });
    } else {
      payloadMessages.push({ role: 'user', content: userContent });
    }

    history.push(payloadMessages[payloadMessages.length - 1]);
    input.value = '';
    input.style.height = 'auto';
    pendingFile = null;
    previewEl.hidden = true;
    fileInput.value = '';
    saveHistory();

    const thinking = addMessage('bot', '正在思考…', null, true);
    form.querySelector('.chat-send').disabled = true;

    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ messages: payloadMessages.slice(-8) })
      });
      const data = await res.json();
      if (!res.ok) {
        const e = new Error(data.error || '请求失败');
        e.code = data.code;
        e.quota = data.quota;
        throw e;
      }
      const reply = data.reply || data.content || '没有收到回复';
      thinking.remove();
      if (mine === history) { addMessage('bot', reply); speakText(reply); }
      mine.push({ role: 'assistant', content: reply });
      saveHistory();
      if (data.quota) applyQuota(data.quota);
    } catch (err) {
      thinking.remove();
      if (err.code === 'CHAT_LOGIN_REQUIRED' || err.code === 'CHAT_DAILY_LIMIT') {
        const last = messagesEl.querySelector('.chat-msg.user:last-of-type');
        if (last) last.remove();
        if (mine.length && mine[mine.length - 1].role === 'user') mine.pop();
        saveHistory();
        input.value = text;
        pendingFile = pendingSnapshot;
        if (pendingSnapshot) {
          previewEl.hidden = false;
          previewEl.innerHTML = `<span>已选：${pendingSnapshot.name}</span> <button type="button" id="clear-file">×</button>`;
          previewEl.querySelector('#clear-file').onclick = () => {
            pendingFile = null; previewEl.hidden = true; fileInput.value = '';
          };
        }
        if (err.quota) applyQuota(err.quota);
        showGate(err.code === 'CHAT_DAILY_LIMIT' ? 'daily' : 'login');
      } else if (err.code === 'SITE_AI_DISABLED' || err.message === CLOSED_MESSAGE) {
        applyClosedUi();
        addMessage('bot', CLOSED_MESSAGE);
      } else {
        addMessage('bot', '暂时无法连接助手：' + err.message);
      }
    } finally {
      if (!siteAiClosed) form.querySelector('.chat-send').disabled = false;
    }
  });

  function addMessage(role, text, imageDataUrl, isThinking) {
    const welcome = messagesEl.querySelector('.chat-welcome');
    if (welcome) welcome.remove();
    const el = document.createElement('div');
    el.className = 'chat-msg ' + role + (isThinking ? ' thinking' : '');
    if (imageDataUrl) {
      const img = document.createElement('img');
      img.src = imageDataUrl;
      el.appendChild(img);
    }
    if (text) {
      const parts = text.split(/```(\w*)\n?([\s\S]*?)```/g);
      if (parts.length > 1) {
        for (let i = 0; i < parts.length; i++) {
          if (i % 3 === 2) {
            const pre = document.createElement('pre');
            pre.textContent = parts[i];
            el.appendChild(pre);
          } else if (parts[i]) {
            el.appendChild(document.createTextNode(parts[i]));
          }
        }
      } else {
        el.appendChild(document.createTextNode(text));
      }
    }
    messagesEl.appendChild(el);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return el;
  }

  


  // PWA install — phone/tablet vs computer label; hide after install
  const INSTALL_KEY = 'aihub-pwa-installed';
  let deferredPrompt = null;
  const installBtn = document.createElement('button');
  installBtn.className = 'chat-install';
  installBtn.type = 'button';
  installBtn.hidden = true;

  const isAppleTouchDesktopUa = () =>
    (navigator.platform === 'MacIntel' || /Macintosh/.test(navigator.userAgent || '')) &&
    navigator.maxTouchPoints > 1;

  const isPhoneOrTablet = () => {
    const ua = navigator.userAgent || '';
    if (navigator.userAgentData && navigator.userAgentData.mobile) return true;
    if (/Android|webOS|iPhone|iPod|iPad|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet/i.test(ua)) return true;
    if (isAppleTouchDesktopUa()) return true;
    return false;
  };

  const isIosLike = () =>
    /iPad|iPhone|iPod/.test(navigator.userAgent || '') || isAppleTouchDesktopUa();

  const phoneLike = isPhoneOrTablet();
  installBtn.textContent = phoneLike ? '安装到手机' : '安装到电脑';

  const installedDisplayModes = ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'];
  const isInstalledDisplay = () =>
    installedDisplayModes.some(mode => window.matchMedia('(display-mode: ' + mode + ')').matches) ||
    window.navigator.standalone === true;

  const readInstalledFlag = () => {
    try { return localStorage.getItem(INSTALL_KEY) === '1'; } catch (e) { return false; }
  };
  const writeInstalledFlag = (on) => {
    try {
      if (on) localStorage.setItem(INSTALL_KEY, '1');
      else localStorage.removeItem(INSTALL_KEY);
    } catch (e) {}
  };

  const hideInstallBtn = () => { installBtn.hidden = true; };
  const syncInstallBtn = () => {
    installBtn.hidden = isInstalledDisplay() || readInstalledFlag();
  };

  const relatedAppInstalled = async () => {
    if (!navigator.getInstalledRelatedApps) return false;
    try {
      const apps = await navigator.getInstalledRelatedApps();
      return Array.isArray(apps) && apps.some(app => app.platform === 'webapp');
    } catch (e) {
      return false;
    }
  };

  const initInstallBtn = async () => {
    if (isInstalledDisplay() || readInstalledFlag()) {
      hideInstallBtn();
      return;
    }
    if (await relatedAppInstalled()) {
      writeInstalledFlag(true);
      hideInstallBtn();
      return;
    }
    installBtn.hidden = false;
  };
  initInstallBtn();

  installedDisplayModes.forEach(mode => {
    const mq = window.matchMedia('(display-mode: ' + mode + ')');
    const onChange = () => { if (isInstalledDisplay()) hideInstallBtn(); };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
  });

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    writeInstalledFlag(false);
    syncInstallBtn();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    writeInstalledFlag(true);
    hideInstallBtn();
  });

  installBtn.addEventListener('click', async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        writeInstalledFlag(true);
        hideInstallBtn();
      }
      deferredPrompt = null;
    } else if (isIosLike()) {
      alert('在 Safari 中：点击分享按钮 → 添加到主屏幕');
    } else if (phoneLike) {
      alert('请在浏览器菜单中寻找「安装应用」或「添加到主屏幕」。');
    } else {
      alert('请在浏览器菜单中寻找「安装应用」或「安装此站点」。');
    }
  });

  const quick = panel.querySelector('.chat-quick');
  if (quick) quick.after(installBtn);

  refreshQuota();

})();
