import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import {
  DESKTOP_CATEGORIES,
  DESKTOP_APPS,
  appsForCategory,
  findApp,
  installCommand,
  packagesReadyCommand
} from "../linux/desktop.js";

test("desktop launcher keeps the original category list", () => {
  assert.deepEqual(DESKTOP_CATEGORIES.map((item) => item.title), [
    "Favorites",
    "All Applications",
    "System",
    "AI",
    "Tools",
    "Runtimes",
    "Servers",
    "Linux",
    "Browsers",
    "Desktop",
    "Games",
    "Media"
  ]);
  assert.ok(appsForCategory("favorites").some((app) => app.id === "terminal"));
  assert.equal(findApp("foot").kind, "wayland");
  assert.match(installCommand(findApp("foot")), /apt-get install -y foot fontconfig fonts-dejavu-core/);
  assert.match(findApp("foot").command, /pixelsize=14/);
  assert.match(packagesReadyCommand(findApp("foot")), /dpkg -s fontconfig/);
  assert.ok(DESKTOP_APPS.length >= 20);
  for (const category of ["ai", "tools", "runtimes", "servers", "linux", "browsers", "desktop", "games", "media"]) {
    assert.ok(appsForCategory(category).length >= 1, category);
  }
});

test("coarse pointer tap keeps the hidden ime focused", async () => {
  const html = await readFile(new URL("../linux/index.html", import.meta.url), "utf8");
  const css = await readFile(new URL("../linux/style.css", import.meta.url), "utf8");
  const app = await readFile(new URL("../linux/app.js", import.meta.url), "utf8");
  assert.match(html, /id="lx-ime"/);
  assert.match(html, /id="lx-term"/);
  assert.match(css, /body\.lx-coarse \.lx-ime/);
  assert.match(app, /openKeyboard\(\)/);
  assert.match(app, /termEl\.tabIndex = isCoarsePointer\(\) \? -1 : 0/);
  assert.match(app, /> 12/);
  assert.match(app, /readv/);
  assert.match(app, /isPhoneLayout\(\)/);
  assert.match(app, /setNoteOpen\(!isPhoneLayout\(\)\)/);
});

test("linux page exposes the desktop shell, launcher and keyboard controls", async () => {
  const html = await readFile(new URL("../linux/index.html", import.meta.url), "utf8");
  assert.match(html, /id="lx-launcher"/);
  assert.match(html, /id="lx-apps-btn"/);
  assert.match(html, /unkernel/);
  assert.match(html, /Applications/);
  assert.match(html, /Places/);
  assert.match(html, /Sleep/);
  assert.match(html, /Restart/);
  assert.match(html, /Search\.\.\./);
  assert.match(html, /id="lx-keyboard"/);
  assert.match(html, /id="lx-wayland"/);
  assert.match(html, /\/linux\/term-screen\.js/);
  assert.match(html, /\/linux\/desktop\.js/);
});
