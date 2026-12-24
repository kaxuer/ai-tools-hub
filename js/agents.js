(function () {
  const providers = window.AGENT_PROVIDERS || [];
  const KEY_STORE = "aihub-agent-keys-v1";
  const PREF_STORE = "aihub-agent-prefs-v1";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  function readJson(store, key, fallback) {
    try { return JSON.parse(store.getItem(key) || "") || fallback; } catch { return fallback; }
  }
  function writeJson(store, key, value) {
    store.setItem(key, JSON.stringify(value));
  }

  function loadKeys() {
    return { ...readJson(sessionStorage, KEY_STORE, {}), ...readJson(localStorage, KEY_STORE, {}) };
  }
  function saveKey(provider, apiKey, persist) {
    const session = readJson(sessionStorage, KEY_STORE, {});
    const local = readJson(localStorage, KEY_STORE, {});
    delete session[provider];
    delete local[provider];
    if (apiKey) (persist ? local : session)[provider] = apiKey;
    writeJson(sessionStorage, KEY_STORE, session);
    writeJson(localStorage, KEY_STORE, local);
  }
  function clearKeys() {
    sessionStorage.removeItem(KEY_STORE);
    localStorage.removeItem(KEY_STORE);
  }

  function providerById(id) {
    return providers.find(item => item.id === id) || providers[0];
  }

  function fillModels(select, provider, current) {
    select.innerHTML = provider.models.map(model => `<option value="${model.id}">${model.name}</option>`).join("");
    if (current && [...select.options].some(opt => opt.value === current)) select.value = current;
  }

  function demoReply(agent, model, text) {
    return `这是${agent}的演示回复，没有调用任何大模型，也不会消耗网站或你的额度。\n\n你刚才选择的模型是「${model}」。你说：${text}\n\n要真正对话，请在左侧填写你自己的模型 API 密钥。密钥只留在你的浏览器里，本站服务器不会保存。`;
  }

  async function streamChat(payload, onDelta) {
    const res = await fetch("/api/agents/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      let message = "对话失败";
      try { message = (await res.json()).error || message; } catch {}
      throw new Error(message);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let full = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split("\n\n");
      buffer = parts.pop() || "";
      for (const part of parts) {
        const line = part.trim();
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (!data || data === "[DONE]") continue;
        try {
          const json = JSON.parse(data);
          if (json.content) {
            full += json.content;
            onDelta(full);
          }
        } catch {}
      }
    }
    return full;
  }

  function bindSettings(root, agentId) {
    const prefs = readJson(localStorage, PREF_STORE, {});
    const state = {
      provider: prefs[agentId]?.provider || "deepseek",
      model: prefs[agentId]?.model || "deepseek-flash",
      modelB: prefs[agentId]?.modelB || "deepseek-v4-pro",
      persist: Boolean(prefs[agentId]?.persist),
      baseUrl: prefs[agentId]?.baseUrl || ""
    };
    const providerSel = $("#ag-provider", root);
    const modelSel = $("#ag-model", root);
    const modelBSel = $("#ag-model-b", root);
    const keyInput = $("#ag-key", root);
    const persistBox = $("#ag-persist", root);
    const customBox = $("#ag-custom", root);
    const baseInput = $("#ag-base", root);
    const hint = $("#ag-hint", root);

    providerSel.innerHTML = providers.map(item => `<option value="${item.id}">${item.name}</option>`).join("");
    providerSel.value = state.provider;

    function sync() {
      const provider = providerById(providerSel.value);
      fillModels(modelSel, provider, state.model);
      if (modelBSel) fillModels(modelBSel, provider, state.modelB);
      customBox.hidden = provider.id !== "custom";
      hint.textContent = provider.hint;
      const keys = loadKeys();
      keyInput.value = keys[provider.id] || "";
      persistBox.checked = state.persist;
      if (baseInput) baseInput.value = state.baseUrl;
    }

    function persistPrefs() {
      state.provider = providerSel.value;
      state.model = $("#ag-model-custom", root)?.value.trim() || modelSel.value;
      if (modelBSel) state.modelB = $("#ag-model-b-custom", root)?.value.trim() || modelBSel.value;
      state.persist = persistBox.checked;
      state.baseUrl = baseInput ? baseInput.value.trim() : "";
      prefs[agentId] = { provider: state.provider, model: state.model, modelB: state.modelB, persist: state.persist, baseUrl: state.baseUrl };
      writeJson(localStorage, PREF_STORE, prefs);
      saveKey(state.provider, keyInput.value.trim(), state.persist);
    }

    providerSel.addEventListener("change", () => { state.model = ""; state.modelB = ""; sync(); persistPrefs(); });
    modelSel.addEventListener("change", persistPrefs);
    modelBSel?.addEventListener("change", persistPrefs);
    persistBox.addEventListener("change", persistPrefs);
    keyInput.addEventListener("change", persistPrefs);
    baseInput?.addEventListener("change", persistPrefs);
    $("#ag-clear", root).addEventListener("click", () => {
      clearKeys();
      keyInput.value = "";
    });
    sync();
    return {
      snapshot() {
        persistPrefs();
        const provider = providerById(providerSel.value);
        return {
          provider: provider.id,
          model: ($("#ag-model-custom", root)?.value.trim() || modelSel.value),
          modelB: modelBSel ? ($("#ag-model-b-custom", root)?.value.trim() || modelBSel.value) : "",
          apiKey: keyInput.value.trim(),
          baseUrl: baseInput ? baseInput.value.trim() : ""
        };
      }
    };
  }

  function append(log, role, text) {
    const el = document.createElement("div");
    el.className = "ag-msg " + role;
    el.textContent = text;
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
    return el;
  }

  function initNextChat() {
    const root = document.body;
    const settings = bindSettings(root, "nextchat");
    const log = $("#ag-log");
    const input = $("#ag-input");
    const history = [];
    append(log, "system", "NextChat 风格对话：先选服务商和模型。没有密钥时可以试用演示，不会调用付费接口。");

    async function send() {
      const text = input.value.trim();
      if (!text) return;
      input.value = "";
      append(log, "user", text);
      history.push({ role: "user", content: text });
      const snap = settings.snapshot();
      const reply = append(log, snap.apiKey ? "assistant" : "demo", "正在生成…");
      try {
        if (!snap.apiKey) {
          reply.textContent = demoReply("NextChat", snap.model, text);
          history.push({ role: "assistant", content: reply.textContent });
          return;
        }
        const content = await streamChat({
          provider: snap.provider,
          model: snap.model,
          apiKey: snap.apiKey,
          baseUrl: snap.baseUrl,
          messages: history,
          stream: true
        }, next => { reply.textContent = next; log.scrollTop = log.scrollHeight; });
        history.push({ role: "assistant", content: content || "（没有返回文字）" });
        if (!content) reply.textContent = "（没有返回文字）";
      } catch (error) {
        reply.className = "ag-msg system";
        reply.textContent = error.message;
      }
    }

    $("#ag-send").addEventListener("click", send);
    input.addEventListener("keydown", event => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        send();
      }
    });
    $("#ag-reset").addEventListener("click", () => {
      history.length = 0;
      log.innerHTML = "";
      append(log, "system", "对话已清空。模型和密钥设置仍保留在当前浏览器。");
    });
  }

  function initBigAgi() {
    const root = document.body;
    const settings = bindSettings(root, "bigagi");
    const log = $("#ag-log");
    const input = $("#ag-input");
    const persona = $("#ag-persona");
    const history = [];
    append(log, "system", "big-AGI 风格工作台：可切换模型，也可用 Beam 同时比较两个模型。没有密钥时只显示演示结果。");

    async function runOne(snap, model, text, target) {
      if (!snap.apiKey) {
        target.textContent = demoReply("big-AGI", model, text);
        return target.textContent;
      }
      const messages = [];
      if (persona.value.trim()) messages.push({ role: "system", content: persona.value.trim() });
      messages.push(...history, { role: "user", content: text });
      return streamChat({
        provider: snap.provider,
        model,
        apiKey: snap.apiKey,
        baseUrl: snap.baseUrl,
        messages,
        stream: true
      }, next => { target.textContent = next; });
    }

    let lastUserText = "";
    async function send(beam) {
      const text = input.value.trim() || (beam ? lastUserText : "");
      if (!text) {
        append(log, "system", beam ? "请先输入问题，再点 Beam 对比。" : "请先输入问题。");
        return;
      }
      lastUserText = text;
      input.value = "";
      append(log, "user", text);
      const snap = settings.snapshot();
      if (beam) {
        const wrap = document.createElement("div");
        wrap.className = "ag-beam";
        wrap.innerHTML = `<article><h3></h3><div class="ag-out">正在生成…</div></article><article><h3></h3><div class="ag-out">正在生成…</div></article>`;
        wrap.children[0].querySelector("h3").textContent = snap.model;
        wrap.children[1].querySelector("h3").textContent = snap.modelB;
        log.appendChild(wrap);
        const [left, right] = $$(".ag-out", wrap);
        try {
          await Promise.all([
            runOne(snap, snap.model, text, left),
            runOne(snap, snap.modelB || snap.model, text, right)
          ]);
        } catch (error) {
          append(log, "system", error.message);
        }
        return;
      }
      const reply = append(log, snap.apiKey ? "assistant" : "demo", "正在生成…");
      try {
        const content = await runOne(snap, snap.model, text, reply);
        history.push({ role: "user", content: text }, { role: "assistant", content: content || "" });
      } catch (error) {
        reply.className = "ag-msg system";
        reply.textContent = error.message;
      }
    }

    $("#ag-send").addEventListener("click", () => send(false));
    $("#ag-beam").addEventListener("click", () => send(true));
    input.addEventListener("keydown", event => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        send(false);
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.agent === "nextchat") initNextChat();
    if (document.body.dataset.agent === "bigagi") initBigAgi();
  });
})();
