import { IME_SEED, SHORTCUT_SEQUENCES, createImeBridge, sequenceFromKeydown } from "./ime.js";

const statusEl = document.getElementById("lx-status");
const bootEl = document.getElementById("lx-boot");
const bootTitle = document.getElementById("lx-boot-title");
const bootMsg = document.getElementById("lx-boot-msg");
const fallbackEl = document.getElementById("lx-fallback");
const fallbackDetail = document.getElementById("lx-fallback-detail");
const desktopEl = document.getElementById("lx-desktop");
const termEl = document.getElementById("lx-term");
const imeEl = document.getElementById("lx-ime");
const resetBtn = document.getElementById("lx-reset");
const waylandEl = document.getElementById("lx-wayland");
const noteEl = document.getElementById("lx-note");
const noteToggle = document.getElementById("lx-note-toggle");
const noteClose = document.getElementById("lx-note-close");
const termWin = document.getElementById("lx-term-win");
const maxBtn = document.querySelector('[data-win="max"]');
const keysEl = document.getElementById("lx-keys");
const keysHideBtn = document.getElementById("lx-keys-hide");
const keyboardBtn = document.getElementById("lx-keyboard");
const termKeyboardBtn = document.getElementById("lx-term-keyboard");

const DISTRO_URL = "/linux/distros/debian.erofs";
const encoder = new TextEncoder();
let vm = null;
let pty = null;
let wland = null;
let diskBackend = "idb";
let termOpen = false;
let termMaximized = false;
let welcomed = false;
let keyboardMode = false;
let keysDismissed = false;
let imeBridge = createImeBridge();
let termTouch = null;

const WELCOME = [
  "欢迎使用云电脑终端。文件会保存在这个浏览器里。",
  "可以先试：ls",
  "安装软件示例：sudo apt-get update    然后    sudo apt-get install -y tree",
  "手机请点底部「键盘」，或轻触终端区域，即可唤起输入法。",
  ""
].join("\n");

function setStatus(text, state = "boot") {
  statusEl.textContent = text;
  statusEl.dataset.state = state;
}

function setBoot(title, message) {
  bootTitle.textContent = title;
  bootMsg.textContent = message;
}

function showFallback(detail) {
  bootEl.hidden = true;
  desktopEl.hidden = true;
  fallbackEl.hidden = false;
  fallbackDetail.textContent = detail || "";
  setStatus("浏览器不受支持", "error");
}

function stripAnsi(text) {
  return text
    .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, "")
    .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, "")
    .replace(/\x1b[@-Z\\-_]/g, "");
}

function appendTerm(text) {
  termEl.textContent += stripAnsi(text).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  termEl.scrollTop = termEl.scrollHeight;
}

function jspiPresent() {
  return typeof WebAssembly !== "undefined"
    && typeof WebAssembly.Suspending === "function"
    && typeof WebAssembly.promising === "function";
}

async function loadSdk() {
  const unkernel = await import("/linux/vendor/unkernel/web.mjs");
  const wlandClient = await import("/linux/vendor/wland/client.mjs");
  return { unkernel, wlandClient };
}

async function pickDisk(unkernel) {
  const isolated = globalThis.crossOriginIsolated === true;
  let opfs = false;
  try { opfs = isolated && await unkernel.opfsAvailable(); } catch { opfs = false; }
  diskBackend = opfs ? "opfs" : "idb";
  return {
    worker: isolated,
    disks: [{ kind: "data", template: "bundled", backend: diskBackend }]
  };
}

function aptRoutes() {
  return {
    "deb.debian.org": `${location.origin}/linux/apt/deb.debian.org`
  };
}

function aptNetwork(unkernel, worker) {
  const routes = aptRoutes();
  // 主线程可以直接 fetchRoutes(undefined)：只放行列出的 apt 主机，其它名字不解析。
  if (!worker) return unkernel.fetchRoutes(undefined, routes);
  // Worker 模式只能传 spec。routes 由 SDK 内部走 fetchRoutes；Wisp 地址故意不可用，其它流量保持断开。
  return {
    kind: "net",
    backend: {
      kind: "wisp",
      servers: "wss://linux-apt-offline.invalid/",
      routes
    }
  };
}

async function attachWayland(wlandClient) {
  if (!vm?.vsock || !vm?.shm) return;
  const buffers = {
    open: (handle) => vm.shm.openId(handle.id),
    view(file, offset, length) {
      try { return file.inPlace ? file.views(offset, length) : null; }
      catch { return null; }
    },
    read: async (file, offset, dst) => dst.set(await file.read(offset, dst.length)),
    close: (file) => void file.close()
  };
  try {
    wland = await wlandClient.createWland({
      container: waylandEl,
      wasm: "/linux/vendor/wland/wland.wasm",
      link: wlandClient.createStreamLink(vm.vsock.listen(1023)),
      buffers
    });
  } catch (error) {
    console.warn("Wayland 桌面未能启动", error);
  }
}

function setNoteOpen(open) {
  noteEl.hidden = !open;
  document.body.classList.toggle("lx-note-closed", !open);
  noteToggle.setAttribute("aria-expanded", open ? "true" : "false");
  try { sessionStorage.setItem("lx-note-closed", open ? "0" : "1"); } catch {}
}

function isCoarsePointer() {
  return window.matchMedia("(pointer: coarse)").matches || window.matchMedia("(max-width: 720px)").matches;
}

function resetImeField() {
  imeEl.value = IME_SEED;
  try { imeEl.setSelectionRange(IME_SEED.length, IME_SEED.length); } catch {}
}

async function writePty(data) {
  if (!pty || !data) return;
  await pty.write(data);
}

function syncDock() {
  document.querySelectorAll("[data-dock]").forEach((button) => {
    const dock = button.dataset.dock;
    const active = dock === "keyboard"
      ? keyboardMode
      : dock === "term" && termOpen && !termWin.hidden;
    button.classList.toggle("is-active", active);
  });
  keyboardBtn.setAttribute("aria-pressed", keyboardMode ? "true" : "false");
}

function syncKeysBar() {
  const show = termOpen && !termWin.hidden && !keysDismissed && (keyboardMode || isCoarsePointer());
  keysEl.hidden = !show;
  document.body.classList.toggle("lx-keys-visible", show);
  document.body.classList.toggle("lx-keyboard-open", keyboardMode);
}

function fitVisualViewport() {
  const vv = window.visualViewport;
  const height = Math.round(vv?.height || window.innerHeight);
  const top = Math.round(vv?.offsetTop || 0);
  document.documentElement.style.setProperty("--lx-vvh", `${height}px`);
  document.documentElement.style.setProperty("--lx-vv-top", `${top}px`);
  if (termOpen) termEl.scrollTop = termEl.scrollHeight;
}

function bindVisualViewport() {
  fitVisualViewport();
  window.visualViewport?.addEventListener("resize", fitVisualViewport);
  window.visualViewport?.addEventListener("scroll", fitVisualViewport);
  window.addEventListener("resize", fitVisualViewport);
}

function setTermVisible(open) {
  termOpen = open;
  termWin.hidden = !open;
  if (!open) {
    termMaximized = false;
    termWin.classList.remove("is-max");
    maxBtn.textContent = "□";
    maxBtn.setAttribute("aria-label", "最大化终端");
    closeKeyboard({ keepKeysDismissed: true });
  } else if (!keyboardMode && !isCoarsePointer()) {
    termEl.focus();
  }
  syncDock();
  syncKeysBar();
}

function toggleMaximize() {
  if (!termOpen) setTermVisible(true);
  termMaximized = !termMaximized;
  termWin.classList.toggle("is-max", termMaximized);
  maxBtn.textContent = termMaximized ? "❐" : "□";
  maxBtn.setAttribute("aria-label", termMaximized ? "还原终端" : "最大化终端");
  if (keyboardMode) focusIme();
  else termEl.focus();
}

function focusIme() {
  resetImeField();
  imeEl.focus({ preventScroll: true });
}

function openKeyboard() {
  if (!termOpen || termWin.hidden) setTermVisible(true);
  keyboardMode = true;
  keysDismissed = false;
  syncDock();
  syncKeysBar();
  focusIme();
  fitVisualViewport();
}

function closeKeyboard({ keepKeysDismissed = false } = {}) {
  keyboardMode = false;
  if (!keepKeysDismissed) keysDismissed = false;
  imeEl.blur();
  if (!isCoarsePointer()) termEl.focus();
  syncDock();
  syncKeysBar();
}

function toggleKeyboard() {
  if (keyboardMode && document.activeElement === imeEl) closeKeyboard();
  else openKeyboard();
}

function holdImeFocus(event) {
  if (event.target.closest("button")) event.preventDefault();
}

function bindChrome() {
  let noteClosed = false;
  try { noteClosed = sessionStorage.getItem("lx-note-closed") === "1"; } catch {}
  setNoteOpen(!noteClosed);
  noteClose.addEventListener("click", () => setNoteOpen(false));
  noteToggle.addEventListener("click", () => setNoteOpen(noteEl.hidden));

  document.querySelector('[data-win="min"]').addEventListener("click", () => setTermVisible(false));
  document.querySelector('[data-win="close"]').addEventListener("click", () => setTermVisible(false));
  maxBtn.addEventListener("click", toggleMaximize);
  termKeyboardBtn.addEventListener("pointerdown", (event) => event.preventDefault());
  termKeyboardBtn.addEventListener("click", toggleKeyboard);
  keyboardBtn.addEventListener("pointerdown", (event) => event.preventDefault());
  keyboardBtn.addEventListener("click", toggleKeyboard);
  keysHideBtn.addEventListener("pointerdown", (event) => event.preventDefault());
  keysHideBtn.addEventListener("click", () => {
    keysDismissed = true;
    closeKeyboard({ keepKeysDismissed: true });
  });
  keysEl.addEventListener("pointerdown", holdImeFocus);
  keysEl.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-shortcut]");
    if (!button) return;
    const sequence = SHORTCUT_SEQUENCES[button.dataset.shortcut];
    if (!sequence) return;
    if (!termOpen) setTermVisible(true);
    await writePty(sequence);
    if (keyboardMode || isCoarsePointer()) focusIme();
  });

  termWin.addEventListener("mousedown", (event) => {
    if (!termOpen) return;
    if (event.target.closest("button, textarea")) return;
    if (isCoarsePointer()) return;
    termEl.focus();
    syncDock();
  });

  termEl.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch" && event.pointerType !== "pen") return;
    termTouch = { x: event.clientX, y: event.clientY };
  });
  termEl.addEventListener("pointerup", (event) => {
    if (event.pointerType !== "touch" && event.pointerType !== "pen") return;
    const start = termTouch;
    termTouch = null;
    if (!start) return;
    const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
    if (moved > 12) return;
    openKeyboard();
  });
}

async function startTerminal() {
  if (!welcomed) {
    termEl.textContent = WELCOME;
    welcomed = true;
  }
  pty = await vm.spawn("/bin/bash", ["-l"], { cols: 112, rows: 30, term: "xterm-256color" });
  const reader = pty.output.getReader();
  (async () => {
    const decoder = new TextDecoder();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      appendTerm(decoder.decode(value, { stream: true }));
    }
  })();
  setTermVisible(true);
}

function bindTerminalInput() {
  resetImeField();

  termEl.addEventListener("keydown", async (event) => {
    if (!pty) return;
    if (document.activeElement === imeEl) return;
    const data = sequenceFromKeydown(event);
    if (!data) return;
    event.preventDefault();
    await writePty(data);
  });
  termEl.addEventListener("paste", async (event) => {
    if (!pty) return;
    event.preventDefault();
    const text = event.clipboardData?.getData("text") || "";
    if (text) await writePty(text);
  });

  imeEl.addEventListener("compositionstart", () => imeBridge.compositionStart());
  imeEl.addEventListener("compositionend", async (event) => {
    const text = imeBridge.compositionEnd(event.data || "");
    resetImeField();
    if (text) await writePty(text);
  });
  imeEl.addEventListener("keydown", async (event) => {
    if (!pty) return;
    const result = imeBridge.keydown(event);
    if (result.preventDefault) event.preventDefault();
    if (result.send) await writePty(result.send);
  });
  imeEl.addEventListener("beforeinput", async (event) => {
    if (!pty) return;
    const result = imeBridge.beforeInput(event);
    if (result.preventDefault) event.preventDefault();
    if (result.send) await writePty(result.send);
  });
  imeEl.addEventListener("input", async () => {
    if (imeBridge.composing) return;
    if (!pty) {
      resetImeField();
      return;
    }
    const data = imeBridge.input(imeEl.value);
    resetImeField();
    if (data) await writePty(data);
  });
  imeEl.addEventListener("paste", async (event) => {
    if (!pty) return;
    event.preventDefault();
    const text = imeBridge.paste(event.clipboardData?.getData("text") || "");
    resetImeField();
    if (text) await writePty(text);
  });
  imeEl.addEventListener("blur", () => {
    setTimeout(() => {
      if (!keyboardMode) return;
      const active = document.activeElement;
      if (active === imeEl) return;
      if (keysEl.contains(active) || active === keyboardBtn || active === termKeyboardBtn) {
        focusIme();
        return;
      }
      keyboardMode = false;
      syncDock();
      syncKeysBar();
    }, 0);
  });
}

async function runDock(action) {
  if (!pty) return;
  setTermVisible(true);
  if (action === "files") await pty.write("ls -la ~\r");
  if (action === "sys") await pty.write("uname -a; echo; cat /etc/os-release | head -n 5\r");
}

async function resetSystem() {
  if (!confirm("重置会清空这个浏览器里保存的 Debian 文件，并重新启动。确定继续？")) return;
  setStatus("正在重置…");
  try { await pty?.close?.(); } catch {}
  try { await vm?.stop(); } catch {}
  const { unkernel } = await loadSdk();
  try { await unkernel.resetDataDisk({ backend: "opfs" }); } catch {}
  try { await unkernel.resetDataDisk({ backend: "idb" }); } catch {}
  location.reload();
}

async function boot() {
  bindChrome();
  bindTerminalInput();
  bindVisualViewport();
  resetBtn.addEventListener("click", () => resetSystem().catch((error) => {
    setStatus("重置失败", "error");
    setBoot("重置失败", String(error?.message || error));
  }));
  document.querySelectorAll("[data-dock]").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.dock === "keyboard") return;
      runDock(button.dataset.dock);
    });
  });

  if (!jspiPresent()) {
    showFallback("当前浏览器没有 WebAssembly.Suspending / promising，无法启动 Linux 内核。");
    return;
  }

  let sdk;
  try {
    setBoot("正在加载运行环境", "读取 unkernel 与 Wayland 组件…");
    sdk = await loadSdk();
  } catch (error) {
    showFallback("页面组件加载失败：" + (error?.message || error));
    return;
  }

  try {
    const support = await sdk.unkernel.checkSupport();
    if (!support.ok) {
      showFallback((support.problems || []).join("；") || "当前浏览器缺少运行 Linux 所需的能力。");
      return;
    }
  } catch (error) {
    showFallback("无法检测浏览器支持：" + (error?.message || error));
    return;
  }

  try {
    const disk = await pickDisk(sdk.unkernel);
    setBoot("正在启动 Debian", disk.worker ? "内核在独立线程中启动，文件写入本机存储…" : "正在启动内核…");
    setStatus("正在启动 Debian");
    vm = await sdk.unkernel.createKernel({
      distro: DISTRO_URL,
      shm: true,
      gl: true,
      gpu: true,
      worker: disk.worker,
      disks: disk.disks,
      net: aptNetwork(sdk.unkernel, disk.worker),
      memoryMiB: 768,
      memoryFallbackMiB: [512, 384, 256],
      onProgress(progress) {
        if (progress?.stage) setBoot("正在启动 Debian", String(progress.stage));
      },
      log(line) {
        if (String(line).includes("[host]")) console.info(line);
      }
    });
    vm.onOutput((bytes) => {
      if (bootEl.hidden) return;
      const line = stripAnsi(new TextDecoder().decode(bytes)).trim();
      if (line) setBoot("正在启动 Debian", line.slice(-120));
    });
    await attachWayland(sdk.wlandClient);
    setBoot("正在打开桌面", "启动 Debian 终端…");
    termEl.textContent = "";
    await startTerminal();
    bootEl.hidden = true;
    desktopEl.hidden = false;
    setStatus("Debian 已就绪", "ready");
    syncKeysBar();
  } catch (error) {
    console.error(error);
    bootEl.hidden = false;
    desktopEl.hidden = true;
    setStatus("启动失败", "error");
    setBoot("Debian 未能启动", String(error?.message || error));
  }
}

boot();
