import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import {
  buildErrorReport,
  diagnoseEnv,
  formatError,
  hintForError,
  kernelAttempts,
  uaSummary
} from "../linux/boot-error.js";

test("formatError expands Error, nested objects and rejection reasons", () => {
  assert.equal(formatError(new Error("disk locked")), "disk locked");
  assert.equal(formatError({ message: "outer", error: new Error("inner") }), "outer：inner");
  assert.equal(formatError({ reason: new Error("worker died") }), "worker died");
  assert.equal(formatError({ code: 12, detail: "wasm" }), '{"code":12,"detail":"wasm"}');
  assert.doesNotMatch(formatError({ foo: 1 }), /\[object Object\]/);
  assert.doesNotMatch(formatError({ message: "[object ErrorEvent]", error: { message: "gl failed" } }), /\[object ErrorEvent\]/);
});

test("hintForError names OPFS lock, memory, network and JSPI causes", () => {
  assert.match(hintForError("NoModificationAllowedError: OPFS lock"), /占用/);
  assert.match(hintForError("out of memory"), /内存/);
  assert.match(hintForError("Failed to fetch"), /网络/);
  assert.match(hintForError("WebAssembly.Suspending missing"), /JSPI/);
  assert.match(hintForError('PtyError: kwtty: no terminal server on vsock port 1022 within 30000 ms'), /终端/);
});

test("kernelAttempts keep the chosen disk backend across GPU fallbacks", () => {
  const isolatedOpfs = kernelAttempts({ isolated: true, opfs: true, backend: "opfs" });
  assert.deepEqual(isolatedOpfs.map((item) => item.id), ["preferred", "no-gpu"]);
  assert.equal(isolatedOpfs[0].backend, "opfs");
  assert.equal(isolatedOpfs[0].gl, true);
  assert.equal(isolatedOpfs[1].gl, false);
  assert.equal(isolatedOpfs[1].backend, "opfs");

  const isolatedIdb = kernelAttempts({ isolated: true, opfs: false, backend: "idb" });
  assert.deepEqual(isolatedIdb.map((item) => item.id), ["preferred", "no-gpu", "main-thread"]);
  assert.equal(isolatedIdb[0].backend, "idb");
  assert.equal(isolatedIdb[2].worker, false);
});

test("diagnosis line includes isolation, JSPI and browser summary", () => {
  assert.equal(uaSummary("Mozilla/5.0 Chrome/157.0.8103.50 Safari/537.36"), "Chrome 157.0.8103.50");
  assert.match(diagnoseEnv({ isolated: true, jspi: true, ua: "Chrome/157.0.0.0" }), /crossOriginIsolated=true/);
  assert.match(buildErrorReport({
    stage: "创建内核（OPFS）",
    hint: "占用",
    raw: "NoModificationAllowedError",
    diagnosis: "JSPI=可用",
    guestLog: "Welcome to Debian GNU/Linux 13 (trixie)"
  }), /创建内核（OPFS）/);
  assert.match(buildErrorReport({
    stage: "启动终端",
    hint: "超时",
    raw: "PtyError",
    diagnosis: "JSPI=可用",
    guestLog: "Welcome to Debian GNU/Linux 13 (trixie)"
  }), /Guest 日志：/);
});

test("linux boot failure panel exposes retry and copy actions", async () => {
  const html = await readFile(new URL("../linux/index.html", import.meta.url), "utf8");
  assert.match(html, /id="lx-boot-retry"/);
  assert.match(html, /id="lx-boot-copy"/);
  assert.match(html, /id="lx-boot-fail"/);
  assert.match(html, /\/linux\/boot-error\.js/);
  assert.match(html, /\/linux\/terminal-boot\.js/);
  assert.match(html, /id="lx-boot-log"/);
});
