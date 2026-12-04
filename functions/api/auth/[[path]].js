import { createAuth } from "../../../src/auth.js";

export async function onRequest({ request, env }) {
  return createAuth(env).handler(request);
}
