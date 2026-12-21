import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import {
  DESKTOP_CATEGORIES,
  DESKTOP_APPS,
  appsForCategory,
  findApp,
  installCommand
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
  assert.match(installCommand(findApp("foot")), /apt-get install -y foot/);
  assert.ok(DESKTOP_APPS.length >= 8);
});

test("linux page exposes the desktop shell, launcher and keyboard controls", async () => {
  const html = await readFile(new URL("../linux/index.html", import.meta.url), "utf8");
  assert.match(html, /id="lx-launcher"/);
  assert.match(html, /id="lx-apps-btn"/);
  assert.match(html, /Applications/);
  assert.match(html, /Places/);
  assert.match(html, /id="lx-keyboard"/);
  assert.match(html, /id="lx-wayland"/);
  assert.match(html, /\/linux\/term-screen\.js/);
  assert.match(html, /\/linux\/desktop\.js/);
});
