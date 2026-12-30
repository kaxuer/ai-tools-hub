import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { fetchAccountUser, fetchSignedIn, isMacosTestAccount } from "../linux/gate.js";

test("linux page asks for a VDI choice and login before booting Debian", async () => {
  const html = await readFile(new URL("../linux/index.html", import.meta.url), "utf8");
  const app = await readFile(new URL("../linux/app.js", import.meta.url), "utf8");
  const css = await readFile(new URL("../linux/style.css", import.meta.url), "utf8");
  assert.match(html, /LINUX 云电脑/);
  assert.match(html, /WIN系统 云电脑/);
  assert.match(html, /macOS 云电脑/);
  assert.match(html, /云端 macOS 测试桌面/);
  assert.match(html, /仅限指定测试账号/);
  assert.match(html, /当前仅限指定测试账号使用/);
  assert.match(app, /\/linux\/macos/);
  assert.doesNotMatch(html, /cursor\.com\/agents/);
  assert.doesNotMatch(app, /cursor\.com\/agents/);
  assert.doesNotMatch(html, /WINDOWS 11/);
  assert.match(html, /id="lx-chooser"/);
  assert.match(html, /id="lx-system-account"/);
  assert.match(html, /创建系统账号/);
  assert.match(html, /id="lx-auth"/);
  assert.match(html, /id="lx-windows"/);
  assert.match(html, /winRos 云电脑/);
  assert.doesNotMatch(html, /ReactOS 云电脑/);
  assert.match(html, /id="lx-reactos-screen"/);
  assert.match(html, /id="lx-context-menu"/);
  assert.match(html, /New Terminal/);
  assert.match(html, /Change Wallpaper/);
  assert.match(html, /\/linux\/reactos\.js/);
  assert.match(app, /startReactos/);
  const reactos = await readFile(new URL("../linux/reactos.js", import.meta.url), "utf8");
  assert.match(reactos, /net_device: \{ type: "virtio" \}/);
  assert.match(reactos, /fixed_chunk_size: DISK_CHUNK_SIZE/);
  assert.match(reactos, /syncGuestCursor/);
  assert.match(html, /双击打开/);
  assert.match(app, /WIN系统 云电脑/);
  assert.match(app, /winRos 已就绪/);
  assert.match(css, /\.lx-dock \{[\s\S]*bottom: 0/);
  assert.match(css, /\.lx-context-menu/);
  assert.doesNotMatch(html, /Windows 11 云电脑还没有开放/);
  assert.doesNotMatch(html, /Windows 11 系统/);
  assert.match(css, /wallpaper\.jpg/);
  assert.match(html, /Andrew Ridley/);
  assert.match(app, /runVdiGate/);
  assert.match(app, /openLinuxSystemAccount/);
  assert.match(app, /mode: "persistent"/);
  assert.match(app, /name: linuxDiskName/);
  assert.match(html, /id="lx-term-title"/);
  assert.match(app, /resolveDiskBackend/);
  assert.match(app, /vm\?\.sync/);
});

test("account probe treats only an OK session as signed in", async () => {
  assert.equal(await fetchSignedIn(async () => ({ ok: true })), true);
  assert.equal(await fetchSignedIn(async () => ({ ok: false })), false);
  assert.equal(await fetchSignedIn(async () => { throw new Error("offline"); }), false);
});

test("macos chooser uses the signed-in account email and ignores case", async () => {
  assert.equal(isMacosTestAccount("xukai_998@163.com"), true);
  assert.equal(isMacosTestAccount("  XUKAI_998@163.COM "), true);
  assert.equal(isMacosTestAccount("other@example.com"), false);
  assert.equal(await fetchAccountUser(async () => ({
    ok: true,
    json: async () => ({ user: { email: "xukai_998@163.com" } })
  })).then((user) => user.email), "xukai_998@163.com");
  assert.equal(await fetchAccountUser(async () => ({ ok: false })), null);
});
