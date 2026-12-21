/** 云电脑启动失败时的错误展开、中文提示和内核回退档位。 */

export function formatError(err, seen = new WeakSet()) {
  if (err == null) return "未知错误";
  if (typeof err === "string") return err || "未知错误";
  if (typeof err === "number" || typeof err === "boolean" || typeof err === "bigint") return String(err);
  if (typeof err !== "object") return String(err);
  if (seen.has(err)) return "[Circular]";
  seen.add(err);

  if (typeof PromiseRejectionEvent !== "undefined" && err instanceof PromiseRejectionEvent) {
    return formatError(err.reason, seen);
  }
  if ("reason" in err && err.reason !== undefined && err.reason !== err) {
    const inner = formatError(err.reason, seen);
    if (inner && inner !== "未知错误") return inner;
  }

  if (typeof ErrorEvent !== "undefined" && err instanceof ErrorEvent) {
    const nested = err.error != null ? formatError(err.error, seen) : "";
    const message = usableText(err.message);
    if (nested && message && nested !== message) return `${message}：${nested}`;
    return nested || message || "ErrorEvent";
  }
  if (err.error != null && err.error !== err) {
    const nested = formatError(err.error, seen);
    const message = usableText(err.message);
    if (nested && nested !== "未知错误") {
      return message && nested !== message ? `${message}：${nested}` : nested;
    }
  }

  const message = usableText(err.message);
  if (message) {
    const name = usableText(err.name);
    let text = name && name !== "Error" ? `${name}: ${message}` : message;
    if (err.cause != null && err.cause !== err) text += `\n原因：${formatError(err.cause, seen)}`;
    return text;
  }

  try {
    const json = JSON.stringify(err, replacer(new WeakSet()));
    if (json && json !== "{}" && json !== "null") return json;
  } catch {}

  try {
    const names = Object.getOwnPropertyNames(err);
    if (names.length) {
      const plain = {};
      for (const key of names) {
        try { plain[key] = err[key]; } catch { plain[key] = "[unreadable]"; }
      }
      const json = JSON.stringify(plain, replacer(new WeakSet()));
      if (json && json !== "{}") return json;
    }
  } catch {}

  return "无法序列化的错误对象";
}

function usableText(value) {
  if (typeof value !== "string") return "";
  const text = value.trim();
  if (!text || text === "[object Object]" || text === "[object ErrorEvent]" || text === "[object PromiseRejectionEvent]") {
    return "";
  }
  return text;
}

function replacer(seen) {
  return (_key, value) => {
    if (typeof value === "object" && value !== null) {
      if (seen.has(value)) return "[Circular]";
      seen.add(value);
    }
    if (typeof value === "bigint") return String(value);
    return value;
  };
}

export function hintForError(raw, stage = "") {
  const text = String(raw || "");
  if (/NoModificationAllowedError|Access Handle|OPFS|lock/i.test(text)) {
    return "本机文件存储正被其他标签页占用。请关掉其它云电脑页面后重新启动。";
  }
  if (/out of memory|ENOMEM|allocation failed|memory/i.test(text)) {
    return "浏览器可用内存不足。请关闭其它标签页后再重新启动。";
  }
  if (/Failed to fetch|NetworkError|Load failed|net::|ERR_/i.test(text)) {
    return "运行组件或 Debian 镜像加载失败。请检查网络后重新启动。";
  }
  if (/JSPI|Suspending|promising|WebAssembly/i.test(text)) {
    return "当前浏览器版本不支持 JSPI。请改用较新的 Chrome、Edge、Firefox 或 Safari。";
  }
  if (/WebGL|GPU|getContext/i.test(text)) {
    return "显卡或 WebGL 启动失败。页面已尝试关闭 GPU 的兼容模式。";
  }
  if (/Worker|worker/i.test(text)) {
    return "独立线程启动失败。页面已尝试回退到主线程模式。";
  }
  if (/PtyError|kwtty|vsock port 1022|kwbox tty serve/i.test(text)) {
    return "Debian 终端服务启动超时。首次打开需要按需下载系统镜像，请稍候后重新启动。";
  }
  if (stage) return `启动在「${stage}」阶段失败。`;
  return "云电脑启动失败。";
}

export function uaSummary(ua = "") {
  const text = String(ua || "");
  const edge = /Edg\/([\d.]+)/.exec(text);
  if (edge) return `Edge ${edge[1]}`;
  const chrome = /Chrome\/([\d.]+)/.exec(text);
  if (chrome) return `Chrome ${chrome[1]}`;
  const firefox = /Firefox\/([\d.]+)/.exec(text);
  if (firefox) return `Firefox ${firefox[1]}`;
  const safari = /Version\/([\d.]+).*Safari/.exec(text);
  if (safari) return `Safari ${safari[1]}`;
  return text.slice(0, 96) || "未知浏览器";
}

export function diagnoseEnv({ isolated, jspi, ua } = {}) {
  return `crossOriginIsolated=${isolated === true ? "true" : "false"}；JSPI=${jspi ? "可用" : "不可用"}；浏览器=${uaSummary(ua)}`;
}

export function kernelAttempts({ isolated = false, opfs = false } = {}) {
  const attempts = [];
  const preferred = opfs ? "opfs" : "idb";
  attempts.push({
    id: "preferred",
    stage: `创建内核（${preferred.toUpperCase()}）`,
    worker: isolated,
    backend: preferred,
    gl: true,
    gpu: true
  });
  if (preferred === "opfs") {
    attempts.push({
      id: "idb",
      stage: "创建内核（IDB）",
      worker: isolated,
      backend: "idb",
      gl: true,
      gpu: true
    });
  }
  attempts.push({
    id: "no-gpu",
    stage: "创建内核（关闭 GPU）",
    worker: isolated,
    backend: "idb",
    gl: false,
    gpu: false
  });
  if (isolated) {
    attempts.push({
      id: "main-thread",
      stage: "创建内核（主线程）",
      worker: false,
      backend: "idb",
      gl: false,
      gpu: false
    });
  }
  return attempts;
}

export function buildErrorReport({ stage, hint, raw, diagnosis, guestLog }) {
  const lines = [
    "云电脑启动失败",
    `阶段：${stage || "未知"}`,
    `说明：${hint || ""}`,
    `原始错误：${raw || ""}`,
    `环境：${diagnosis || ""}`
  ];
  if (guestLog) {
    lines.push("Guest 日志：");
    lines.push(String(guestLog));
  }
  return lines.join("\n");
}
