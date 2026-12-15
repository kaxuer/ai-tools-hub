const PRODUCTION_HOST = "ai.zezhi.work";

function clientScheme(request) {
  const url = new URL(request.url);
  let scheme = url.protocol === "https:" ? "https" : "http";
  // Cloudflare 有时把 request.url 改写成 https，同时用 CF-Visitor 保留浏览器实际使用的协议。
  const visitor = request.headers.get("CF-Visitor");
  if (visitor) {
    try {
      const parsed = JSON.parse(visitor);
      if (parsed && (parsed.scheme === "http" || parsed.scheme === "https")) scheme = parsed.scheme;
    } catch {
      // 边缘没有给出可解析的协议时，使用请求 URL 的协议。
    }
  }
  return scheme;
}

export function httpsRedirect(request) {
  const url = new URL(request.url);
  if (url.hostname !== PRODUCTION_HOST) return null;
  if (clientScheme(request) !== "http") return null;
  if (url.port === "80") url.port = "";
  url.protocol = "https:";
  const status = request.method === "GET" || request.method === "HEAD" ? 301 : 308;
  return Response.redirect(url.href, status);
}
