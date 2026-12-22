/** 用本站托管的 v86 启动 ReactOS。镜像按 Range 读取，不整份载入。 */

const REACTOS_DISK_SIZE = 734003200;

let emulator = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (globalThis.V86) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("ReactOS 运行组件加载失败"));
    document.head.appendChild(script);
  });
}

export async function startReactos({ screen, onStatus }) {
  if (emulator) return emulator;
  onStatus?.("正在加载 ReactOS 运行环境…");
  await loadScript("/linux/vendor/v86/libv86.js");
  if (typeof globalThis.V86 !== "function") throw new Error("ReactOS 运行组件不可用");
  onStatus?.("正在启动 ReactOS…");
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
    net_device_type: "virtio",
    autostart: true
  });
  return emulator;
}

export async function stopReactos() {
  if (!emulator) return;
  try { await emulator.stop(); } catch {}
  try { emulator.destroy?.(); } catch {}
  emulator = null;
}
