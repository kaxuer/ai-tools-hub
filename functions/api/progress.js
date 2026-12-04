import { createAuth } from "../../src/auth.js";
import { isSameOrigin, json, readJson } from "../_lib/http.js";

const COURSE_IDS = new Set([
  "start",
  "secretary",
  "programmer",
  "foreign-trade",
  "creator"
]);

async function getUser(request, env) {
  const result = await createAuth(env).api.getSession({ headers: request.headers });
  return result?.user ?? null;
}

export async function onRequestGet({ request, env }) {
  const user = await getUser(request, env);
  if (!user) return json({ error: "Authentication required" }, 401);

  const { results } = await env.DB.prepare(
    "SELECT course_id AS courseId, completed, updated_at AS updatedAt FROM learning_progress WHERE user_id = ? ORDER BY updated_at DESC"
  ).bind(user.id).all();

  return json({ progress: results });
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request, env)) return json({ error: "Invalid request origin" }, 403);
  const user = await getUser(request, env);
  if (!user) return json({ error: "Authentication required" }, 401);

  const body = await readJson(request);
  if (
    typeof body?.courseId !== "string" ||
    !COURSE_IDS.has(body.courseId) ||
    typeof body.completed !== "boolean"
  ) {
    return json({ error: "Invalid learning progress" }, 400);
  }

  await env.DB.prepare(
    `INSERT INTO learning_progress (user_id, course_id, completed, updated_at)
     VALUES (?, ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT (user_id, course_id) DO UPDATE SET
       completed = excluded.completed,
       updated_at = CURRENT_TIMESTAMP`
  ).bind(user.id, body.courseId, body.completed ? 1 : 0).run();

  return json({
    progress: {
      courseId: body.courseId,
      completed: body.completed
    }
  });
}
