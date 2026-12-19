// functions/api/chat.js — stronger system prompt for coding / websites / PPT
import { sameOrigin, guardApi } from "../_lib/guard.js";
import { siteAiClosedResponse, siteAiEnabled, siteAiStatusResponse } from "../_lib/site-ai.js";
import {
  attachCookie,
  consumeQuota,
  quotaDeniedResponse,
  quotaPublicView,
  readQuotaState,
  refundQuota
} from "../_lib/chat-quota.js";

const AUTH_KEYS = ["DB", "BETTER_AUTH_URL", "BETTER_AUTH_SECRET", "RESEND_API_KEY", "EMAIL_FROM"];

async function currentUser(request, env) {
  if (AUTH_KEYS.some(key => !env?.[key])) return null;
  try {
    const { createAuth } = await import("../../src/auth.js");
    const result = await createAuth(env).api.getSession({ headers: request.headers });
    return result?.user ?? null;
  } catch (error) {
    console.error("chat session lookup failed", String(error?.message ?? error));
    return null;
  }
}

function jsonWithQuota(data, status, cookie) {
  return attachCookie(
    Response.json(data, { status, headers: { "Cache-Control": "no-store" } }),
    cookie
  );
}

export async function onRequestGet({ request, env }) {
  if (!siteAiEnabled(env)) return siteAiStatusResponse(env);
  const user = request ? await currentUser(request, env) : null;
  const quota = request ? await readQuotaState(request, env, user) : { ok: false };
  if (!quota.ok) {
    return Response.json(
      { enabled: true, quota: null, error: quota.error, code: quota.code },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
  return jsonWithQuota({ enabled: true, quota: quotaPublicView(quota) }, 200, quota.setCookie);
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return Response.json({ error: "请求来源不被允许" }, { status: 403 });
  if (!siteAiEnabled(env)) return siteAiClosedResponse();
  const limited = await guardApi(request, env, env.CHAT_RATE_LIMITER, "chat");
  if (limited) return limited;
  if (Number(request.headers.get("Content-Length") || 0) > 6_000_000) return Response.json({ error: "内容过大" }, { status: 413 });

  let body;
  try { body = await request.json(); } catch { return Response.json({ error: "无效请求" }, { status: 400 }); }

  const messages = (Array.isArray(body.messages) ? body.messages : []).filter(m => m && (m.role === "user" || m.role === "assistant"));
  if (!messages.length) return Response.json({ error: "缺少消息" }, { status: 400 });

  const user = await currentUser(request, env);
  const ticket = await consumeQuota(request, env, user);
  if (!ticket.ok) return attachCookie(quotaDeniedResponse(ticket), ticket.setCookie);

  const mock = String(env.CHAT_DEV_MOCK || "") === "1";
  if (!mock && !env.XAI_API_KEY) {
    await refundQuota(env, user, ticket);
    return jsonWithQuota({ error: "AI 服务尚未配置（缺少 XAI_API_KEY）", quota: quotaPublicView(await readQuotaState(request, env, user)) }, 503, ticket.setCookie);
  }

  const lastUser = [...messages].reverse().find(m => m.role === "user");
  const lastText = typeof lastUser?.content === "string"
    ? lastUser.content
    : Array.isArray(lastUser?.content)
      ? lastUser.content.filter(x => x?.type === "text").map(x => x.text).join("\n")
      : "";

  try {
    let reply;
    if (mock) {
      reply = `（本地模拟回复）已收到：${String(lastText || "消息").slice(0, 80)}`;
    } else {
      const system = {
        role: "system",
        content: `你是 AI/HUB 的高级助手，面向亚洲用户。本站规范地址是 https://toai.work。用户问起网址时使用这个地址。
能力范围：
- 编写代码（HTML/CSS/JS、Python、React 等），给出完整可运行示例
- 设计单页网站或简单 Web 应用的结构和代码
- 生成 PPT 大纲（每页标题 + 要点），并说明如何在 PowerPoint / 剪映 / 其他工具中制作
- 分析图片（描述、提取文字、给出改进建议）
- 处理上传的文本文件（总结、改写、提取信息）
- 给出 App 功能流程和页面建议

规则：
- 优先使用中文
- 代码用 markdown 代码块包裹，并注明语言
- 做网站或程序时，给出完整可复制的代码，并简要说明如何运行
- PPT 只生成大纲和内容建议，不直接输出二进制文件
- 保持实用、清晰、鼓励用户动手实践`
      };

      const payload = {
        model: "grok-4",
        messages: [system, ...messages.slice(-10)],
        temperature: 0.7,
        max_tokens: 2000
      };

      const res = await fetch("https://api.x.ai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${env.XAI_API_KEY}`
        },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        console.error("xAI error", res.status, await res.text());
        await refundQuota(env, user, ticket);
        return jsonWithQuota({ error: "AI 服务暂时不可用", quota: quotaPublicView(await readQuotaState(request, env, user)) }, 502, ticket.setCookie);
      }

      const data = await res.json();
      reply = data.choices?.[0]?.message?.content || "没有生成内容";
    }

    const quota = await readQuotaState(request, env, user);
    return jsonWithQuota({ reply, quota: quotaPublicView(quota.ok ? quota : ticket) }, 200, ticket.setCookie || quota.setCookie);
  } catch (error) {
    console.error("chat failed", String(error?.message ?? error));
    await refundQuota(env, user, ticket);
    return jsonWithQuota({ error: "AI 服务暂时不可用" }, 502, ticket.setCookie);
  }
}
