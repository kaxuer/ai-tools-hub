/* AI/HUB Grok Chat — pro version with stronger capabilities */
(function () {
  const ENDPOINT = '/api/chat';

  const fab = document.createElement('button');
  fab.className = 'chat-fab';
  fab.setAttribute('aria-label', '打开 AI 助手');
  fab.innerHTML = `<div class="pulse"></div><div class="ring"></div><div class="ring2"></div><div class="core">AI</div>`;
  document.body.appendChild(fab);

  const panel = document.createElement('div');
  panel.className = 'chat-panel';
  panel.hidden = true;
  panel.innerHTML = `
    <div class="chat-header">
      <div>
        <strong>AI/HUB 高级助手（佛晓）</strong><br>
        <span>写代码 · 做网站 · PPT 大纲 · 视频剪辑......</span>
      </div>
      <button class="chat-close" aria-label="关闭">×</button>
    </div>
    <div class="chat-quick">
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
        可写代码、搭网站框架、生成 PPT 大纲、分析图片或文本等等。
      </div>
    </div>
    <div class="file-preview" id="file-preview" hidden></div>
    <form class="chat-input-area" id="chat-form">
      <textarea id="chat-input" rows="1" placeholder="描述你的需求…" aria-label="输入消息"></textarea>
      <button class="chat-upload" type="button" id="chat-upload-btn">上传</button>
      <button class="chat-send" type="submit">发送</button>
      <input type="file" id="chat-file" accept=".txt,.md,.json,.csv,image/png,image/jpeg,image/webp" hidden>
    </form>
  `;
  document.body.appendChild(panel);

  const messagesEl = panel.querySelector('#chat-messages');
  const form = panel.querySelector('#chat-form');
  const input = panel.querySelector('#chat-input');
  const closeBtn = panel.querySelector('.chat-close');
  const uploadBtn = panel.querySelector('#chat-upload-btn');
  const fileInput = panel.querySelector('#chat-file');
  const previewEl = panel.querySelector('#file-preview');
  const quickBtns = panel.querySelectorAll('.chat-quick button');

  let history = [];
  let pendingFile = null;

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
      // simple code block detection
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

  // PWA install
  let deferredPrompt = null;
  const installBtn = document.createElement('button');
  installBtn.className = 'chat-install';
  installBtn.textContent = '安装到手机';
  installBtn.style.cssText = 'margin:8px 12px 0;padding:8px 14px;border-radius:999px;border:1px solid #b9f278;background:#18211c;color:#b9f278;font-size:13px;font-weight:650;cursor:pointer;align-self:flex-start;';
  installBtn.hidden = true;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installBtn.hidden = false;
  });

  installBtn.addEventListener('click', async () => {
    if (!deferredPrompt) {
      // iOS fallback
      alert('在 Safari 中：点击底部分享按钮 → 添加到主屏幕');
      return;
    }
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') installBtn.hidden = true;
    deferredPrompt = null;
  });

  // Insert install button into panel after quick actions
  const quick = panel.querySelector('.chat-quick');
  if (quick) quick.after(installBtn);

})();
