import { onRequest as handleAuth } from "../functions/api/auth/[[path]].js";
import * as account from "../functions/api/account.js";
import * as progress from "../functions/api/progress.js";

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

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (pathname === "/api/auth" || pathname.startsWith("/api/auth/")) {
      return handleAuth({ request, env });
    }

    if (pathname === "/api/account") {
      return handleEndpoint(account, request, env);
    }

    if (pathname === "/api/progress") {
      return handleEndpoint(progress, request, env);
    }

    if (pathname === "/api" || pathname.startsWith("/api/")) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }

    return env.ASSETS.fetch(request);
  }
};
