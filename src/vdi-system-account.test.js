import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import {
  hashSystemPassword,
  publicSystemAccount,
  validateSystemAccountInput
} from "./vdi-system-account.js";
import { fetchVdiSystemAccount, saveVdiSystemAccount } from "../linux/gate.js";

test("system account form is on the linux chooser and passwords stay hashed", async () => {
  const html = await readFile(new URL("../linux/index.html", import.meta.url), "utf8");
  const app = await readFile(new URL("../linux/app.js", import.meta.url), "utf8");
  const gate = await readFile(new URL("../linux/gate.js", import.meta.url), "utf8");
  const api = await readFile(new URL("../functions/api/vdi-system-account.js", import.meta.url), "utf8");
  const worker = await readFile(new URL("./worker.js", import.meta.url), "utf8");
  assert.match(html, /id="lx-system-account"/);
  assert.match(html, /创建系统账号/);
  assert.match(html, /name="username"/);
  assert.match(html, /name="password"/);
  assert.match(html, /name="confirmPassword"/);
  assert.match(html, /name="displayName"/);
  assert.match(app, /openLinuxSystemAccount/);
  assert.match(gate, /\/api\/vdi\/system-account/);
  assert.match(worker, /\/api\/vdi\/system-account/);
  assert.match(api, /password_hash/);
  assert.match(api, /SELECT os, username, display_name/);
  assert.doesNotMatch(api, /SELECT[^;]*password_hash/);
});

test("system account validation requires username, password and confirmation", () => {
  assert.equal(validateSystemAccountInput({
    username: "Debian",
    password: "password1",
    confirmPassword: "password1",
    displayName: "我的 Debian"
  }).username, "debian");
  assert.match(validateSystemAccountInput({
    username: "1bad",
    password: "password1",
    confirmPassword: "password1"
  }).error, /系统用户名/);
  assert.match(validateSystemAccountInput({
    username: "debian",
    password: "short",
    confirmPassword: "short"
  }).error, /系统密码/);
  assert.match(validateSystemAccountInput({
    username: "debian",
    password: "password1",
    confirmPassword: "password2"
  }).error, /不一致/);
});

test("public system account never includes a password", () => {
  assert.deepEqual(publicSystemAccount({
    os: "linux",
    username: "debian",
    display_name: "我的 Debian",
    password_hash: "secret-hash"
  }), {
    os: "linux",
    username: "debian",
    displayName: "我的 Debian"
  });
});

test("system password hash is not reversible plaintext", async () => {
  const hash = await hashSystemPassword("password1");
  assert.match(hash, /^pbkdf2\$100000\$/);
  assert.doesNotMatch(hash, /password1/);
});

test("system account helpers read saved info without requiring a password field", async () => {
  const loaded = await fetchVdiSystemAccount(async () => ({
    ok: true,
    status: 200,
    json: async () => ({ created: true, account: { username: "debian", displayName: "我的 Debian" } })
  }));
  assert.equal(loaded.data.account.username, "debian");
  const saved = await saveVdiSystemAccount(
    { username: "debian", password: "password1", confirmPassword: "password1" },
    async (_url, init) => {
      const body = JSON.parse(init.body);
      assert.equal(body.password, "password1");
      return {
        ok: true,
        status: 200,
        json: async () => ({ created: true, account: { username: "debian", displayName: "" } })
      };
    }
  );
  assert.equal(saved.data.account.username, "debian");
  assert.equal("password" in saved.data.account, false);
});
