// 用法：npm run doctor                 检查 https://toai.work
//       node scripts/doctor.mjs https://ai.zezhi.work
//       node scripts/doctor.mjs http://localhost:8788   检查本地
import { CANONICAL_ORIGIN } from "../src/site.js";

const base = (process.argv[2] ?? CANONICAL_ORIGIN).replace(/\/$/, "");
const fix = {
  BETTER_AUTH_SECRET: "在 Cloudflare：Workers & Pages → ai-tools-hub → Settings → Variables and Secrets，添加 Secret BETTER_AUTH_SECRET（32 位以上随机字符串）",
  RESEND_API_KEY: "在同一位置添加 Secret RESEND_API_KEY（Resend 后台创建的 API Key）",
  DB: "检查 wrangler.toml 中的 [[d1_databases]] 绑定名是否为 DB，database_id 是否正确，然后重新部署",
  BETTER_AUTH_URL: "检查 wrangler.toml 的 [vars] 中 BETTER_AUTH_URL 是否存在",
  EMAIL_FROM: "检查 wrangler.toml 的 [vars] 中 EMAIL_FROM 是否存在"
};
console.log(`检查 ${base} ...\n`);
let res;
try {
  res = await fetch(`${base}/api/health`, { headers: { Accept: "application/json" } });
} catch (error) {
  console.log("✘ 无法连接站点：", error.cause?.code ?? error.message);
  console.log("  → 检查域名是否已绑定到该 Worker（Settings → Domains & Routes），以及 DNS 是否生效。");
  process.exit(1);
}
let data = null;
try { data = await res.json(); } catch {}
if (!data || !("ready" in data)) {
  console.log(`✘ /api/health 返回 HTTP ${res.status}，不是预期的 JSON。`);
  console.log("  → 说明最新版本还没有部署成功。请 Push 代码后，到 Cloudflare 的 Deployments 查看构建是否报错。");
  process.exit(1);
}
console.log(data.missing.length ? `✘ 缺少配置：${data.missing.join("、")}` : "✔ 必需配置齐全");
for (const key of data.missing) console.log(`  → ${key}：${fix[key] ?? "补充该配置后重新部署"}`);
const dbText = {
  ok: "✔ 数据库表已就绪",
  tables_missing: "✘ 数据库里还没有表。→ 运行 npm run db:apply:remote",
  binding_missing: "✘ 没有找到 D1 绑定（DB）。→ 检查 wrangler.toml 后重新部署",
  error: "✘ 数据库查询出错。→ 在 Cloudflare 的 Logs 里查看详细信息"
};
console.log(dbText[data.db] ?? `数据库状态：${data.db}`);
console.log(data.ready ? "\n配置正常。下一步用真实邮箱注册，若仍收不到验证码，请看 Cloudflare Logs 中 “Resend rejected the email” 的原因。" : "\n请先按上面的提示处理，处理完重新运行 npm run doctor。");
process.exit(data.ready ? 0 : 1);
