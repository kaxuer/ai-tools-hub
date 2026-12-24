// 开源智能体对话转发：只用访客自己提交的 API 密钥，不读网站密钥，也不写入存储。
const MAX_BODY_BYTES = 48 * 1024;
const MAX_MESSAGES = 24;
const MAX_CONTENT = 8000;
const MAX_KEY = 512;
const MODEL_RE = /^[A-Za-z0-9._:/=+-]{1,80}$/;

export const PROVIDERS = {
  deepseek: {
    name: "DeepSeek",
    endpoint: "https://api.deepseek.com/chat/completions"
  },
  openai: {
    name: "OpenAI",
    endpoint: "https://api.openai.com/v1/chat/completions"
  },
  moonshot: {
    name: "Kimi",
    endpoint: "https://api.moonshot.cn/v1/chat/completions"
  },
  qwen: {
    name: "千问 / 阿里云百炼",
    endpoint: "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions"
  },
  openrouter: {
    name: "OpenRouter",
    endpoint: "https://openrouter.ai/api/v1/chat/completions"
  },
  grok: {
    name: "Grok",
    endpoint: "https://api.grok.com/v1/chat/completions"
  },
  custom: {
    name: "OpenAI 兼容接口",
    endpoint: null
  }
};

const BLOCKED_HOSTS = new Set([
  "localhost",
  "metadata.google.internal",
  "metadata.google.com"
]);

export function jsonError(message, status, code) {
  return Response.json(
    { error: message, code },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}

function isPrivateHostname(hostname) {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (BLOCKED_HOSTS.has(host) || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    return true;
  }
  if (host === "127.0.0.1" || host === "::1" || host === "[::1]") return true;
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) {
    const parts = host.split(".").map(Number);
    if (parts.some(n => n > 255)) return true;
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0 || a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    return true; // 自定义接口不允许直接填 IP，避免绕过主机名检查
  }
  if (host.includes(":")) return true;
  return false;
}

export function resolveCustomEndpoint(baseUrl) {
  let url;
  try {
    url = new URL(String(baseUrl || "").trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (url.port && url.port !== "443") return null;
  if (isPrivateHostname(url.hostname)) return null;
  let path = url.pathname.replace(/\/+$/, "");
  if (!path || path === "/") path = "/v1/chat/completions";
  else if (path.endsWith("/v1")) path += "/chat/completions";
  else if (!path.endsWith("/chat/completions")) path += "/chat/completions";
  return `https://${url.hostname}${path}`;
}

function cleanMessages(messages) {
  if (!Array.isArray(messages) || !messages.length || messages.length > MAX_MESSAGES) return null;
  const out = [];
  for (const item of messages) {
    if (!item || typeof item !== "object") return null;
    const role = item.role;
    if (role !== "system" && role !== "user" && role !== "assistant") return null;
    const content = typeof item.content === "string" ? item.content.trim() : "";
    if (!content || content.length > MAX_CONTENT) return null;
    out.push({ role, content });
  }
  if (!out.some(item => item.role === "user")) return null;
  return out;
}

export function parseChatPayload(raw) {
  if (!raw || typeof raw !== "object") return { error: jsonError("请求格式不正确", 400, "BAD_REQUEST") };
  const providerId = String(raw.provider || "");
  const provider = PROVIDERS[providerId];
  if (!provider) return { error: jsonError("不支持这个模型服务商", 400, "BAD_PROVIDER") };
  const model = String(raw.model || "").trim();
  if (!MODEL_RE.test(model)) return { error: jsonError("请选择或填写有效的模型名称", 400, "BAD_MODEL") };
  const apiKey = typeof raw.apiKey === "string" ? raw.apiKey.trim() : "";
  if (!apiKey || apiKey.length > MAX_KEY) return { error: jsonError("请填写你自己的模型 API 密钥", 400, "MISSING_KEY") };
  const messages = cleanMessages(raw.messages);
  if (!messages) return { error: jsonError("对话内容为空或过长", 400, "BAD_MESSAGES") };

  let endpoint = provider.endpoint;
  if (providerId === "custom") {
    endpoint = resolveCustomEndpoint(raw.baseUrl);
    if (!endpoint) return { error: jsonError("自定义接口必须是公网 HTTPS 地址", 400, "BAD_BASE_URL") };
  }

  return {
    providerId,
    model,
    apiKey,
    messages,
    endpoint,
    stream: raw.stream !== false
  };
}

export async function readChatBody(request) {
  const length = Number(request.headers.get("Content-Length") ?? 0);
  if (length > MAX_BODY_BYTES) return null;
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function extractDelta(payload) {
  const choice = payload?.choices?.[0];
  if (!choice) return "";
  if (typeof choice.delta?.content === "string") return choice.delta.content;
  if (typeof choice.message?.content === "string") return choice.message.content;
  return "";
}

export async function forwardChat(parsed, fetchImpl = fetch) {
  const upstream = await fetchImpl(parsed.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${parsed.apiKey}`
    },
    body: JSON.stringify({
      model: parsed.model,
      messages: parsed.messages,
      stream: parsed.stream
    })
  });

  if (!upstream.ok) {
    let detail = "";
    try {
      const data = await upstream.json();
      detail = data?.error?.message || data?.message || "";
    } catch {
      detail = "";
    }
    const status = upstream.status === 401 || upstream.status === 403 ? 401 : 502;
    return jsonError(detail ? `模型服务返回错误：${detail}` : "模型服务暂时不可用，请检查密钥、模型和接口地址", status, "UPSTREAM_ERROR");
  }

  if (!parsed.stream) {
    const data = await upstream.json();
    return Response.json(
      { content: extractDelta(data), model: parsed.model, provider: parsed.providerId },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const reader = upstream.body?.getReader();
  if (!reader) return jsonError("模型服务没有返回内容", 502, "EMPTY_UPSTREAM");

  const stream = new ReadableStream({
    async start(controller) {
      let buffer = "";
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() || "";
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            const data = trimmed.slice(5).trim();
            if (!data || data === "[DONE]") continue;
            try {
              const text = extractDelta(JSON.parse(data));
              if (text) controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content: text })}\n\n`));
            } catch {
              // 忽略无法解析的上游碎片
            }
          }
        }
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
    cancel() {
      reader.cancel().catch(() => {});
    }
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}
