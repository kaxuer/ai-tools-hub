/** 指定测试账号的 macOS 云电脑跳转。目标地址只保存在服务端。 */

export const MACOS_PATHS = new Set(["/linux/macos", "/linux/macos/"]);
export const MACOS_ALLOWED_EMAIL = "xukai_998@163.com";
export const MACOS_CLOUD_DESKTOP_URL = "https://cursor.com/agents/bc-d169412b-6b08-5260-b9f7-c460210181c8";

const LOGIN_MESSAGE = "请先登录指定测试账号后再使用 macOS 云电脑";
const DENIED_MESSAGE = "当前账号暂无权使用 macOS 云电脑，仅限指定测试账号使用";

export function isMacosPath(pathname) {
  return MACOS_PATHS.has(pathname);
}

export function normalizeAccountEmail(email) {
  return String(email || "").trim().toLowerCase();
}

export function isMacosAllowedEmail(email) {
  return normalizeAccountEmail(email) === MACOS_ALLOWED_EMAIL;
}

function wantsHtml(request) {
  const accept = String(request.headers.get("Accept") || "").toLowerCase();
  if (accept.includes("application/json") && !accept.includes("text/html")) return false;
  const dest = String(request.headers.get("Sec-Fetch-Dest") || "").toLowerCase();
  if (dest === "empty") return false;
  return true;
}

function htmlPage(status, message) {
  const body = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>macOS 云电脑 · AI/HUB</title>
<meta name="robots" content="noindex">
</head>
<body>
<p>${message}</p>
<p><a href="/">返回首页</a></p>
</body>
</html>`;
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function jsonError(status, message) {
  return Response.json({ error: message }, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}

function deny(request, status, message) {
  return wantsHtml(request) ? htmlPage(status, message) : jsonError(status, message);
}

async function defaultSession(request, env) {
  const { createAuth } = await import("./auth.js");
  return createAuth(env).api.getSession({ headers: request.headers });
}

export async function serveMacosRedirect(request, env, deps = {}) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { Allow: "GET, HEAD", "Cache-Control": "no-store" }
    });
  }

  let session = null;
  try {
    session = await (deps.getSession || defaultSession)(request, env);
  } catch {
    session = null;
  }

  if (!session?.user) return deny(request, 401, LOGIN_MESSAGE);
  if (!isMacosAllowedEmail(session.user.email)) return deny(request, 403, DENIED_MESSAGE);

  return new Response(null, {
    status: 302,
    headers: {
      Location: MACOS_CLOUD_DESKTOP_URL,
      "Cache-Control": "no-store"
    }
  });
}
