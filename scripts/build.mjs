import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

// 构建：把 index.html、css/、js/ 复制到 dist/，并给 css/js 地址加上内容指纹（?v=xxxx），
// 这样每次更新后，访客浏览器拿到的一定是最新版文件，而不是旧缓存。
const assets = ["css/style.css", "js/data.js", "js/app.js"];

await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });
await cp("css", "dist/css", { recursive: true });
await cp("js", "dist/js", { recursive: true });

let html = await readFile("index.html", "utf8");
for (const file of assets) {
  const quoted = new RegExp(`(href|src)="${file}"`);
  // 页面引用了却找不到的文件，直接让构建失败（否则 SPA 模式会悄悄返回首页 HTML，很难排查）
  if (!quoted.test(html)) throw new Error(`index.html 中没有引用 ${file}`);
  const hash = createHash("sha1").update(await readFile(file)).digest("hex").slice(0, 8);
  html = html.replace(quoted, `$1="${file}?v=${hash}"`);
}
await writeFile("dist/index.html", html);
console.log("build ok:", assets.join(", "));
