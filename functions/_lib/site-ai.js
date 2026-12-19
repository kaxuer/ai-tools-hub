// 网站助手总开关。wrangler.toml 里 SITE_AI_ENABLED = "false" 时关闭聊天和语音识别。
// 改回 "true" 后重新部署即可恢复。不要靠删除 XAI_API_KEY 或 AI 绑定来关停。
export const SITE_AI_CLOSED_MESSAGE = "本站 AI 助手暂时关闭，请稍后再来。工具、教程和账号功能可以继续使用。";

export function siteAiEnabled(env) {
  return String(env?.SITE_AI_ENABLED ?? "true").trim().toLowerCase() !== "false";
}

export function siteAiClosedResponse() {
  return Response.json(
    { error: SITE_AI_CLOSED_MESSAGE, code: "SITE_AI_DISABLED", enabled: false },
    { status: 503, headers: { "Cache-Control": "no-store" } }
  );
}

export function siteAiStatusResponse(env) {
  if (!siteAiEnabled(env)) {
    return Response.json(
      { enabled: false, error: SITE_AI_CLOSED_MESSAGE },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
  return Response.json({ enabled: true }, { headers: { "Cache-Control": "no-store" } });
}
