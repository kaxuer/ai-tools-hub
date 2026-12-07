import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const SITE = "https://ai.zezhi.work";
const hashOf = async file => createHash("sha1").update(await readFile(file)).digest("hex").slice(0, 8);

await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });
await cp("css", "dist/css", { recursive: true });
await cp("js", "dist/js", { recursive: true });

// ---------- 首页 ----------
// 给 css/js 地址加内容指纹（?v=xxxx），更新后访客不会被旧缓存卡住；引用的文件不存在时直接让构建失败
let index = await readFile("index.html", "utf8");
for (const file of ["css/style.css", "js/data.js", "js/app.js"]) {
  const quoted = new RegExp(`(href|src)="${file}"`);
  if (!quoted.test(index)) throw new Error(`index.html 中没有引用 ${file}`);
  index = index.replace(quoted, `$1="${file}?v=${await hashOf(file)}"`);
}
await writeFile("dist/index.html", index);

// ---------- 教程页：content/tutorials/*.md → dist/tutorials/*.html ----------
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const inline = s => esc(s)
  .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
  .replace(/`(.+?)`/g, "<code>$1</code>")
  .replace(/\[(.+?)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

function parse(src, name) {
  const m = src.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${name}: 缺少文件头（--- 包起来的部分）`);
  const meta = {}; let key = null;
  for (const line of m[1].split("\n")) {
    if (line.startsWith("- ")) { meta[key].push(line.slice(2).trim()); continue; }
    const i = line.indexOf(":");
    key = line.slice(0, i).trim();
    const v = line.slice(i + 1).trim();
    meta[key] = key === "outcomes" ? [] : v;
  }
  for (const k of ["title", "desc", "minutes", "tool", "toolname", "updated"]) if (!meta[k]) throw new Error(`${name}: 文件头缺少 ${k}`);
  return { meta, body: m[2] };
}

function render(src) {
  const out = [], toc = [];
  let sec = 0, n = 0, list = null, cmp = [];
  const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };
  const flush = () => { closeList(); if (cmp.length) { out.push(`<div class="cmp">${cmp.join("")}</div>`); cmp = []; } };
  for (const raw of src.split("\n")) {
    const l = raw.trim();
    if (!l) { flush(); continue; }
    let m;
    if ((m = l.match(/^## (?:\[(新手|进阶)\] )?(.+)$/))) {
      flush(); if (sec) out.push("</section>"); sec++;
      const lv = { 新手: "b", 进阶: "a" }[m[1]], cls = lv ? `lv-${lv}` : "";
      toc.push({ id: `s${sec}`, t: m[2], cls });
      out.push(`<section id="s${sec}" class="${cls}"><h2>${lv ? `<span class="bd ${lv}">${m[1]}</span>` : ""}${inline(m[2])}</h2>`);
    } else if ((m = l.match(/^(- |\d+\. )(.+)$/))) {
      const k = m[1] === "- " ? "ul" : "ol";
      if (list !== k) { flush(); out.push(`<${k}>`); list = k; }
      out.push(`<li>${inline(m[2])}</li>`);
    } else if ((m = l.match(/^>(p|bad|good|tip|do|ck) (.+)$/))) {
      const [, k, t] = m;
      if (k === "bad" || k === "good") { closeList(); cmp.push(`<div class="${k}"><b>${k === "bad" ? "不够好" : "更好"}</b>${inline(t)}</div>`); continue; }
      flush(); n++;
      if (k === "p") out.push(`<div class="pr">${inline(t).replace(/¶/g, "<br>")}</div>`);
      else if (k === "tip") out.push(`<div class="guide-box"><strong>提示</strong> ${inline(t)}</div>`);
      else if (k === "do") out.push(`<label class="do"><input type="checkbox" data-k="d${n}"><span><strong>动手练习：</strong>${inline(t)}</span></label>`);
      else out.push(`<label class="ck"><input type="checkbox" data-k="c${n}"><span>${inline(t)}</span></label>`);
    } else { flush(); out.push(`<p>${inline(l)}</p>`); }
  }
  flush(); if (sec) out.push("</section>");
  return { html: out.join("\n"), toc };
}

function renderRecommendations(data, name) {
  if (!data) throw new Error(`${name}: 缺少插件推荐数据`);
  for (const [group, count] of [["free", 3], ["paid", 2]]) {
    if (!Array.isArray(data[group]) || data[group].length !== count) {
      throw new Error(`${name}: ${group} 推荐必须恰好有 ${count} 项`);
    }
  }
  const link = ({ label, url }) => {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") throw new Error(`${name}: 推荐来源必须使用 HTTPS`);
    return `<a href="${esc(parsed.href)}" target="_blank" rel="noopener">${esc(label)}</a>`;
  };
  const card = item => {
    const parsed = new URL(item.url);
    if (parsed.protocol !== "https:") throw new Error(`${name}: 插件链接必须使用 HTTPS`);
    return `<a class="plugin-card" href="${esc(parsed.href)}" target="_blank" rel="noopener"><span>${esc(item.kind)}</span><strong>${esc(item.name)}</strong><p>${esc(item.purpose)}</p></a>`;
  };
  const group = (title, items) => `<div class="plugin-group"><h3>${title}</h3><div class="plugin-grid">${items.map(card).join("")}</div></div>`;
  return `<section id="s-plugin" class="plugin-recommendations">
<h2>插件与实用搭配</h2>
<p>${esc(data.note)}</p>
${group("免费版优先推荐", data.free)}
${group("付费版优先推荐", data.paid)}
<div class="guide-box"><strong>使用说明</strong>“免费版 / 付费版”按 AI 工具账户方案分组，不代表第三方服务免费或包含在 AI 订阅中。没有官方插件生态时，卡片会标为独立搭配工具；实际可用性、权限和价格请以服务商当前说明为准。${data.source ? ` 官方依据：${link(data.source)}。` : ""}</div>
</section>`;
}

const files = (await readdir("content/tutorials").catch(() => [])).filter(f => f.endsWith(".md")).sort();
const pages = [];
for (const f of files) pages.push({ slug: f.slice(0, -3), ...parse(await readFile(`content/tutorials/${f}`, "utf8"), f) });
const pluginRecommendations = JSON.parse(await readFile("content/plugins.json", "utf8"));

if (pages.length) {
  await mkdir("dist/tutorials", { recursive: true });
  // 页头页脚直接取自 index.html，保证导航与首页一致
  const head = index.match(/<header class="top">[\s\S]*?<\/header>/)[0].replaceAll('href="#/', 'href="/#/');
  const foot = index.match(/<footer class="ft">[\s\S]*?<\/footer>/)[0];
  const assets = ["css/style.css", "css/article.css", "js/article.js"];
  for (const p of pages) {
    const { meta } = p, { html, toc } = render(p.body), url = `${SITE}/tutorials/${p.slug}`;
    const recommendations = renderRecommendations(pluginRecommendations[meta.tool], `${p.slug}.md`);
    toc.push({ id: "s-plugin", t: "插件与实用搭配", cls: "" });
    const next = pages.find(x => x.slug === meta.next);
    const ld = JSON.stringify({ "@context": "https://schema.org", "@type": "Article", headline: meta.title, description: meta.desc, inLanguage: "zh-CN", dateModified: meta.updated, mainEntityOfPage: url }).replaceAll("<", "\\u003c");
    let page = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(meta.title)} · AI/HUB</title>
<meta name="description" content="${esc(meta.desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article"><meta property="og:title" content="${esc(meta.title)}"><meta property="og:description" content="${esc(meta.desc)}"><meta property="og:url" content="${url}">
<link rel="stylesheet" href="/css/style.css">
<link rel="stylesheet" href="/css/article.css">
<script type="application/ld+json">${ld}</script>
</head>
<body data-lv="all">
<div class="progress"></div>
${head}
<main class="art">
<div class="ah"><span class="eyebrow">工具详解 · ${esc(meta.toolname)}</span><h1>${esc(meta.title)}</h1><p class="lead">${esc(meta.desc)}</p>
<div class="chips"><span>阅读约 ${esc(meta.minutes)} 分钟</span><span>新手 + 进阶</span><span>最后核对：${esc(meta.updated)}</span></div></div>
<div class="gain"><span class="eyebrow">学完你能</span><ul>${meta.outcomes.map(o => `<li>${inline(o)}</li>`).join("")}</ul></div>
<div class="lvl"><span class="lb">我的水平</span><button data-v="all">全部</button><button data-v="b">我是新手</button><button data-v="a">我有基础</button></div>
<div class="wrap">
<div class="toc" role="navigation" aria-label="目录">${toc.map(t => `<a href="#${t.id}" class="${t.cls}">${esc(t.t)}</a>`).join("")}<div id="done"></div></div>
<article>
${html}
${recommendations}
<div class="nx2"><a href="/#/tool/${esc(meta.tool)}">← 返回 ${esc(meta.toolname)}</a>${next ? `<a href="/tutorials/${next.slug}">下一篇：${esc(next.meta.title)} →</a>` : ""}</div>
</article>
</div>
</main>
${foot}
<script src="/js/article.js"></script>
</body>
</html>
`;
    for (const a of assets) page = page.replaceAll(`"/${a}"`, `"/${a}?v=${await hashOf(a)}"`);
    await writeFile(`dist/tutorials/${p.slug}.html`, page);
  }
}

// ---------- 站点地图和 robots ----------
const urls = [`${SITE}/`, ...pages.map(p => `${SITE}/tutorials/${p.slug}`)];
await writeFile("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${u}</loc></url>`).join("\n")}\n</urlset>\n`);
await writeFile("dist/robots.txt", `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`build ok: 首页 + ${pages.length} 个教程页`);
