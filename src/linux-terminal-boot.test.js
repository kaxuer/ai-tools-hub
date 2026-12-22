import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import {
  GUEST_LOG_LIMIT,
  TERMINAL_ATTEMPTS,
  TERMINAL_SPAWN_TIMEOUT_MS,
  TERMINAL_TOTAL_WAIT_MS,
  formatGuestLog,
  isTerminalTimeoutError,
  pushGuestLog,
  spawnTerminalWithRetry,
  terminalRetryMessage
} from "../linux/terminal-boot.js";

test("terminal timeout window stays within 120-150 seconds", () => {
  assert.equal(TERMINAL_ATTEMPTS, 4);
  assert.equal(TERMINAL_SPAWN_TIMEOUT_MS, 35000);
  assert.ok(TERMINAL_TOTAL_WAIT_MS >= 120000);
  assert.ok(TERMINAL_TOTAL_WAIT_MS <= 150000);
});

test("isTerminalTimeoutError retries kwtty vsock timeouts and ignores exec failures", () => {
  assert.equal(isTerminalTimeoutError({
    name: "PtyError",
    code: "ETIMEDOUT",
    message: 'kwtty: no terminal server on vsock port 1022 within 30000 ms (is "kwbox tty serve" running in the guest?)'
  }), true);
  assert.equal(isTerminalTimeoutError(new Error("kwtty: no terminal server on vsock port 1022 within 35000 ms")), true);
  assert.equal(isTerminalTimeoutError({
    name: "PtyError",
    code: "EREMOTE",
    message: "kwtty: exec tree: No such file or directory"
  }), false);
});

test("terminalRetryMessage tells the user about the first image download", () => {
  assert.match(terminalRetryMessage(1, 4), /首次下载镜像可能需要 1–2 分钟/);
  assert.equal(
    terminalRetryMessage(2, 4),
    "Debian 正在加载系统服务，首次下载镜像可能需要 1–2 分钟，请稍候…（第 2/4 次等待）"
  );
});

test("guest log keeps the latest lines for the failure panel", () => {
  let lines = [];
  lines = pushGuestLog(lines, "Welcome to Debian GNU/Linux 13 (trixie) on unkernel (aarch64)\n");
  for (let i = 0; i < 20; i++) lines = pushGuestLog(lines, `service-${i}`);
  assert.equal(lines.length, GUEST_LOG_LIMIT);
  assert.equal(lines[0], "service-5");
  assert.equal(lines.at(-1), "service-19");
  assert.match(formatGuestLog(lines), /service-19/);
});

test("spawnTerminalWithRetry waits again after a kwtty timeout", async () => {
  const calls = [];
  const waits = [];
  let n = 0;
  const pty = await spawnTerminalWithRetry({
    attempts: 4,
    timeoutMs: 35000,
    gapMs: 5,
    sleep: async (ms) => { waits.push(ms); },
    onAttempt(attempt, total, timeoutMs) {
      calls.push({ attempt, total, timeoutMs });
    },
    async spawn({ timeout }) {
      n += 1;
      if (n < 3) {
        const error = new Error(`kwtty: no terminal server on vsock port 1022 within ${timeout} ms`);
        error.name = "PtyError";
        error.code = "ETIMEDOUT";
        throw error;
      }
      return { id: "pty", timeout };
    }
  });
  assert.equal(pty.id, "pty");
  assert.equal(pty.timeout, 35000);
  assert.deepEqual(calls.map((item) => item.attempt), [1, 2, 3]);
  assert.deepEqual(waits, [5, 5]);
});

test("spawnTerminalWithRetry stops immediately on a non-timeout error", async () => {
  let n = 0;
  await assert.rejects(() => spawnTerminalWithRetry({
    attempts: 4,
    gapMs: 1,
    async spawn() {
      n += 1;
      const error = new Error("kwtty: exec bash: No such file or directory");
      error.name = "PtyError";
      error.code = "EREMOTE";
      throw error;
    }
  }), /No such file/);
  assert.equal(n, 1);
});

test("linux app starts the terminal before attaching Wayland", async () => {
  const app = await readFile(new URL("../linux/app.js", import.meta.url), "utf8");
  const start = app.indexOf("await startTerminal()");
  const wayland = app.indexOf("attachWayland(sdk.wlandClient)");
  assert.ok(start > 0 && wayland > start);
  assert.match(app, /timeout/);
  assert.match(app, /\/linux\/wisp/);
  assert.doesNotMatch(app, /\/linux\/wisp-offline/);
  assert.doesNotMatch(app, /linux-apt-offline\.invalid/);
  assert.match(app, /decorations: "server"/);
  assert.match(app, /startGuestWayland/);
});
