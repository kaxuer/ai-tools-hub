import { sameOrigin, rateLimitOutcome } from "../_lib/guard.js";
import { forwardChat, jsonError, parseChatPayload, readChatBody } from "../_lib/agents-proxy.js";

export async function onRequestGet() {
  return Response.json(
    {
      ok: true,
      usesSiteQuota: false,
      storesKeys: false,
      note: "对话只使用访客自己填写的模型 API 密钥。密钥不写入服务器，也不使用本站助手额度。"
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return jsonError("请求来源不被接受", 403, "BAD_ORIGIN");

  const limited = await rateLimitOutcome(request, env?.CHAT_RATE_LIMITER, "agents-chat");
  if (limited === "limited") return jsonError("请求太频繁，请稍后再试", 429, "RATE_LIMITED");

  const raw = await readChatBody(request);
  if (!raw) return jsonError("请求格式不正确", 400, "BAD_REQUEST");
  const parsed = parseChatPayload(raw);
  if (parsed.error) return parsed.error;

  try {
    return await forwardChat(parsed);
  } catch (error) {
    console.error("agents chat forward failed", String(error?.message ?? error));
    return jsonError("转发模型请求失败，请稍后重试", 502, "FORWARD_FAILED");
  }
}
