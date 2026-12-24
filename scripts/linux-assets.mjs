/** 把 unkernel / wland 浏览器文件和 Debian 镜像放进 dist/linux，并按 Cloudflare 单文件 25 MiB 上限切开镜像。 */
import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { DEBIAN_CHUNK_BYTES, MAX_STATIC_ASSET_BYTES } from "../src/linux.js";

const UNKERNEL_VERSION = "0.3.0-261211-8c60aa6";
const DEBIAN = {
  url: `https://github.com/pithings/unkernel/releases/download/v${UNKERNEL_VERSION}/debian.erofs`,
  size: 77791232,
  sha256: "15c80aff5089bf6cbcd82964bcecafa1bea5086aa526170bcbd4974b947cdf78",
  image: "debian-13.7-f690ed220a14dcec"
};

const SKIP_UNKERNEL = new Set(["cli.mjs", "cli.d.mts", "node.mjs", "node.d.mts"]);
const SKIP_WLAND = new Set(["cli.mjs", "cli.d.mts", "index.html", "index.mjs", "index.d.mts", "headless.mjs", "headless.d.mts"]);

async function copyFiltered(fromDir, toDir, skip) {
  await mkdir(toDir, { recursive: true });
  for (const entry of await readdir(fromDir, { withFileTypes: true })) {
    if (skip.has(entry.name) || entry.name.endsWith(".d.mts") || entry.name.endsWith(".br")) continue;
    const from = join(fromDir, entry.name);
    const to = join(toDir, entry.name);
    if (entry.isDirectory()) await copyFiltered(from, to, skip);
    else await cp(from, to);
  }
}

async function sha256File(file) {
  return createHash("sha256").update(await readFile(file)).digest("hex");
}

async function ensureDebianImage(cacheFile) {
  try {
    const info = await stat(cacheFile);
    if (info.size === DEBIAN.size && await sha256File(cacheFile) === DEBIAN.sha256) return;
  } catch {}
  await mkdir(dirname(cacheFile), { recursive: true });
  const response = await fetch(DEBIAN.url, { redirect: "follow" });
  if (!response.ok) throw new Error(`下载 Debian 镜像失败：HTTP ${response.status}`);
  await pipeline(Readable.fromWeb(response.body), createWriteStream(cacheFile));
  const info = await stat(cacheFile);
  const hash = await sha256File(cacheFile);
  if (info.size !== DEBIAN.size || hash !== DEBIAN.sha256) {
    await rm(cacheFile, { force: true });
    throw new Error(`Debian 镜像校验失败：size=${info.size} sha256=${hash}`);
  }
}

async function splitDebian(cacheFile, outDir) {
  const bytes = await readFile(cacheFile);
  const parts = [];
  for (let offset = 0, index = 0; offset < bytes.length; offset += DEBIAN_CHUNK_BYTES, index++) {
    const name = `debian.erofs.${index}`;
    const slice = bytes.subarray(offset, Math.min(bytes.length, offset + DEBIAN_CHUNK_BYTES));
    if (slice.length > MAX_STATIC_ASSET_BYTES) throw new Error(`${name} 超过 Cloudflare 单文件 25 MiB 上限`);
    await writeFile(join(outDir, name), slice);
    parts.push(name);
  }
  await writeFile(join(outDir, "debian.json"), JSON.stringify({
    size: bytes.length,
    sha256: DEBIAN.sha256,
    image: DEBIAN.image,
    chunkSize: DEBIAN_CHUNK_BYTES,
    parts
  }, null, 2) + "\n");
}

const REACTOS = {
  size: 734003200,
  partBytes: 1024 * 1024,
  partBase: "https://c.copy.sh/reactos-v3",
  stateUrl: "https://i.copy.sh/reactos_state-v3.bin.zst",
  stateSize: 18317954,
  bios: {
    seabios: "https://raw.githubusercontent.com/copy/v86/master/bios/seabios.bin",
    vgabios: "https://raw.githubusercontent.com/copy/v86/master/bios/vgabios.bin"
  }
};

async function downloadFile(url, dest) {
  const response = await fetch(url, { redirect: "follow" });
  if (!response.ok) throw new Error(`下载失败 ${url}：HTTP ${response.status}`);
  await mkdir(dirname(dest), { recursive: true });
  await pipeline(Readable.fromWeb(response.body), createWriteStream(dest));
}

async function ensureReactosDisk(cacheFile) {
  try {
    const info = await stat(cacheFile);
    if (info.size === REACTOS.size) return;
  } catch {}
  await mkdir(dirname(cacheFile), { recursive: true });
  const { open } = await import("node:fs/promises");
  const handle = await open(cacheFile, "w");
  const total = REACTOS.size / REACTOS.partBytes;
  try {
    const concurrency = 8;
    for (let index = 0; index < total; index += concurrency) {
      const batch = [];
      for (let offset = 0; offset < concurrency && index + offset < total; offset++) {
        const part = index + offset;
        const start = part * REACTOS.partBytes;
        const end = start + REACTOS.partBytes;
        batch.push((async () => {
          const url = `${REACTOS.partBase}/${start}-${end}.img`;
          const response = await fetch(url, { redirect: "follow" });
          if (!response.ok) throw new Error(`下载 ReactOS 分块失败 ${url}：HTTP ${response.status}`);
          const bytes = Buffer.from(await response.arrayBuffer());
          if (bytes.length !== REACTOS.partBytes) throw new Error(`ReactOS 分块大小不对：${url} ${bytes.length}`);
          return { start, bytes };
        })());
      }
      const parts = await Promise.all(batch);
      for (const part of parts) await handle.write(part.bytes, 0, part.bytes.length, part.start);
    }
  } finally {
    await handle.close();
  }
  const info = await stat(cacheFile);
  if (info.size !== REACTOS.size) {
    await rm(cacheFile, { force: true });
    throw new Error(`ReactOS 镜像大小不对：${info.size}`);
  }
}

async function splitReactos(cacheFile, outDir) {
  const bytes = await readFile(cacheFile);
  const parts = [];
  for (let offset = 0, index = 0; offset < bytes.length; offset += DEBIAN_CHUNK_BYTES, index++) {
    const name = `hda.img.${index}`;
    const slice = bytes.subarray(offset, Math.min(bytes.length, offset + DEBIAN_CHUNK_BYTES));
    if (slice.length > MAX_STATIC_ASSET_BYTES) throw new Error(`${name} 超过 Cloudflare 单文件 25 MiB 上限`);
    await writeFile(join(outDir, name), slice);
    parts.push(name);
  }
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  await writeFile(join(outDir, "hda.json"), JSON.stringify({
    size: bytes.length,
    sha256,
    image: "reactos-v3",
    chunkSize: DEBIAN_CHUNK_BYTES,
    parts
  }, null, 2) + "\n");
}

async function emitReactosAssets() {
  const v86Dist = "node_modules/v86/build";
  try {
    await stat(join(v86Dist, "libv86.js"));
    await stat(join(v86Dist, "v86.wasm"));
  } catch {
    throw new Error("缺少 v86，请先运行 npm ci");
  }
  await mkdir("dist/linux/vendor/v86", { recursive: true });
  await mkdir("dist/linux/reactos", { recursive: true });
  await cp(join(v86Dist, "libv86.js"), "dist/linux/vendor/v86/libv86.js");
  await cp(join(v86Dist, "v86.wasm"), "dist/linux/vendor/v86/v86.wasm");
  await downloadFile(REACTOS.bios.seabios, "dist/linux/vendor/v86/seabios.bin");
  await downloadFile(REACTOS.bios.vgabios, "dist/linux/vendor/v86/vgabios.bin");
  const stateFile = ".cache/linux/reactos_state-v3.bin.zst";
  try {
    const info = await stat(stateFile);
    if (info.size !== REACTOS.stateSize) throw new Error("state size");
  } catch {
    await downloadFile(REACTOS.stateUrl, stateFile);
  }
  const stateInfo = await stat(stateFile);
  if (stateInfo.size !== REACTOS.stateSize) throw new Error(`ReactOS 启动状态大小不对：${stateInfo.size}`);
  await cp(stateFile, "dist/linux/reactos/reactos_state-v3.bin.zst");
  const cacheFile = ".cache/linux/reactos-v3.img";
  await ensureReactosDisk(cacheFile);
  await splitReactos(cacheFile, "dist/linux/reactos");
}

async function assertAssetLimits(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await assertAssetLimits(path);
    else {
      const info = await stat(path);
      if (info.size > MAX_STATIC_ASSET_BYTES) {
        throw new Error(`${path} 为 ${(info.size / 1048576).toFixed(2)} MiB，超过 Cloudflare Workers 静态资源 25 MiB 上限`);
      }
    }
  }
}

export async function emitLinuxAssets() {
  const unkernelDist = "node_modules/unkernel/dist";
  const wlandDist = "node_modules/wland/dist";
  try {
    await stat(join(unkernelDist, "web.mjs"));
    await stat(join(wlandDist, "client.mjs"));
  } catch {
    throw new Error("缺少 unkernel 或 wland，请先运行 npm ci");
  }

  await mkdir("dist/linux/vendor/unkernel", { recursive: true });
  await mkdir("dist/linux/vendor/wland", { recursive: true });
  await mkdir("dist/linux/distros", { recursive: true });
  await copyFiltered(unkernelDist, "dist/linux/vendor/unkernel", SKIP_UNKERNEL);
  await copyFiltered(wlandDist, "dist/linux/vendor/wland", SKIP_WLAND);

  const cacheFile = ".cache/linux/debian.erofs";
  await ensureDebianImage(cacheFile);
  await splitDebian(cacheFile, "dist/linux/distros");
  await emitReactosAssets();
  const hashOf = async (file) => createHash("sha1").update(await readFile(file)).digest("hex").slice(0, 8);
  let html = await readFile("linux/index.html", "utf8");
  html = html.replace(/\/linux\/style\.css(?:\?v=[^"]*)?/, `/linux/style.css?v=${await hashOf("linux/style.css")}`);
  html = html.replace(/\/linux\/ime\.js(?:\?v=[^"]*)?/, `/linux/ime.js?v=${await hashOf("linux/ime.js")}`);
  html = html.replace(/\/linux\/boot-error\.js(?:\?v=[^"]*)?/, `/linux/boot-error.js?v=${await hashOf("linux/boot-error.js")}`);
  html = html.replace(/\/linux\/terminal-boot\.js(?:\?v=[^"]*)?/, `/linux/terminal-boot.js?v=${await hashOf("linux/terminal-boot.js")}`);
  html = html.replace(/\/linux\/term-screen\.js(?:\?v=[^"]*)?/, `/linux/term-screen.js?v=${await hashOf("linux/term-screen.js")}`);
  html = html.replace(/\/linux\/desktop\.js(?:\?v=[^"]*)?/, `/linux/desktop.js?v=${await hashOf("linux/desktop.js")}`);
  html = html.replace(/\/linux\/gate\.js(?:\?v=[^"]*)?/, `/linux/gate.js?v=${await hashOf("linux/gate.js")}`);
  html = html.replace(/\/linux\/persist\.js(?:\?v=[^"]*)?/, `/linux/persist.js?v=${await hashOf("linux/persist.js")}`);
  html = html.replace(/\/linux\/guest-account\.js(?:\?v=[^"]*)?/, `/linux/guest-account.js?v=${await hashOf("linux/guest-account.js")}`);
  html = html.replace(/\/linux\/app\.js(?:\?v=[^"]*)?/, `/linux/app.js?v=${await hashOf("linux/app.js")}`);
  html = html.replace(/\/linux\/reactos\.js(?:\?v=[^"]*)?/, `/linux/reactos.js?v=${await hashOf("linux/reactos.js")}`);
  await writeFile("dist/linux.html", html);
  await cp("linux/app.js", "dist/linux/app.js");
  await cp("linux/ime.js", "dist/linux/ime.js");
  await cp("linux/boot-error.js", "dist/linux/boot-error.js");
  await cp("linux/terminal-boot.js", "dist/linux/terminal-boot.js");
  await cp("linux/term-screen.js", "dist/linux/term-screen.js");
  await cp("linux/desktop.js", "dist/linux/desktop.js");
  await cp("linux/gate.js", "dist/linux/gate.js");
  await cp("linux/persist.js", "dist/linux/persist.js");
  await cp("linux/guest-account.js", "dist/linux/guest-account.js");
  await cp("linux/reactos.js", "dist/linux/reactos.js");
  await cp("linux/style.css", "dist/linux/style.css");
  await mkdir("dist/linux/assets", { recursive: true });
  await cp("linux/assets/wallpaper.jpg", "dist/linux/assets/wallpaper.jpg");
  await assertAssetLimits("dist/linux");
}
