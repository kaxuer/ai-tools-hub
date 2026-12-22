/** 用本站托管的 v86 启动 winRos。镜像按 Range 读取，不整份载入。 */

const REACTOS_DISK_SIZE = 734003200;

let emulator = null;
let mouseScreen = null;
let mouseHint = null;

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

function setMouseHint(locked) {
  if (!mouseHint) return;
  mouseHint.hidden = false;
  mouseHint.textContent = locked
    ? "鼠标已锁定，按 ESC 释放"
    : "点击屏幕锁定鼠标，按 ESC 释放";
}

function onScreenClick() {
  if (!emulator) return;
  try { emulator.mouse_set_enabled?.(true); } catch {}
  try { emulator.lock_mouse?.(); } catch {}
}

function onPointerLockChange() {
  setMouseHint(document.pointerLockElement != null);
}

function bindMouse(screen) {
  unbindMouse();
  mouseScreen = screen;
  mouseHint = document.getElementById("lx-reactos-hint");
  screen?.addEventListener("click", onScreenClick);
  document.addEventListener("pointerlockchange", onPointerLockChange);
  setMouseHint(false);
}

function unbindMouse() {
  mouseScreen?.removeEventListener("click", onScreenClick);
  document.removeEventListener("pointerlockchange", onPointerLockChange);
  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch {}
  }
  mouseScreen = null;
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
      async: true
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
