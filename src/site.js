/**
 * 本站对外域名。
 * 规范地址是 https://toai.work。
 * www.toai.work 和原来的 ai.zezhi.work 都会跳到同一路径的 https://toai.work。
 * 旧主机名仍要留在这里：Worker 靠它识别并跳转，不能从 Cloudflare 上摘掉，否则旧链接会失效。
 * 规范地址只写在这里；sitemap、认证和跳转都引用本文件。wrangler.toml 的 BETTER_AUTH_URL 需要与 CANONICAL_ORIGIN 保持一致。
 */
export const CANONICAL_HOST = "toai.work";
export const CANONICAL_ORIGIN = `https://${CANONICAL_HOST}`;

export const ALIAS_HOSTS = ["www.toai.work", "ai.zezhi.work"];
export const SITE_HOSTS = [CANONICAL_HOST, ...ALIAS_HOSTS];

export function isAllowedSiteOrigin(origin) {
  let url;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  return url.protocol === "https:" && url.port === "" && SITE_HOSTS.includes(url.hostname.toLowerCase());
}

/**
 * Better Auth 按请求主机生成验证链接。别名主机会先跳到规范地址，
 * 所以新的邮件链接落在 https://toai.work。名单里仍保留别名，旧邮件里的链接才能继续通过校验。
 * 不在名单里的主机（例如本地预览域名）回退到 BETTER_AUTH_URL。
 * 本地开发的 BETTER_AUTH_URL 是 http://localhost:8788，其主机名会加入允许列表。
 */
export function authBaseConfig(betterAuthUrl) {
  const fallback = new URL(betterAuthUrl);
  return {
    allowedHosts: [...new Set([...SITE_HOSTS, fallback.host.toLowerCase()])],
    fallback: fallback.origin,
    protocol: "auto"
  };
}
