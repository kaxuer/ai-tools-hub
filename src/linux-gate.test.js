import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { fetchSignedIn } from "../linux/gate.js";

test("linux page asks for a VDI choice and login before booting Debian", async () => {
  const html = await readFile(new URL("../linux/index.html", import.meta.url), "utf8");
  const app = await readFile(new URL("../linux/app.js", import.meta.url), "utf8");
  const css = await readFile(new URL("../linux/style.css", import.meta.url), "utf8");
  assert.match(html, /LINUX 云电脑/);
  assert.match(html, /WINDOWS 11 云电脑/);
  assert.match(html, /id="lx-chooser"/);
  assert.match(html, /id="lx-auth"/);
  assert.match(html, /role="dialog"/);
  assert.match(html, /必须注册或登录才能继续/);
  assert.match(html, /id="lx-auth-close"/);
  assert.match(css, /\.lx-auth-modal/);
  assert.match(app, /closeAuthDialog/);
  assert.match(app, /name !== "chooser" && name !== "auth"/);
  assert.match(html, /id="lx-windows"/);
  assert.match(html, /这里将提供 ReactOS 云电脑/);
  assert.doesNotMatch(html, /Windows 11 云电脑还没有开放/);
  assert.doesNotMatch(html, /Windows 11 系统/);
  assert.match(css, /wallpaper\.jpg/);
  assert.match(html, /Andrew Ridley/);
  assert.match(app, /runVdiGate/);
  assert.match(app, /mode: "persistent"/);
  assert.match(app, /resolveDiskBackend/);
  assert.match(app, /vm\?\.sync/);
});

test("account probe treats only an OK session as signed in", async () => {
  assert.equal(await fetchSignedIn(async () => ({ ok: true })), true);
  assert.equal(await fetchSignedIn(async () => ({ ok: false })), false);
  assert.equal(await fetchSignedIn(async () => { throw new Error("offline"); }), false);
});
