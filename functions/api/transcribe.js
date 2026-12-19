// functions/api/transcribe.js — 语音转文字（Cloudflare Workers AI · Whisper）
import { Buffer } from "node:buffer";
import { sameOrigin, guardApi } from "../_lib/guard.js";
import { siteAiClosedResponse, siteAiEnabled } from "../_lib/site-ai.js";

const MAX_BYTES = 2.5 * 1024 * 1024;           // 16kHz 单声道 WAV 约 80 秒
const LANGS = new Set(["zh", "en", "ja", "ko"]);

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return Response.json({ error: "请求来源不被允许" }, { status: 403 });
  if (!siteAiEnabled(env)) return siteAiClosedResponse();
  const limited = await guardApi(request, env, env.TRANSCRIBE_RATE_LIMITER, "transcribe");
  if (limited) return limited;
  if (!env.AI) return Response.json({ error: "语音识别服务尚未配置（缺少 AI 绑定）" }, { status: 503 });
  if (!(request.headers.get("Content-Type") || "").startsWith("audio/")) {
    return Response.json({ error: "不支持的音频类型" }, { status: 415 });
  }
  const audio = await request.arrayBuffer();
  if (!audio.byteLength) return Response.json({ error: "没有收到录音" }, { status: 400 });
  if (audio.byteLength > MAX_BYTES) return Response.json({ error: "录音太长，请控制在 60 秒内" }, { status: 413 });

  const lang = new URL(request.url).searchParams.get("lang");
  const input = { audio: Buffer.from(audio).toString("base64") };
  if (LANGS.has(lang)) input.language = lang;
  try {
    const out = await env.AI.run("@cf/openai/whisper-large-v3-turbo", input);
    return Response.json({ text: String(out?.text ?? "").trim() });
  } catch (error) {
    console.error("whisper failed", String(error?.message ?? error));
    return Response.json({ error: "语音识别暂时不可用，请稍后再试" }, { status: 502 });
  }
}
