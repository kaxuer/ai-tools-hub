import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { isLinuxUsername, provisionLinuxGuestAccount } from "../linux/guest-account.js";

test("guest account helpers keep passwords off the command line", async () => {
  const src = await readFile(new URL("../linux/guest-account.js", import.meta.url), "utf8");
  const app = await readFile(new URL("../linux/app.js", import.meta.url), "utf8");
  assert.equal(isLinuxUsername("debian"), true);
  assert.equal(isLinuxUsername("1bad"), false);
  assert.match(src, /chpasswd/);
  assert.match(src, /input: `\$\{username\}:\$\{password\}/);
  assert.doesNotMatch(src, /echo .*password/);
  assert.match(app, /provisionLinuxGuestAccount/);
  assert.match(app, /vdiDiskName/);
  assert.match(app, /pendingLinuxPassword = ""/);
});

test("provision creates the saved user and sets the password over stdin", async () => {
  const calls = [];
  const vm = {
    async exec(file, args, opts = {}) {
      calls.push({ file, args, user: opts.user, input: opts.input || "" });
      if (file === "id") return { exitCode: 1, stdout: "", stderr: "no such user" };
      return { exitCode: 0, stdout: "", stderr: "" };
    }
  };
  const result = await provisionLinuxGuestAccount(vm, {
    username: "debian",
    displayName: "我的 Debian",
    password: "password1"
  });
  assert.equal(result.created, true);
  assert.equal(calls.some((item) => item.file === "useradd" && item.args.includes("debian")), true);
  const passwd = calls.find((item) => item.file === "chpasswd");
  assert.equal(passwd.input, "debian:password1\n");
  assert.equal(JSON.stringify(passwd.args).includes("password1"), false);
});

test("returning without a password asks again only when the Debian user is missing", async () => {
  const vm = {
    async exec(file) {
      if (file === "id") return { exitCode: 1 };
      return { exitCode: 0 };
    }
  };
  await assert.rejects(
    () => provisionLinuxGuestAccount(vm, { username: "debian" }),
    (error) => error.code === "NEED_PASSWORD"
  );
});
