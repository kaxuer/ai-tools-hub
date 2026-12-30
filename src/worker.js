import { onRequest as handleAuth } from "../functions/api/auth/[[path]].js";
import * as account from "../functions/api/account.js";
import * as vdiSystemAccount from "../functions/api/vdi-system-account.js";
import * as progress from "../functions/api/progress.js";
import * as health from "../functions/api/health.js";
import * as chat from "../functions/api/chat.js";
import * as agentsChat from "../functions/api/agents-chat.js";
import * as transcribe from "../functions/api/transcribe.js";
import { AuthConfigError } from "./auth.js";
import { httpsRedirect } from "./https-redirect.js";
import { isLinuxPath, serveLinux } from "./linux.js";

function methodNotAllowed(allowed) {
  return new Response("Method Not Allowed", {
    status: 405,
    headers: { Allow: allowed.join(", ") }
  });
}

function handleEndpoint(handlers, request, env) {
  const handler = handlers[`onRequest${request.method[0]}${request.method.slice(1).toLowerCase()}`];
  if (!handler) return methodNotAllowed(Object.keys(handlers).map(method => method.replace("onRequest", "").toUpperCase()));
  return handler({ request, env });
}

async function route(request, env) {
  const { pathname } = new URL(request.url);

  if (pathname === "/api/auth" || pathname.startsWith("/api/auth/")) {
    return handleAuth({ request, env });
  }

  if (pathname === "/api/health") {
    return handleEndpoint(health, request, env);
  }

  if (pathname === "/api/account") {
    return handleEndpoint(account, request, env);
  }

  if (pathname === "/api/vdi/system-account") {
    return handleEndpoint(vdiSystemAccount, request, env);
  }

  if (pathname === "/api/progress") {
    return handleEndpoint(progress, request, env);
  }

  if (pathname === "/api/transcribe") {
    return handleEndpoint(transcribe, request, env);
  }

  if (pathname === "/api/chat") {
    return handleEndpoint(chat, request, env);
  }

  if (pathname === "/api/agents/chat") {
    return handleEndpoint(agentsChat, request, env);
  }

  if (pathname === "/api" || pathname.startsWith("/api/")) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  // Desktop Chrome 要用绝对地址的 related_applications.id 才能查出本站是否已安装。
  if (pathname === "/manifest.json") {
    return serveManifest(request, env);
  }

  if (isLinuxPath(pathname)) {
    const linux = await serveLinux(request, env);
    if (linux) return linux;
  }

  return env.ASSETS.fetch(request);
}

async function serveManifest(request, env) {
  const asset = await env.ASSETS.fetch(request);
  if (!asset.ok) return asset;
  const manifest = await asset.json();
  const origin = new URL(request.url).origin;
  const related = Array.isArray(manifest.related_applications) ? manifest.related_applications : [];
  manifest.related_applications = related.map((app) => {
    if (!app || app.platform !== "webapp") return app;
    return {
      ...app,
      url: new URL(app.url || "/manifest.json", origin + "/").href,
      id: new URL(app.id || manifest.id || "/", origin + "/").href
    };
  });
  return Response.json(manifest, {
    headers: {
      "Content-Type": "application/manifest+json; charset=utf-8",
      "Cache-Control": "no-cache"
    }
  });
}

export default {
  async fetch(request, env) {
    try {
      const redirected = httpsRedirect(request);
      if (redirected) return redirected;
      return await route(request, env);
    } catch (error) {
      // 缺少 Secrets/绑定时返回明确的 JSON，而不是让 Cloudflare 显示一个无法识别的 500 页面
      if (error instanceof AuthConfigError) {
        console.error(error.message);
        return Response.json(
          { code: "AUTH_NOT_CONFIGURED", missing: error.missing },
          { status: 503, headers: { "Cache-Control": "no-store" } }
        );
      }
      throw error;
    }
  }
};
