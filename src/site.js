/**
 * 本站对外域名。
 * 规范地址是 https://toai.work。www.toai.work 会跳到这个地址。
 * ai.zezhi.work 继续打开同一套网站，登录和接口仍然接受它，但不再作为规范地址或发信域名。
 * 规范地址只写在这里；sitemap、认证和跳转都引用本文件。wrangler.toml 的 BETTER_AUTH_URL 需要与 CANONICAL_ORIGIN 保持一致。
 */
export const CANONICAL_HOST = "toai.work";
export const CANONICAL_ORIGIN = `https://${CANONICAL_HOST}`;

export const ALIAS_HOSTS = ["www.toai.work"];
export const ADDITIONAL_HOSTS = ["ai.zezhi.work"];
export const SITE_HOSTS = [CANONICAL_HOST, ...ALIAS_HOSTS, ...ADDITIONAL_HOSTS];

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
 * Better Auth 按请求主机生成验证链接，这样在 ai.zezhi.work 上注册的人，
 * 邮件里的链接和登录状态仍留在该主机。不在名单里的主机（例如本地预览域名）回退到 BETTER_AUTH_URL。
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
