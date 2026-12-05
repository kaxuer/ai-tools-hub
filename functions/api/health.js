import { json } from "../_lib/http.js";
import { missingConfig } from "../../src/auth.js";

// 自检接口：只报告“哪些配置缺失”和“数据库表是否就绪”，不返回任何密钥或用户数据
export async function onRequestGet({ env }) {
  const missing = missingConfig(env);
  let db = "ok";
  if (!env.DB) {
    db = "binding_missing";
  } else {
    try {
      await env.DB.prepare('SELECT 1 FROM "user" LIMIT 1').first();
    } catch (error) {
      db = /no such table/i.test(String(error?.message ?? error)) ? "tables_missing" : "error";
    }
  }
  const ready = missing.length === 0 && db === "ok";
  return json({ ready, missing, db }, ready ? 200 : 503);
}
