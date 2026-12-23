import { IME_SEED, SHORTCUT_SEQUENCES, createImeBridge, sequenceFromKeydown } from "./ime.js";
import {
  buildErrorReport,
  diagnoseEnv,
  formatError,
  hintForError,
  kernelAttempts
} from "./boot-error.js";
import {
  formatGuestLog,
  pushGuestLog,
  spawnTerminalWithRetry,
  terminalRetryMessage
} from "./terminal-boot.js";
import { createTermScreen } from "./term-screen.js";
import {
  APP_ICONS,
  DESKTOP_CATEGORIES,
  appsForCategory,
  findApp,
  packagesReadyCommand
} from "./desktop.js";
import {
  consumeVdiResume,
  fetchAccountUser,
  fetchSignedIn,
  fetchVdiSystemAccount,
  isMacosTestAccount,
  isPhoneLayout,
  markVdiLoginReturn,
  readVdiChoice,
  saveVdiSystemAccount,
  writeVdiChoice
} from "./gate.js";
import {
  diskLogLooksEphemeral,
  resolveDiskBackend,
  vdiDiskName
} from "./persist.js";
import { provisionLinuxGuestAccount } from "./guest-account.js";
import { startReactos, stopReactos } from "./reactos.js";

const statusEl = document.getElementById("lx-status");
const bootEl = document.getElementById("lx-boot");
const bootTitle = document.getElementById("lx-boot-title");
const bootMsg = document.getElementById("lx-boot-msg");
const bootCard = document.querySelector(".lx-boot-card");
const bootRing = document.getElementById("lx-boot-ring");
const bootFail = document.getElementById("lx-boot-fail");
const bootStageEl = document.getElementById("lx-boot-stage");
const bootHintEl = document.getElementById("lx-boot-hint");
const bootRawEl = document.getElementById("lx-boot-raw");
const bootDiagEl = document.getElementById("lx-boot-diag");
const bootLogEl = document.getElementById("lx-boot-log");
const bootRetryBtn = document.getElementById("lx-boot-retry");
const bootCopyBtn = document.getElementById("lx-boot-copy");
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
const launcherEl = document.getElementById("lx-launcher");
const launcherSide = document.getElementById("lx-launcher-side");
const launcherGrid = document.getElementById("lx-launcher-grid");
const launcherSearch = document.getElementById("lx-launcher-search");
const appsBtn = document.getElementById("lx-apps-btn");
const placesBtn = document.getElementById("lx-places-btn");
const clockEl = document.getElementById("lx-clock");
const sleepEl = document.getElementById("lx-sleep");
const menubarAppEl = document.getElementById("lx-menubar-app");
const toastEl = document.getElementById("lx-toast");
const taskWindowsEl = document.getElementById("lx-task-windows");
const settingsWin = document.getElementById("lx-settings-win");
const docsWin = document.getElementById("lx-docs-win");
const systemWin = document.getElementById("lx-system-win");
const settingsBody = document.getElementById("lx-settings-body");
const systemBody = document.getElementById("lx-system-body");
const chooserEl = document.getElementById("lx-chooser");
const systemAccountEl = document.getElementById("lx-system-account");
const systemAccountForm = document.getElementById("lx-system-account-form");
const systemAccountErrorEl = document.getElementById("lx-system-account-error");
const authEl = document.getElementById("lx-auth");
const windowsEl = document.getElementById("lx-windows");
const authCopyEl = document.getElementById("lx-auth-copy");
const titleSubEl = document.querySelector(".lx-title span");
const termTitleEl = document.getElementById("lx-term-title");
const systemAccountCopyEl = document.getElementById("lx-system-account-copy");
let savedLinuxAccount = null;
let pendingLinuxPassword = "";
let linuxDiskName = "kwdata";
let linuxPasswordRestore = false;
const macosHintEl = document.getElementById("lx-macos-hint");
const reactosScreen = document.getElementById("lx-reactos-screen");
const reactosStatus = document.getElementById("lx-reactos-status");
const contextMenuEl = document.getElementById("lx-context-menu");
const wallpaperEl = document.querySelector(".lx-wallpaper");
const wallpaperCreditEl = document.querySelector(".lx-wallpaper-credit");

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
let termTouchMoved = false;
let bootStage = "检查浏览器";
let lastErrorReport = "";
let guestLogLines = [];
let launcherCategory = "favorites";
let waylandClientRef = null;
let diskEphemeral = false;
let linuxStarted = false;
const termScreen = createTermScreen({ cols: 112, rows: 30 });
const guestJobs = [];

const WALLPAPERS = [
  { id: "photo", photo: true },
  { id: "dusk", background: "linear-gradient(165deg, #243044 0%, #c9845a 100%)" },
  { id: "forest", background: "linear-gradient(165deg, #102018 0%, #3d6b4f 100%)" },
  { id: "night", background: "linear-gradient(165deg, #0b1020 0%, #2a3d6b 100%)" }
];
let wallpaperIndex = 0;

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

function setStage(stage) {
  bootStage = stage;
}

function envDiagnosis() {
  return diagnoseEnv({
    isolated: globalThis.crossOriginIsolated === true,
    jspi: jspiPresent(),
    ua: navigator.userAgent
  });
}

function renderGuestLog() {
  if (!bootLogEl) return;
  const text = formatGuestLog(guestLogLines);
  bootLogEl.hidden = !text;
  bootLogEl.textContent = text;
}

function rememberGuestOutput(bytes) {
  const text = stripAnsi(new TextDecoder().decode(bytes));
  guestLogLines = pushGuestLog(guestLogLines, text);
  renderGuestLog();
  if (bootEl.hidden || bootStage === "启动终端") return;
  const line = guestLogLines[guestLogLines.length - 1];
  if (line) setBoot(bootTitle.textContent || "正在启动 Debian", line.slice(-120));
}

function showBootFailure(error, stage = bootStage) {
  const raw = formatError(error);
  const hint = hintForError(raw, stage);
  const diagnosis = envDiagnosis();
  const guestLog = formatGuestLog(guestLogLines);
  lastErrorReport = buildErrorReport({ stage, hint, raw, diagnosis, guestLog });
  bootEl.hidden = false;
  desktopEl.hidden = true;
  fallbackEl.hidden = true;
  bootCard.classList.add("is-fail");
  bootRing.hidden = true;
  bootFail.hidden = false;
  setStatus("启动失败", "error");
  setBoot("Debian 未能启动", hint);
  bootStageEl.textContent = `失败阶段：${stage}`;
  bootHintEl.textContent = hint;
  bootRawEl.textContent = raw;
  bootDiagEl.textContent = guestLog ? `${diagnosis}\n\nGuest 日志：\n${guestLog}` : diagnosis;
  renderGuestLog();
  console.error(lastErrorReport, error);
}

async function flushVm() {
  try { await vm?.sync?.({ timeout: 8000 }); } catch {}
}

async function stopVm() {
  try { await pty?.close?.(); } catch {}
  await flushVm();
  try { await vm?.stop?.(); } catch {}
  pty = null;
  vm = null;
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

function paintTerm() {
  termEl.innerHTML = termScreen.toHtml();
  const cursor = termEl.querySelector(".lx-term-cursor");
  if (cursor) cursor.scrollIntoView({ block: "nearest" });
  else termEl.scrollTop = 0;
}

function appendTerm(text) {
  termScreen.write(text);
  paintTerm();
}

function resetTermScreen(text = "") {
  termScreen.reset();
  if (text) termScreen.write(text);
  paintTerm();
}

function showToast(text) {
  if (!toastEl) return;
  toastEl.hidden = !text;
  toastEl.textContent = text || "";
  if (text) setTimeout(() => { if (toastEl.textContent === text) toastEl.hidden = true; }, 4000);
}

function tickClock() {
  if (!clockEl) return;
  const now = new Date();
  const time = now.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
  const date = `${now.getFullYear()}/${now.getMonth() + 1}/${now.getDate()}`;
  clockEl.innerHTML = `<span>${time}</span><span>${date}</span>`;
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

function aptRoutes() {
  return {
    "deb.debian.org": `${location.origin}/linux/apt/deb.debian.org`
  };
}

function aptNetwork(unkernel, worker) {
  const routes = aptRoutes();
  // 主线程可以直接 fetchRoutes(undefined)：只放行列出的 apt 主机，其它名字不解析。
  if (!worker) return unkernel.fetchRoutes(undefined, routes);
  // Worker 模式只能传 spec。routes 由 SDK 内部走 fetchRoutes。
  // 非 apt 流量打到本站立刻关闭的占位地址，避免 .invalid 域名解析拖慢 guest init。
  const wsOrigin = location.origin.replace(/^http/, "ws");
  return {
    kind: "net",
    backend: {
      kind: "wisp",
      servers: `${wsOrigin}/linux/wisp`,
      routes
    }
  };
}

async function attachWayland(wlandClient) {
  if (wland || !vm?.vsock || !vm?.shm) return;
  const buffers = {
    async open(handle) {
      const file = await vm.shm.openId(handle.id);
      if (handle.size && file.size !== handle.size) {
        void file.close();
        throw new Error(`kwshm export ${handle.id}: ${file.size} bytes, the relay says ${handle.size}`);
      }
      return file;
    },
    view(file, offset, length) {
      if (!file.inPlace) return null;
      try { return file.views(offset, length); }
      catch (error) {
        if (error?.code === "EAGAIN") return null;
        throw error;
      }
    },
    readv(file, reads) {
      if (file.inPlace) {
        try {
          for (const item of reads) file.readSync(item.offset, item.dst.length, item.dst);
          return;
        } catch (error) {
          if (error?.code !== "EAGAIN") throw error;
        }
      }
      return Promise.all(reads.map(async (item) => {
        item.dst.set(await file.read(item.offset, item.dst.length));
      }));
    },
    read(file, offset, dst) {
      return buffers.readv(file, [{ offset, dst }]);
    },
    close: (file) => void file.close()
  };
  try {
    wland = await wlandClient.createWland({
      container: waylandEl,
      wasm: "/linux/vendor/wland/wland.wasm",
      link: wlandClient.createStreamLink(vm.vsock.listen(1023)),
      buffers,
      decorations: "server",
      onWindowsChange: renderWaylandTasks
    });
    renderWaylandTasks();
  } catch (error) {
    console.warn("Wayland 桌面未能启动", error);
  }
}

async function startGuestWayland() {
  if (!vm) return;
  try {
    const job = await vm.spawn("/bin/sh", ["-lc", "export PATH=\"/usr/lib/kw/bin:/usr/bin:/bin:$PATH\"; command -v wland >/dev/null && wland --boot || true"], {
      pty: false,
      timeout: 20000,
      user: savedLinuxAccount?.username
    });
    job.stdout?.cancel?.();
    job.stderr?.cancel?.();
    guestJobs.push(job);
  } catch (error) {
    console.warn("未能在 guest 里启动 Wayland 会话", error);
  }
}

function renderWaylandTasks() {
  if (!taskWindowsEl) return;
  const windows = wland?.windows?.() || [];
  taskWindowsEl.replaceChildren(...windows.map((win) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = win.title || win.appId || "窗口";
    button.addEventListener("click", () => win.raise());
    return button;
  }));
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

function syncTermFocusability() {
  termEl.tabIndex = isCoarsePointer() ? -1 : 0;
  document.body.classList.toggle("lx-coarse", isCoarsePointer());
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
  syncTermFocusability();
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

function wantsTouchKeyboard(event) {
  if (!event) return false;
  if (event.pointerType === "touch" || event.pointerType === "pen") return true;
  return isCoarsePointer();
}

function beginTermTouch(event) {
  if (!wantsTouchKeyboard(event)) return;
  if (event.target.closest("button, a, input")) return;
  if (event.target.closest("textarea") && event.target !== imeEl) return;
  termTouch = { x: event.clientX, y: event.clientY, id: event.pointerId, moved: false };
  termTouchMoved = false;
}

function moveTermTouch(event) {
  if (!termTouch || event.pointerId !== termTouch.id) return;
  if (Math.hypot(event.clientX - termTouch.x, event.clientY - termTouch.y) > 12) {
    termTouch.moved = true;
    termTouchMoved = true;
  }
}

function endTermTouch(event) {
  if (!termTouch || (event.pointerId != null && event.pointerId !== termTouch.id)) return;
  const tap = !termTouch.moved;
  termTouch = null;
  if (!tap) return;
  if (event.target !== imeEl && event.cancelable) event.preventDefault();
  openKeyboard();
}

function toggleKeyboard() {
  if (keyboardMode && document.activeElement === imeEl) closeKeyboard();
  else openKeyboard();
}

function holdImeFocus(event) {
  if (event.target.closest("button")) event.preventDefault();
}

function bindChrome() {
  let notePref = null;
  try { notePref = sessionStorage.getItem("lx-note-closed"); } catch {}
  if (notePref === "1") setNoteOpen(false);
  else if (notePref === "0") setNoteOpen(true);
  else setNoteOpen(!isPhoneLayout());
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

  syncTermFocusability();
  window.matchMedia("(pointer: coarse)").addEventListener("change", syncTermFocusability);
  window.addEventListener("resize", syncTermFocusability);

  for (const target of [termWin, termEl, imeEl]) {
    target.addEventListener("pointerdown", beginTermTouch);
    target.addEventListener("pointermove", moveTermTouch);
    target.addEventListener("pointerup", endTermTouch);
    target.addEventListener("pointercancel", () => { termTouch = null; });
  }
  termWin.addEventListener("click", (event) => {
    if (!isCoarsePointer() && event.pointerType !== "touch") return;
    if (event.target.closest("button, textarea, a, input")) return;
    if (termTouchMoved) return;
    event.preventDefault();
    openKeyboard();
  });
  imeEl.addEventListener("touchmove", (event) => {
    if (!isCoarsePointer() || event.touches.length !== 1) return;
    const touch = event.touches[0];
    if (!termTouch) return;
    const dy = termTouch.y - touch.clientY;
    if (Math.abs(dy) < 2 && Math.abs(termTouch.x - touch.clientX) < 2) return;
    termTouch.moved = true;
    termTouchMoved = true;
    termEl.scrollTop += dy;
    termTouch.y = touch.clientY;
    termTouch.x = touch.clientX;
  }, { passive: true });
}

async function startTerminal() {
  if (!welcomed) {
    resetTermScreen(WELCOME);
    welcomed = true;
  }
  pty = await spawnTerminalWithRetry({
    spawn: ({ timeout }) => vm.spawn("/bin/bash", ["-l"], {
      cols: 112,
      rows: 30,
      term: "xterm-256color",
      timeout,
      user: savedLinuxAccount?.username
    }),
    onAttempt(attempt, total) {
      setStage("启动终端");
      setBoot("正在打开桌面", terminalRetryMessage(attempt, total));
    }
  });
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
  if (isPhoneLayout() && !termMaximized) toggleMaximize();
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
      if (isCoarsePointer() && (active === termEl || termWin.contains(active))) {
        focusIme();
        return;
      }
      keyboardMode = false;
      syncDock();
      syncKeysBar();
    }, 0);
  });
}

function setLauncherOpen(open) {
  if (!launcherEl) return;
  launcherEl.hidden = !open;
  if (open) renderLauncher();
}

function renderLauncher() {
  if (!launcherSide || !launcherGrid) return;
  launcherSide.replaceChildren(...DESKTOP_CATEGORIES.map((category) => {
    const button = document.createElement("button");
    button.type = "button";
    button.innerHTML = `<span class="lx-cat-icon" aria-hidden="true"></span><span></span>`;
    button.querySelector(".lx-cat-icon").textContent = category.icon || "•";
    button.querySelector("span:last-child").textContent = category.title;
    button.classList.toggle("is-active", category.id === launcherCategory);
    button.addEventListener("click", () => {
      launcherCategory = category.id;
      renderLauncher();
    });
    return button;
  }));
  const query = (launcherSearch?.value || "").trim().toLowerCase();
  const apps = appsForCategory(launcherCategory).filter((app) => {
    if (!query) return true;
    return `${app.title} ${app.desc}`.toLowerCase().includes(query);
  });
  launcherGrid.replaceChildren(...apps.map((app) => {
    const button = document.createElement("button");
    button.type = "button";
    button.innerHTML = `<span class="lx-app-icon" aria-hidden="true"></span><strong></strong>`;
    button.querySelector(".lx-app-icon").textContent = APP_ICONS[app.id] || app.title.slice(0, 1);
    button.querySelector("strong").textContent = app.title;
    button.title = app.desc;
    button.addEventListener("click", () => launchApp(app.id));
    return button;
  }));
}

function setPageWindow(name, open) {
  const win = name === "settings" ? settingsWin : name === "docs" ? docsWin : name === "system" ? systemWin : null;
  if (win) win.hidden = !open;
}

async function launchApp(id) {
  const app = findApp(id);
  if (!app) return;
  setLauncherOpen(false);
  if (app.kind === "page") {
    if (app.page === "terminal") setTermVisible(true);
    if (app.page === "settings") {
      settingsBody.textContent = "文件保存在这个浏览器里。可用顶部「重置系统」清空 Debian 数据。登录后可通过本站代理访问外网，apt 仍走 Debian 官方源。";
      setPageWindow("settings", true);
    }
    if (app.page === "docs") setPageWindow("docs", true);
    if (app.page === "system") {
      setPageWindow("system", true);
      await fillSystemInfo();
    }
    return;
  }
  if (!pty) return;
  setTermVisible(true);
  if (app.kind === "term") {
    const command = `${packagesReadyCommand(app)}; ${app.command}`;
    await pty.write(`${command}\r`);
    return;
  }
  if (app.kind === "wayland") {
    showToast(`正在准备 ${app.title}…`);
    if (waylandClientRef) await attachWayland(waylandClientRef);
    await startGuestWayland();
    const command = [
      "export PATH=\"/usr/lib/kw/bin:/usr/bin:/bin:$PATH\"",
      packagesReadyCommand(app),
      app.command
    ].join("; ");
    try {
      const job = await vm.spawn("/bin/sh", ["-lc", command], { pty: false, timeout: 120000, user: savedLinuxAccount?.username });
      guestJobs.push(job);
      showToast(`${app.title} 正在打开图形窗口`);
    } catch (error) {
      showToast(`${app.title} 启动失败：${error?.message || error}`);
    }
  }
}

async function fillSystemInfo() {
  if (!vm || !systemBody) return;
  try {
    const result = await vm.exec("sh", ["-lc", "uname -a; echo; cat /etc/os-release | head -n 5"], { timeout: 20000 });
    systemBody.textContent = result.stdout || "没有输出";
  } catch (error) {
    systemBody.textContent = String(error?.message || error);
  }
}

function applyWallpaper(index) {
  wallpaperIndex = ((index % WALLPAPERS.length) + WALLPAPERS.length) % WALLPAPERS.length;
  const item = WALLPAPERS[wallpaperIndex];
  if (!wallpaperEl) return;
  if (item.photo) {
    wallpaperEl.style.background = "";
    if (wallpaperCreditEl) wallpaperCreditEl.hidden = false;
  } else {
    wallpaperEl.style.background = item.background;
    if (wallpaperCreditEl) wallpaperCreditEl.hidden = true;
  }
  try { localStorage.setItem("lx-wallpaper", item.id); } catch {}
}

function restoreWallpaper() {
  let saved = "";
  try { saved = localStorage.getItem("lx-wallpaper") || ""; } catch {}
  const index = Math.max(0, WALLPAPERS.findIndex((item) => item.id === saved));
  applyWallpaper(index);
}

function hideContextMenu() {
  if (contextMenuEl) contextMenuEl.hidden = true;
}

function showContextMenu(clientX, clientY) {
  if (!contextMenuEl || !desktopEl) return;
  contextMenuEl.hidden = false;
  const desk = desktopEl.getBoundingClientRect();
  const menu = contextMenuEl.getBoundingClientRect();
  const left = Math.min(Math.max(8, clientX - desk.left), Math.max(8, desk.width - menu.width - 8));
  const top = Math.min(Math.max(8, clientY - desk.top), Math.max(8, desk.height - menu.height - 8));
  contextMenuEl.style.left = `${Math.round(left)}px`;
  contextMenuEl.style.top = `${Math.round(top)}px`;
}

async function runContextAction(action) {
  hideContextMenu();
  if (action === "term") {
    setTermVisible(true);
    if (menubarAppEl) menubarAppEl.textContent = "Terminal";
    return;
  }
  if (action === "settings") {
    await launchApp("settings");
    return;
  }
  if (action === "system") {
    await launchApp("system");
    return;
  }
  if (action === "apps") {
    setLauncherOpen(true);
    return;
  }
  if (action === "wallpaper") applyWallpaper(wallpaperIndex + 1);
}

function bindDesktop() {
  restoreWallpaper();
  tickClock();
  setInterval(tickClock, 30000);
  appsBtn?.addEventListener("click", () => setLauncherOpen(launcherEl.hidden));
  placesBtn?.addEventListener("click", () => launchApp("files"));
  document.getElementById("lx-launcher-apps")?.addEventListener("click", () => {
    launcherCategory = "all";
    renderLauncher();
  });
  document.getElementById("lx-sleep-btn")?.addEventListener("click", () => { void sleepDesktop(); });
  document.getElementById("lx-restart-btn")?.addEventListener("click", () => { void restartDesktop(); });
  document.getElementById("lx-wake-btn")?.addEventListener("click", () => location.reload());
  document.getElementById("lx-dock-apps")?.addEventListener("click", () => setLauncherOpen(launcherEl.hidden));
  launcherSearch?.addEventListener("input", renderLauncher);
  launcherEl?.addEventListener("click", (event) => {
    if (event.target === launcherEl) setLauncherOpen(false);
  });
  document.querySelectorAll("[data-page-close]").forEach((button) => {
    button.addEventListener("click", () => setPageWindow(button.dataset.pageClose, false));
  });
  desktopEl?.addEventListener("contextmenu", (event) => {
    if (desktopEl.hidden) return;
    if (event.target.closest(".lx-window, .lx-dock, .lx-menubar, .lx-launcher, .lx-keys, .lx-context-menu, .lx-sleep, .lx-toast")) return;
    event.preventDefault();
    showContextMenu(event.clientX, event.clientY);
  });
  contextMenuEl?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-ctx]");
    if (!button) return;
    void runContextAction(button.dataset.ctx);
  });
  document.addEventListener("pointerdown", (event) => {
    if (!contextMenuEl || contextMenuEl.hidden) return;
    if (event.target.closest("#lx-context-menu")) return;
    hideContextMenu();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") hideContextMenu();
  });
}

async function runDock(action) {
  if (action === "apps") {
    setLauncherOpen(launcherEl.hidden);
    return;
  }
  if (action === "sys" || action === "settings") {
    await launchApp(action === "settings" ? "settings" : "system");
    return;
  }
  if (action === "term") {
    setTermVisible(true);
    if (menubarAppEl) menubarAppEl.textContent = "Terminal";
    return;
  }
  if (!pty) return;
  setTermVisible(true);
  if (action === "files") await pty.write("ls -la ~\r");
}

async function sleepDesktop() {
  setLauncherOpen(false);
  await stopVm();
  desktopEl.hidden = true;
  if (sleepEl) sleepEl.hidden = false;
  setStatus("已休眠", "boot");
}

async function restartDesktop() {
  if (!confirm("Restart 会重新启动 Debian 桌面。本机保存的文件会保留。确定继续？")) return;
  await stopVm();
  location.reload();
}

async function resetSystem() {
  if (!confirm("重置会清空这个浏览器里保存的 Debian 文件，并重新启动。确定继续？")) return;
  setStatus("正在重置…");
  try { await pty?.close?.(); } catch {}
  try { await vm?.stop(); } catch {}
  const { unkernel } = await loadSdk();
  try { await unkernel.resetDataDisk({ backend: "opfs", name: linuxDiskName }); } catch {}
  try { await unkernel.resetDataDisk({ backend: "idb", name: linuxDiskName }); } catch {}
  location.reload();
}

async function createKernelWithFallback(sdk, isolated, opfs, backend) {
  const attempts = kernelAttempts({ isolated, opfs, backend });
  let lastError = null;
  for (const attempt of attempts) {
    setStage(attempt.stage);
    diskBackend = attempt.backend;
    setBoot("正在启动 Debian", attempt.worker
      ? `${attempt.stage}，内核在独立线程中启动…`
      : `${attempt.stage}，内核在主线程中启动…`);
    setStatus("正在启动 Debian");
    try {
      const kernel = await sdk.unkernel.createKernel({
        distro: DISTRO_URL,
        shm: true,
        gl: attempt.gl,
        gpu: attempt.gpu,
        worker: attempt.worker,
        disks: [{ kind: "data", template: "bundled", backend: attempt.backend, mode: "persistent", name: linuxDiskName }],
        net: aptNetwork(sdk.unkernel, attempt.worker),
        memoryMiB: 768,
        memoryFallbackMiB: [512, 384, 256],
        onProgress(progress) {
          if (progress?.stage) setBoot("正在启动 Debian", String(progress.stage));
        },
        log(line) {
          if (diskLogLooksEphemeral(line)) diskEphemeral = true;
          if (String(line).includes("[host]")) console.info(line);
        }
      });
      if (attempt.id !== "preferred") {
        console.warn(`云电脑已降级启动：${attempt.stage}`);
      }
      return { kernel, attempt };
    } catch (error) {
      lastError = error;
      console.warn(`云电脑启动回退：${attempt.stage} 失败`, formatError(error), error);
      await stopVm();
    }
  }
  throw lastError || new Error("所有内核启动方案都失败了");
}

function showGate(name) {
  if (chooserEl) chooserEl.hidden = name !== "chooser";
  if (systemAccountEl) systemAccountEl.hidden = name !== "system-account";
  if (authEl) authEl.hidden = name !== "auth";
  if (windowsEl) windowsEl.hidden = name !== "windows";
  if (name !== "linux") {
    bootEl.hidden = true;
    desktopEl.hidden = true;
    fallbackEl.hidden = true;
    if (sleepEl) sleepEl.hidden = true;
  }
}

function setSystemAccountError(text) {
  if (!systemAccountErrorEl) return;
  systemAccountErrorEl.hidden = !text;
  systemAccountErrorEl.textContent = text || "";
}

function applySavedLinuxAccount(account) {
  savedLinuxAccount = account || null;
  if (!titleSubEl) return;
  if (!account) {
    titleSubEl.textContent = "浏览器里的 Debian 桌面";
    return;
  }
  const label = account.displayName || account.username;
  titleSubEl.textContent = label ? `系统账号 ${label}` : "浏览器里的 Debian 桌面";
  if (termTitleEl) termTitleEl.textContent = account.username ? `终端 · ${account.username}@debian` : "终端 · user@debian";
}

async function enterLinuxWithAccount(account) {
  applySavedLinuxAccount(account);
  const siteUser = await fetchAccountUser();
  linuxDiskName = vdiDiskName(siteUser?.id, account?.username);
  showGate("linux");
  await startLinux();
}

async function openLinuxSystemAccount() {
  const result = await fetchVdiSystemAccount();
  if (result.status === 401) {
    if (authCopyEl) {
      authCopyEl.textContent = "选择 LINUX 云电脑后，需要先登录或注册。登录后会填写系统账号。";
    }
    showGate("auth");
    setStatus("请先登录", "boot");
    return;
  }
  if (!result.ok) {
    showGate("system-account");
    setSystemAccountError(result.data?.error || "暂时无法读取已保存的系统账号，请稍后重试。");
    setStatus("请填写系统账号", "boot");
    return;
  }
  if (result.data?.created && result.data.account) {
    await enterLinuxWithAccount(result.data.account);
    return;
  }
  setSystemAccountError("");
  linuxPasswordRestore = false;
  const usernameInput = systemAccountForm?.querySelector("[name=username]");
  if (usernameInput) usernameInput.readOnly = false;
  if (systemAccountCopyEl) {
    systemAccountCopyEl.textContent = "请填写这台云电脑的系统账号。提交后会作为这台系统的相关信息保存在平台上，并绑定当前登录的网站账号。";
  }
  showGate("system-account");
  setStatus("请填写系统账号", "boot");
  systemAccountForm?.querySelector("[name=username]")?.focus();
}

function showLinuxPasswordRestore(account) {
  linuxPasswordRestore = true;
  applySavedLinuxAccount(account);
  if (systemAccountCopyEl) {
    systemAccountCopyEl.textContent = "这台浏览器还没有这套 Debian 登录用户。请再输入系统密码，用来在 Debian 里创建该账号。密码不会写进日志。";
  }
  const usernameInput = systemAccountForm?.querySelector("[name=username]");
  if (usernameInput) {
    usernameInput.value = account?.username || "";
    usernameInput.readOnly = true;
  }
  showGate("system-account");
  setStatus("请输入系统密码", "boot");
  systemAccountForm?.querySelector("[name=password]")?.focus();
}

function bindGate() {
  document.querySelectorAll("[data-vdi]").forEach((button) => {
    button.addEventListener("click", () => {
      void chooseVdi(button.dataset.vdi);
    });
  });
  document.getElementById("lx-auth-back")?.addEventListener("click", () => showGate("chooser"));
  document.getElementById("lx-system-account-back")?.addEventListener("click", () => showGate("chooser"));
  systemAccountForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    void submitLinuxSystemAccount();
  });
  document.getElementById("lx-windows-back")?.addEventListener("click", () => {
    void stopReactos();
    showGate("chooser");
  });
  document.getElementById("lx-windows-linux")?.addEventListener("click", () => {
    void stopReactos();
    void chooseVdi("linux");
  });
  for (const id of ["lx-auth-login", "lx-auth-register"]) {
    document.getElementById(id)?.addEventListener("click", () => markVdiLoginReturn());
  }
}

function showMacosHint(visible) {
  if (macosHintEl) macosHintEl.hidden = !visible;
}

async function openMacosCloud() {
  const user = await fetchAccountUser();
  if (isMacosTestAccount(user?.email)) {
    showMacosHint(false);
    window.open("/linux/macos", "_blank", "noopener");
    return;
  }
  showMacosHint(true);
  setStatus("当前仅限指定测试账号使用", "boot");
}

async function chooseVdi(choice) {
  if (choice === "macos") {
    await openMacosCloud();
    return;
  }
  showMacosHint(false);
  if (choice !== "linux" && choice !== "windows") return;
  writeVdiChoice(choice);
  const signedIn = await fetchSignedIn();
  if (!signedIn) {
    if (authCopyEl) {
      authCopyEl.textContent = choice === "windows"
        ? "选择 WIN系统 云电脑后，需要先登录或注册。登录后会进入 winRos 云电脑。"
        : "选择 LINUX 云电脑后，需要先登录或注册。登录后会填写系统账号。";
    }
    showGate("auth");
    setStatus("请先登录", "boot");
    return;
  }
  if (choice === "windows") {
    showGate("windows");
    setStatus("正在启动 winRos", "boot");
    try {
      await startReactos({
        screen: reactosScreen,
        onStatus(text) {
          if (reactosStatus) reactosStatus.textContent = text;
        }
      });
      if (reactosStatus) reactosStatus.textContent = "winRos 已启动";
      setStatus("winRos 已就绪", "ready");
    } catch (error) {
      if (reactosStatus) reactosStatus.textContent = String(error?.message || error);
      setStatus("winRos 启动失败", "error");
    }
    return;
  }
  await openLinuxSystemAccount();
}

async function submitLinuxSystemAccount() {
  if (!systemAccountForm) return;
  const form = new FormData(systemAccountForm);
  const payload = {
    displayName: String(form.get("displayName") || ""),
    username: String(form.get("username") || ""),
    password: String(form.get("password") || ""),
    confirmPassword: String(form.get("confirmPassword") || "")
  };
  setSystemAccountError("");
  if (linuxPasswordRestore) {
    if (!payload.password || payload.password !== payload.confirmPassword) {
      setSystemAccountError("两次输入的系统密码不一致。");
      return;
    }
    pendingLinuxPassword = payload.password;
    systemAccountForm.reset();
    linuxPasswordRestore = false;
    await enterLinuxWithAccount(savedLinuxAccount || { username: payload.username, displayName: payload.displayName });
    return;
  }
  const result = await saveVdiSystemAccount(payload);
  if (result.status === 401) {
    showGate("auth");
    setStatus("请先登录", "boot");
    return;
  }
  if (!result.ok) {
    setSystemAccountError(result.data?.error || "系统账号保存失败，请稍后重试。");
    return;
  }
  pendingLinuxPassword = payload.password;
  systemAccountForm.reset();
  await enterLinuxWithAccount(result.data?.account || { username: payload.username, displayName: payload.displayName });
}

async function runVdiGate() {
  bindGate();
  showGate("chooser");
  setStatus("请选择云电脑", "boot");
  const resume = consumeVdiResume();
  const choice = readVdiChoice();
  if (resume && choice) await chooseVdi(choice);
}

async function startLinux() {
  if (linuxStarted) return;
  linuxStarted = true;
  bootEl.hidden = false;
  await bootLinux();
}

async function boot() {
  bindChrome();
  bindDesktop();
  bindTerminalInput();
  bindVisualViewport();
  window.addEventListener("pagehide", () => { void stopVm(); });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void flushVm();
  });
  setInterval(() => { void flushVm(); }, 2000);
  resetBtn.addEventListener("click", () => resetSystem().catch((error) => {
    setStatus("重置失败", "error");
    setBoot("重置失败", formatError(error));
  }));
  await runVdiGate();
}

async function bootLinux() {
  resetBtn.disabled = false;
  bootRetryBtn.addEventListener("click", () => location.reload());
  bootCopyBtn.addEventListener("click", async () => {
    const text = lastErrorReport || bootRawEl.textContent || "";
    try {
      await navigator.clipboard.writeText(text);
      bootCopyBtn.textContent = "已复制";
      setTimeout(() => { bootCopyBtn.textContent = "复制报错信息"; }, 1500);
    } catch {
      bootCopyBtn.textContent = "复制失败，请手动选中文本";
    }
  });
  document.querySelectorAll("[data-dock]").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.dock === "keyboard") return;
      runDock(button.dataset.dock);
    });
  });

  if (!jspiPresent()) {
    setStage("检测浏览器");
    showFallback("当前浏览器没有 WebAssembly.Suspending / promising，无法启动 Linux 内核。");
    return;
  }

  let sdk;
  try {
    setStage("加载组件");
    setBoot("正在加载运行环境", "读取 unkernel 与 Wayland 组件…");
    sdk = await loadSdk();
    waylandClientRef = sdk.wlandClient;
  } catch (error) {
    showBootFailure(error, "加载组件");
    return;
  }

  try {
    setStage("检测浏览器");
    const support = await sdk.unkernel.checkSupport();
    if (!support.ok) {
      showFallback((support.problems || []).join("；") || "当前浏览器缺少运行 Linux 所需的能力。");
      return;
    }
  } catch (error) {
    showBootFailure(error, "检测浏览器");
    return;
  }

  try {
    const isolated = globalThis.crossOriginIsolated === true;
    let opfs = false;
    try { opfs = isolated && await sdk.unkernel.opfsAvailable(); } catch { opfs = false; }
    try { await navigator.storage?.persist?.(); } catch {}
    const disk = await resolveDiskBackend(sdk.unkernel, { isolated, opfs, name: linuxDiskName });
    diskEphemeral = false;
    const { kernel, attempt } = await createKernelWithFallback(sdk, isolated, opfs || disk.backend === "opfs", disk.backend);
    vm = kernel;
    guestLogLines = [];
    vm.onOutput((bytes) => rememberGuestOutput(bytes));
    if (savedLinuxAccount?.username) {
      setStage("创建系统账号");
      setBoot("正在准备系统账号", "把已保存的系统用户写入 Debian…");
      try {
        await provisionLinuxGuestAccount(vm, {
          username: savedLinuxAccount.username,
          displayName: savedLinuxAccount.displayName,
          password: pendingLinuxPassword
        });
      } catch (error) {
        pendingLinuxPassword = "";
        if (error?.code === "NEED_PASSWORD") {
          await stopVm();
          linuxStarted = false;
          showLinuxPasswordRestore(savedLinuxAccount);
          return;
        }
        throw error;
      }
      pendingLinuxPassword = "";
    }
    setStage("启动终端");
    setBoot("正在打开桌面", terminalRetryMessage(1));
    resetTermScreen();
    await startTerminal();
    bootEl.hidden = true;
    desktopEl.hidden = false;
    setStage("启动桌面");
    await attachWayland(sdk.wlandClient);
    void startGuestWayland();
    if (attempt.id !== "preferred") {
      setStatus(`Debian 已就绪（${attempt.stage}）`, "ready");
      console.info(`云电脑以降级模式就绪：${attempt.stage}`);
    } else {
      setStatus("Debian 已就绪", "ready");
    }
    if (diskEphemeral) {
      setStatus("Debian 已就绪，但这次改动可能无法保存", "error");
      showToast("本机数据盘未能持久保存。请关闭其它云电脑标签页后重新打开。");
    }
    syncKeysBar();
  } catch (error) {
    showBootFailure(error, bootStage);
  }
}

boot();
