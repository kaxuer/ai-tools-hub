import { isAllowedSiteOrigin } from "../../src/site.js";

export function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}

export function isSameOrigin(request, env) {
  const origin = request.headers.get("Origin");
  if (!origin) return false;
  if (isAllowedSiteOrigin(origin)) return true;
  try {
    return origin === new URL(env.BETTER_AUTH_URL).origin;
  } catch {
    return false;
  }
}

export async function readJson(request) {
  const length = Number(request.headers.get("Content-Length") ?? 0);
  if (length > 8192) return null;
  try {
    return await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}
