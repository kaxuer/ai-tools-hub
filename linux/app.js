const statusEl = document.getElementById("lx-status");
const bootEl = document.getElementById("lx-boot");
const bootTitle = document.getElementById("lx-boot-title");
const bootMsg = document.getElementById("lx-boot-msg");
const fallbackEl = document.getElementById("lx-fallback");
const fallbackDetail = document.getElementById("lx-fallback-detail");
const desktopEl = document.getElementById("lx-desktop");
const termEl = document.getElementById("lx-term");
const resetBtn = document.getElementById("lx-reset");
const waylandEl = document.getElementById("lx-wayland");
const noteEl = document.getElementById("lx-note");
const noteToggle = document.getElementById("lx-note-toggle");
const noteClose = document.getElementById("lx-note-close");
const termWin = document.getElementById("lx-term-win");
const maxBtn = document.querySelector('[data-win="max"]');

const DISTRO_URL = "/linux/distros/debian.erofs";
const encoder = new TextEncoder();
let vm = null;
let pty = null;
let wland = null;
let diskBackend = "idb";
let termOpen = false;
let termMaximized = false;
let welcomed = false;

const WELCOME = [
  "欢迎使用云电脑终端。文件会保存在这个浏览器里。",
  "可以先试：ls",
  "安装软件示例：sudo apt-get update    然后    sudo apt-get install -y tree",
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

function syncDock() {
  document.querySelectorAll("[data-dock]").forEach((button) => {
    const active = button.dataset.dock === "term" && termOpen && !termWin.hidden;
    button.classList.toggle("is-active", active);
  });
}

function setTermVisible(open) {
  termOpen = open;
  termWin.hidden = !open;
  if (!open) {
    termMaximized = false;
    termWin.classList.remove("is-max");
    maxBtn.textContent = "□";
    maxBtn.setAttribute("aria-label", "最大化终端");
  } else {
    termEl.focus();
  }
  syncDock();
}

function toggleMaximize() {
  if (!termOpen) setTermVisible(true);
  termMaximized = !termMaximized;
  termWin.classList.toggle("is-max", termMaximized);
  maxBtn.textContent = termMaximized ? "❐" : "□";
  maxBtn.setAttribute("aria-label", termMaximized ? "还原终端" : "最大化终端");
  termEl.focus();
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
  termWin.addEventListener("mousedown", () => {
    if (termOpen) {
      termEl.focus();
      syncDock();
    }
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
  termEl.addEventListener("keydown", async (event) => {
    if (!pty) return;
    const key = event.key;
    let data = "";
    if (event.ctrlKey && key.length === 1) {
      data = String.fromCharCode(key.toUpperCase().charCodeAt(0) - 64);
    } else if (key === "Enter") data = "\r";
    else if (key === "Backspace") data = "\x7f";
    else if (key === "Tab") data = "\t";
    else if (key === "Escape") data = "\x1b";
    else if (key === "ArrowUp") data = "\x1b[A";
    else if (key === "ArrowDown") data = "\x1b[B";
    else if (key === "ArrowRight") data = "\x1b[C";
    else if (key === "ArrowLeft") data = "\x1b[D";
    else if (key.length === 1) data = key;
    if (!data) return;
    event.preventDefault();
    await pty.write(data);
  });
  termEl.addEventListener("paste", async (event) => {
    if (!pty) return;
    event.preventDefault();
    const text = event.clipboardData?.getData("text") || "";
    if (text) await pty.write(text);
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
  resetBtn.addEventListener("click", () => resetSystem().catch((error) => {
    setStatus("重置失败", "error");
    setBoot("重置失败", String(error?.message || error));
  }));
  document.querySelectorAll("[data-dock]").forEach((button) => {
    button.addEventListener("click", () => runDock(button.dataset.dock));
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
  } catch (error) {
    console.error(error);
    bootEl.hidden = false;
    desktopEl.hidden = true;
    setStatus("启动失败", "error");
    setBoot("Debian 未能启动", String(error?.message || error));
  }
}

boot();
