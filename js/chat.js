/* AI/HUB Grok Chat Widget
   Add to the end of index.html:
   <link rel="stylesheet" href="css/chat.css">
   <script src="js/chat.js"></script>
*/
(function () {
  const ENDPOINT = '/api/chat'; // your Cloudflare Worker route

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
        <span>Grok · 学习与工具问答</span>
      </div>
      <button class="chat-close" aria-label="关闭">×</button>
    </div>
    <div class="chat-messages" id="chat-messages">
      <div class="chat-welcome">
        <strong>有什么可以帮你？</strong>
        问工具怎么用、练提示词、查学习建议都可以。
      </div>
    </div>
    <form class="chat-input-area" id="chat-form">
      <textarea id="chat-input" rows="1" placeholder="输入问题…" aria-label="输入消息"></textarea>
      <button class="chat-send" type="submit">发送</button>
    </form>
  `;
  document.body.appendChild(panel);

  const messagesEl = panel.querySelector('#chat-messages');
  const form = panel.querySelector('#chat-form');
  const input = panel.querySelector('#chat-input');
  const closeBtn = panel.querySelector('.chat-close');

  let history = [];

  fab.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    if (!panel.hidden) input.focus();
  });
  closeBtn.addEventListener('click', () => { panel.hidden = true; });

  input.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 100) + 'px';
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;

    addMessage('user', text);
    input.value = '';
    input.style.height = 'auto';
    history.push({ role: 'user', content: text });

    const thinking = addMessage('bot', '正在思考…', true);
    form.querySelector('button').disabled = true;

    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history.slice(-10) })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '请求失败');
      const reply = data.reply || data.content || '没有收到回复';
      thinking.remove();
      addMessage('bot', reply);
      history.push({ role: 'assistant', content: reply });
    } catch (err) {
      thinking.remove();
      addMessage('bot', '暂时无法连接助手，请稍后重试。(' + err.message + ')');
    } finally {
      form.querySelector('button').disabled = false;
    }
  });

  function addMessage(role, text, isThinking) {
    const el = document.createElement('div');
    el.className = 'chat-msg ' + role + (isThinking ? ' thinking' : '');
    el.textContent = text;
    messagesEl.appendChild(el);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return el;
  }
})();
