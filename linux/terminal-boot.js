/** 终端启动重试、kwtty 超时识别，以及 guest 串口日志缓冲。 */

export const GUEST_LOG_LIMIT = 15;
export const TERMINAL_ATTEMPTS = 4;
export const TERMINAL_SPAWN_TIMEOUT_MS = 35000;
export const TERMINAL_RETRY_GAP_MS = 400;
export const TERMINAL_TOTAL_WAIT_MS = TERMINAL_ATTEMPTS * TERMINAL_SPAWN_TIMEOUT_MS
  + (TERMINAL_ATTEMPTS - 1) * TERMINAL_RETRY_GAP_MS;

export function isTerminalTimeoutError(error) {
  const text = [
    error?.name,
    error?.code,
    error?.message,
    typeof error === "string" ? error : ""
  ].filter(Boolean).join(" ");
  if (/EREMOTE|ENOENT|EACCES|Permission denied|No such file/i.test(text)) return false;
  return /PtyError|ETIMEDOUT|vsock port 1022|kwtty: no terminal server|kwbox tty serve/i.test(text);
}

export function terminalRetryMessage(attempt, total = TERMINAL_ATTEMPTS) {
  const prefix = "Debian 正在加载系统服务，首次下载镜像可能需要 1–2 分钟，请稍候…";
  if (!attempt || attempt <= 1) return prefix;
  return `${prefix}（第 ${attempt}/${total} 次等待）`;
}

export function pushGuestLog(lines, chunk, limit = GUEST_LOG_LIMIT) {
  const next = Array.isArray(lines) ? lines.slice() : [];
  const text = String(chunk || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    next.push(line);
  }
  const keep = Number.isInteger(limit) && limit > 0 ? limit : GUEST_LOG_LIMIT;
  return next.slice(-keep);
}

export function formatGuestLog(lines) {
  return (Array.isArray(lines) ? lines : []).join("\n");
}

export async function spawnTerminalWithRetry({
  spawn,
  attempts = TERMINAL_ATTEMPTS,
  timeoutMs = TERMINAL_SPAWN_TIMEOUT_MS,
  gapMs = TERMINAL_RETRY_GAP_MS,
  onAttempt,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
} = {}) {
  if (typeof spawn !== "function") throw new Error("spawnTerminalWithRetry 需要 spawn 函数");
  let lastError = null;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    onAttempt?.(attempt, attempts, timeoutMs);
    try {
      return await spawn({ timeout: timeoutMs, timeoutMs, attempt, attempts });
    } catch (error) {
      lastError = error;
      if (!isTerminalTimeoutError(error) || attempt === attempts) throw error;
      if (gapMs > 0) await sleep(gapMs);
    }
  }
  throw lastError || new Error("终端启动失败");
}
