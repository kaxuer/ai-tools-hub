/* AI/HUB Grok Chat Widget — upload + quick actions */
(function () {
  const ENDPOINT = '/api/chat';

  const fab = document.createElement('button');
  fab.className = 'chat-fab';
  fab.setAttribute('aria-label', '打开 AI 助手');
  fab.textContent = 'AI';
  document.body.appendChild(fab);

  const panel = document.createElement('div');
  panel.className = 'chat-panel';
  panel.hidden = true;
  panel.innerHTML = `
    <div class="chat-header">
      <div>
        <strong>AI/HUB 助手</strong><br>
        <span>支持文本 · 图片分析 · 文件总结</span>
      </div>
      <button class="chat-close" aria-label="关闭">×</button>
    </div>
    <div class="chat-quick">
      <button type="button" data-prompt="请总结下面内容的要点：">总结</button>
      <button type="button" data-prompt="请改写下面内容，使其更清晰专业：">改写</button>
      <button type="button" data-prompt="请把下面内容翻译成英文：">译英</button>
      <button type="button" data-prompt="请把下面内容翻译成中文：">译中</button>
      <button type="button" data-prompt="请根据下面内容生成几个可用的提示词：">出提示词</button>
    </div>
    <div class="chat-messages" id="chat-messages">
      <div class="chat-welcome">
        <strong>有什么可以帮你？</strong>
        可上传文本文件或图片，或直接提问。
      </div>
    </div>
    <div class="file-preview" id="file-preview" hidden></div>
    <form class="chat-input-area" id="chat-form">
      <textarea id="chat-input" rows="1" placeholder="输入问题或指令…" aria-label="输入消息"></textarea>
      <button class="chat-upload" type="button" id="chat-upload-btn" title="上传文本或图片">上传</button>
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
  let pendingFile = null; // { name, type, content (text or base64 dataURL) }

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
    if (file.size > 8 * 1024 * 1024) {
      alert('文件请小于 8MB');
      fileInput.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      pendingFile = { name: file.name, type: file.type, content: reader.result };
      previewEl.hidden = false;
      previewEl.innerHTML = `<span>已选：${file.name}</span> <button type="button" id="clear-file">×</button>`;
      previewEl.querySelector('#clear-file').onclick = () => {
        pendingFile = null;
        previewEl.hidden = true;
        fileInput.value = '';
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
        userContent.push({ type: 'text', text: `【上传文件：${pendingFile.name}】\n${pendingFile.content.slice(0, 12000)}` });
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
    if (text) el.appendChild(document.createTextNode(text));
    messagesEl.appendChild(el);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return el;
  }
})();
