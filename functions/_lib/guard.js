// 同源检查：浏览器发起的 POST 会带 Origin，别的网站页面无法借用本站接口。
// 注意这不是登录认证，只能挡住随手盗用。
export function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  return !origin || origin === new URL(request.url).origin;
}
