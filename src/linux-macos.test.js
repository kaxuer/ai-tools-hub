import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import {
  isMacosAllowedEmail,
  MACOS_CLOUD_DESKTOP_URL,
  serveMacosRedirect
} from "./linux-macos.js";
import { serveLinux } from "./linux.js";

function macosRequest(headers = {}, method = "GET") {
  return new Request("https://toai.work/linux/macos", { method, headers });
}

test("macos email whitelist ignores case and surrounding spaces", () => {
  assert.equal(isMacosAllowedEmail("xukai_998@163.com"), true);
  assert.equal(isMacosAllowedEmail("  XUKAI_998@163.COM  "), true);
  assert.equal(isMacosAllowedEmail("other@example.com"), false);
  assert.equal(isMacosAllowedEmail(""), false);
});

test("macos redirect rejects logged-out visitors with 401", async () => {
  const html = await serveMacosRedirect(macosRequest({ Accept: "text/html" }), {}, {
    getSession: async () => null
  });
  assert.equal(html.status, 401);
  assert.match(await html.text(), /请先登录指定测试账号后再使用 macOS 云电脑/);
  assert.match(html.headers.get("Content-Type"), /text\/html/);
  assert.equal(html.headers.get("Cache-Control"), "no-store");

  const json = await serveMacosRedirect(macosRequest({ Accept: "application/json" }), {}, {
    getSession: async () => null
  });
  assert.equal(json.status, 401);
  assert.deepEqual(await json.json(), { error: "请先登录指定测试账号后再使用 macOS 云电脑" });
});

test("macos redirect rejects signed-in users outside the whitelist with 403", async () => {
  const html = await serveMacosRedirect(macosRequest({ Accept: "text/html" }), {}, {
    getSession: async () => ({ user: { id: "u2", email: "other@example.com" } })
  });
  assert.equal(html.status, 403);
  assert.match(await html.text(), /当前账号暂无权使用 macOS 云电脑，仅限指定测试账号使用/);

  const json = await serveMacosRedirect(macosRequest({ Accept: "application/json" }), {}, {
    getSession: async () => ({ user: { id: "u2", email: "other@example.com" } })
  });
  assert.equal(json.status, 403);
  assert.deepEqual(await json.json(), { error: "当前账号暂无权使用 macOS 云电脑，仅限指定测试账号使用" });
});

test("macos redirect sends the whitelist account to the cloud desktop", async () => {
  for (const email of ["xukai_998@163.com", "  XUKAI_998@163.COM  "]) {
    const response = await serveMacosRedirect(macosRequest({ Accept: "text/html" }), {}, {
      getSession: async () => ({ user: { id: "u1", email } })
    });
    assert.equal(response.status, 302);
    assert.equal(response.headers.get("Location"), MACOS_CLOUD_DESKTOP_URL);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    assert.equal(await response.text(), "");
  }
});

test("linux route sends /linux/macos through the macos login check", async () => {
  const loggedOut = await serveLinux(macosRequest({ Accept: "application/json" }), {});
  assert.equal(loggedOut.status, 401);
  assert.equal(loggedOut.headers.get("Location"), null);
});

test("frontend VDI files do not publish the macos desktop URL", async () => {
  const files = ["../linux/index.html", "../linux/app.js", "../linux/gate.js", "../linux/style.css"];
  for (const file of files) {
    const text = await readFile(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(text, /cursor\.com\/agents/);
    assert.doesNotMatch(text, /bc-d169412b-6b08-5260-b9f7-c460210181c8/);
  }
});
