/** 用本站托管的 v86 启动 winRos。镜像按 Range 读取，不整份载入。 */

const REACTOS_DISK_SIZE = 734003200;
const DISK_CHUNK_SIZE = 256 * 1024;
const MOVE_STEP = 2;

let emulator = null;
let mouseScreen = null;
let mouseHint = null;
let guestX = 0;
let guestY = 0;
let cursorPinned = false;
let syncingCursor = false;
let replayingClick = false;
let targetX = 0;
let targetY = 0;
let moveTimer = 0;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (globalThis.V86) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("winRos 运行组件加载失败"));
    document.head.appendChild(script);
  });
}

function setMouseHint() {
  if (!mouseHint) return;
  mouseHint.hidden = false;
  mouseHint.textContent = "移动鼠标即可对准，单击选中，双击打开";
}

function screenCanvas() {
  return mouseScreen?.querySelector("canvas") || null;
}

function sendGuestDelta(dx, dy, step = MOVE_STEP) {
  const canvas = screenCanvas();
  if (!canvas || (!dx && !dy)) return;
  let leftX = Math.round(dx);
  let leftY = Math.round(dy);
  while (leftX || leftY) {
    const stepX = Math.max(-step, Math.min(step, leftX));
    const stepY = Math.max(-step, Math.min(step, leftY));
    const event = new MouseEvent("mousemove", { bubbles: true, cancelable: true, view: window });
    Object.defineProperty(event, "movementX", { value: stepX });
    Object.defineProperty(event, "movementY", { value: stepY });
    event.winrosSynthetic = true;
    canvas.dispatchEvent(event);
    leftX -= stepX;
    leftY -= stepY;
  }
}

function pinGuestCursor() {
  if (!screenCanvas()) return false;
  syncingCursor = true;
  sendGuestDelta(-2400, -2400, 40);
  guestX = 0;
  guestY = 0;
  cursorPinned = true;
  syncingCursor = false;
  return true;
}

function guestPointFromEvent(event) {
  const canvas = screenCanvas();
  if (!canvas) return null;
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
    return null;
  }
  return {
    x: Math.round(Math.max(0, Math.min(canvas.width - 1, ((event.clientX - rect.left) / rect.width) * canvas.width))),
    y: Math.round(Math.max(0, Math.min(canvas.height - 1, ((event.clientY - rect.top) / rect.height) * canvas.height)))
  };
}

function pumpCursor() {
  moveTimer = 0;
  if (!cursorPinned) return;
  const dx = targetX - guestX;
  const dy = targetY - guestY;
  if (!dx && !dy) return;
  const stepX = Math.sign(dx) * Math.min(MOVE_STEP, Math.abs(dx));
  const stepY = Math.sign(dy) * Math.min(MOVE_STEP, Math.abs(dy));
  syncingCursor = true;
  sendGuestDelta(stepX, stepY, MOVE_STEP);
  syncingCursor = false;
  guestX += stepX;
  guestY += stepY;
  if (guestX !== targetX || guestY !== targetY) {
    moveTimer = window.setTimeout(pumpCursor, 8);
  }
}

function syncGuestCursor(event) {
  if (!emulator) return false;
  const point = guestPointFromEvent(event);
  if (!point) return false;
  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch {}
  }
  if (!cursorPinned && !pinGuestCursor()) return false;
  targetX = point.x;
  targetY = point.y;
  if (!moveTimer && (guestX !== targetX || guestY !== targetY)) pumpCursor();
  return true;
}

function cursorSettled() {
  return cursorPinned && !moveTimer && guestX === targetX && guestY === targetY;
}

function onPointerMove(event) {
  if (!event.isTrusted || event.winrosSynthetic || syncingCursor || replayingClick) return;
  if (!mouseScreen || !mouseScreen.contains(event.target)) return;
  if (!syncGuestCursor(event)) return;
  event.stopImmediatePropagation();
}

function replayMouse(canvas, type, event) {
  const next = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    view: window,
    clientX: event.clientX,
    clientY: event.clientY,
    button: event.button,
    buttons: type === "mousedown" ? event.buttons || 1 : 0,
    which: event.which || 1
  });
  next.winrosSynthetic = true;
  canvas.dispatchEvent(next);
}

function onPointerDown(event) {
  if (!event.isTrusted || replayingClick || syncingCursor) return;
  if (!mouseScreen || !mouseScreen.contains(event.target)) return;
  const canvas = screenCanvas();
  if (!canvas) return;
  if (!syncGuestCursor(event)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  replayingClick = true;
  const started = Date.now();
  const wait = () => {
    if (!cursorSettled() && Date.now() - started < 1500) {
      window.setTimeout(wait, 16);
      return;
    }
    replayMouse(canvas, "mousedown", event);
    replayingClick = false;
  };
  wait();
}

function onPointerUp(event) {
  if (!event.isTrusted || syncingCursor) return;
  if (!mouseScreen || !mouseScreen.contains(event.target)) return;
  const canvas = screenCanvas();
  if (!canvas) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const started = Date.now();
  const wait = () => {
    if ((!cursorSettled() || replayingClick) && Date.now() - started < 1500) {
      window.setTimeout(wait, 16);
      return;
    }
    replayingClick = true;
    replayMouse(canvas, "mouseup", event);
    replayingClick = false;
  };
  wait();
}

function bindMouse(screen) {
  unbindMouse();
  mouseScreen = screen;
  mouseHint = document.getElementById("lx-reactos-hint");
  cursorPinned = false;
  guestX = 0;
  guestY = 0;
  window.addEventListener("mousemove", onPointerMove, true);
  window.addEventListener("mousedown", onPointerDown, true);
  window.addEventListener("mouseup", onPointerUp, true);
  setMouseHint();
}

function unbindMouse() {
  window.removeEventListener("mousemove", onPointerMove, true);
  window.removeEventListener("mousedown", onPointerDown, true);
  window.removeEventListener("mouseup", onPointerUp, true);
  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch {}
  }
  if (moveTimer) window.clearTimeout(moveTimer);
  moveTimer = 0;
  mouseScreen = null;
  cursorPinned = false;
  if (mouseHint) mouseHint.hidden = true;
  mouseHint = null;
}

export async function startReactos({ screen, onStatus }) {
  if (emulator) {
    bindMouse(screen);
    return emulator;
  }
  onStatus?.("正在加载 winRos 运行环境…");
  await loadScript("/linux/vendor/v86/libv86.js");
  if (typeof globalThis.V86 !== "function") throw new Error("winRos 运行组件不可用");
  onStatus?.("正在启动 winRos…");
  emulator = new globalThis.V86({
    wasm_path: "/linux/vendor/v86/v86.wasm",
    memory_size: 512 * 1024 * 1024,
    vga_memory_size: 8 * 1024 * 1024,
    screen_container: screen,
    bios: { url: "/linux/vendor/v86/seabios.bin" },
    vga_bios: { url: "/linux/vendor/v86/vgabios.bin" },
    hda: {
      url: "/linux/reactos/hda.img",
      size: REACTOS_DISK_SIZE,
      async: true,
      fixed_chunk_size: DISK_CHUNK_SIZE
    },
    initial_state: { url: "/linux/reactos/reactos_state-v3.bin.zst" },
    mac_address_translation: true,
    acpi: true,
    net_device: { type: "virtio" },
    autostart: true
  });
  bindMouse(screen);
  try { emulator.mouse_set_enabled?.(true); } catch {}
  emulator.add_listener?.("emulator-loaded", () => {
    try { emulator.mouse_set_enabled?.(true); } catch {}
    if (emulator && !emulator.is_running?.()) {
      try { emulator.run?.(); } catch {}
    }
  });
  return emulator;
}

export async function stopReactos() {
  unbindMouse();
  if (!emulator) return;
  try { await emulator.stop(); } catch {}
  try { emulator.destroy?.(); } catch {}
  emulator = null;
}
