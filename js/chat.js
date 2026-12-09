/* AI/HUB Grok Chat — voice + sidebar + memory */
(function () {
  const ENDPOINT = '/api/chat';
  const STORAGE_KEY = 'aihub-chat-history-v1';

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
      <div class="section-title">功能</div>
      <button type="button" data-view="chat" class="active">对话</button>
      <button type="button" data-view="plugins">插件</button>
      <button type="button" data-view="skills">Skill</button>
      <button type="button" data-view="settings">设置</button>
    </aside>
    <div class="chat-main">
      <div class="chat-header">
        <div>
          <strong>AI/HUB 高级助手（佛晓）</strong><br>
          <span>写代码 · 做网站 · PPT 大纲 · 语音输入</span>
        </div>
        <button class="chat-close" aria-label="关闭">×</button>
      </div>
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
          支持语音输入、文件上传、代码生成。对话会自动保存。
        </div>
      </div>
      <div class="voice-status" id="voice-status"></div>
      <div class="file-preview" id="file-preview" hidden></div>
      <form class="chat-input-area" id="chat-form">
        <button class="chat-mic" type="button" id="chat-mic" title="语音输入">🎤</button>
        <textarea id="chat-input" rows="1" placeholder="输入问题或按麦克风说话…" aria-label="输入消息"></textarea>
        <button class="chat-upload" type="button" id="chat-upload-btn" title="上传文件">上传</button>
        <button class="chat-send" type="submit">发送</button>
        <input type="file" id="chat-file" accept=".txt,.md,.json,.csv,image/png,image/jpeg,image/webp" hidden>
      </form>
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

  let history = [];
  let pendingFile = null;
  let recognition = null;
  let isRecording = false;

  // Load history from localStorage
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      history = JSON.parse(saved);
      if (Array.isArray(history) && history.length) {
        messagesEl.innerHTML = '';
        history.forEach(msg => {
          if (msg.role === 'user' || msg.role === 'assistant') {
            addMessage(msg.role === 'user' ? 'user' : 'bot', typeof msg.content === 'string' ? msg.content : '[多媒体消息]', null);
          }
        });
      }
    }
  } catch (e) { console.warn('load history failed', e); }

  function saveHistory() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(-40)));
    } catch (e) { console.warn('save history failed', e); }
  }

  fab.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    if (!panel.hidden) input.focus();
  });
  closeBtn.addEventListener('click', () => { panel.hidden = true; });

  input.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 100) + 'px';
  });

  quickBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      input.value = btn.dataset.prompt + (input.value ? '\n' + input.value : '');
      input.focus();
      input.dispatchEvent(new Event('input'));
    });
  });

  const toggleBtn = panel.querySelector('.chat-sidebar-toggle');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      panel.classList.toggle('sidebar-collapsed');
      toggleBtn.textContent = panel.classList.contains('sidebar-collapsed') ? '☰' : '×';
    });
  }
  // default collapsed on mobile
  if (window.innerWidth < 640) panel.classList.add('sidebar-collapsed');

  sidebarBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      sidebarBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const view = btn.dataset.view;
      if (view === 'settings') {
        if (confirm('确定要清除所有对话记录吗？')) {
          history = [];
          localStorage.removeItem(STORAGE_KEY);
          messagesEl.innerHTML = '<div class="chat-welcome"><strong>记录已清除</strong>可以开始新的对话了。</div>';
        }
      } else if (view === 'plugins' || view === 'skills') {
        alert('此功能正在开发中，敬请期待。');
      }
    });
  });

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

  // Voice input
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.lang = 'zh-CN';
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onresult = (e) => {
      let interim = '';
      let final = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const transcript = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += transcript;
        else interim += transcript;
      }
      if (final) {
        input.value = (input.value + ' ' + final).trim();
        input.dispatchEvent(new Event('input'));
      }
      voiceStatus.textContent = interim ? '识别中：' + interim : '';
    };

    recognition.onerror = () => {
      voiceStatus.textContent = '语音识别出错，请重试';
      stopRecording();
    };

    recognition.onend = () => {
      stopRecording();
      voiceStatus.textContent = '';
    };
  } else {
    micBtn.disabled = true;
    micBtn.title = '当前浏览器不支持语音输入';
  }

  function stopRecording() {
    isRecording = false;
    micBtn.classList.remove('recording');
    micBtn.textContent = '🎤';
  }

  micBtn.addEventListener('click', () => {
    if (!recognition) return;
    if (isRecording) {
      recognition.stop();
      stopRecording();
    } else {
      isRecording = true;
      micBtn.classList.add('recording');
      micBtn.textContent = '⏹';
      voiceStatus.textContent = '正在听…';
      recognition.start();
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text && !pendingFile) return;

    const displayText = text || `(上传了文件：${pendingFile?.name})`;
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
        body: JSON.stringify({ messages: payloadMessages.slice(-8) })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '请求失败');
      const reply = data.reply || data.content || '没有收到回复';
      thinking.remove();
      addMessage('bot', reply);
      history.push({ role: 'assistant', content: reply });
      saveHistory();
    } catch (err) {
      thinking.remove();
      addMessage('bot', '暂时无法连接助手：' + err.message);
    } finally {
      form.querySelector('.chat-send').disabled = false;
    }
  });

  function addMessage(role, text, imageDataUrl, isThinking) {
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

  


  // PWA install — only show if not already installed
  let deferredPrompt = null;
  const installBtn = document.createElement('button');
  installBtn.className = 'chat-install';
  installBtn.textContent = '安装到手机';
  installBtn.style.cssText = 'margin:8px 12px 4px;padding:8px 14px;border-radius:999px;border:1px solid #b9f278;background:#18211c;color:#b9f278;font-size:13px;font-weight:650;cursor:pointer;align-self:flex-start;';
  installBtn.hidden = true;

  // Already installed? (standalone mode)
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (!isStandalone) {
    installBtn.hidden = false;
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (!isStandalone) installBtn.hidden = false;
  });

  installBtn.addEventListener('click', async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') installBtn.hidden = true;
      deferredPrompt = null;
    } else {
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
      if (isIOS) {
        alert('在 Safari 中：点击底部分享按钮 → 添加到主屏幕');
      } else {
        alert('请在浏览器菜单中寻找「安装应用」或「添加到主屏幕」。');
      }
    }
  });

  const quick = panel.querySelector('.chat-quick');
  if (quick && !isStandalone) quick.after(installBtn);

})();
