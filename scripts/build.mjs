import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, resolve, sep } from "node:path";
import { CANONICAL_ORIGIN } from "../src/site.js";
import { prerenderPages } from "./prerender.mjs";
import { emitLinuxAssets } from "./linux-assets.mjs";

const SITE = CANONICAL_ORIGIN;
const hashOf = async file => createHash("sha1").update(await readFile(file)).digest("hex").slice(0, 8);

await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });
await cp("css", "dist/css", { recursive: true });
await cp("js", "dist/js", { recursive: true });
// PWA files
try { await cp("manifest.json", "dist/manifest.json"); } catch {}
try { await cp("sw.js", "dist/sw.js"); } catch {}
try { await cp("icons", "dist/icons", { recursive: true }); } catch {}
await cp("assets/og.png", "dist/og.png");
try { await cp("css/linux-fab.css", "dist/css/linux-fab.css"); } catch {}
try { await cp("js/linux-fab.js", "dist/js/linux-fab.js"); } catch {}
try { await cp("agents", "dist/agents", { recursive: true }); } catch {}
try { await cp("css/agents.css", "dist/css/agents.css"); } catch {}
try { await cp("js/agents.js", "dist/js/agents.js"); } catch {}
try { await cp("js/agents-data.js", "dist/js/agents-data.js"); } catch {}

// ---------- 首页 ----------
// 给 css/js 地址加内容指纹（?v=xxxx），更新后访客不会被旧缓存卡住；引用的文件不存在时直接让构建失败
let index = await readFile("index.html", "utf8");
for (const file of ["css/style.css", "js/nav.js", "js/data.js", "js/app.js"]) {
  const re = new RegExp('((?:href|src)="(?:/)?' + file.replace(/\./g, '\\.') + ')(?:\\?v=[^"]*)?"');
  if (!re.test(index)) throw new Error("index.html 中没有引用 " + file);
  const hash = await hashOf(file);
  index = index.replace(re, "$1?v=" + hash + '"');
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
const caseData = JSON.parse(await readFile("content/cases.json", "utf8"));
const casesByTool = new Map();
const caseSlugs = new Set();
for (const item of caseData) {
  if (!/^[a-z0-9-]+$/.test(item.slug) || caseSlugs.has(item.slug)) {
    throw new Error(`案例 slug 无效或重复：${item.slug}`);
  }
  caseSlugs.add(item.slug);
  if (!item.tool || !item.title || !item.summary || !item.scenario || !item.goal ||
      !Array.isArray(item.materials) || !item.materials.length ||
      !Array.isArray(item.steps) || !item.steps.length ||
      item.steps.some(step => !step.title || !step.body) ||
      !Array.isArray(item.review) || !item.review.length || !item.deliverable) {
    throw new Error(`${item.slug}: 案例内容字段不完整`);
  }
  const toolCases = casesByTool.get(item.tool) || [];
  toolCases.push(item);
  casesByTool.set(item.tool, toolCases);
}
const guideByTool = new Map(pages.map(page => [page.meta.tool, page]));
const videoCaseTools = new Set(["jianying", "jimeng", "kling", "runway"]);
for (const tool of guideByTool.keys()) {
  const expected = videoCaseTools.has(tool) ? 2 : 1;
  const actual = (casesByTool.get(tool) || []).length;
  if (actual !== expected) {
    throw new Error(`${tool}: 需要 ${expected} 个实战案例，当前为 ${actual} 个`);
  }
}
for (const tool of casesByTool.keys()) {
  if (!guideByTool.has(tool)) throw new Error(`案例对应的工具没有教程：${tool}`);
}

const renderCaseIndex = items => `<section id="s-cases" class="case-index">
<h2>实战案例</h2>
<p>从真实任务出发，跟着案例准备材料、操作工具并完成结果核验。</p>
<div class="case-grid">${items.map(item => `<a class="case-card" href="/cases/${esc(item.slug)}"><span>动手案例</span><strong>${esc(item.title)}</strong><p>${esc(item.summary)}</p><b>打开案例教程 →</b></a>`).join("")}</div>
</section>`;

async function renderCasePage(item, guide, head, foot) {
  const { meta, slug } = guide;
  const sectionData = [
    { title: "案例背景与目标", html: `<p>${esc(item.scenario)}</p><p><strong>本案例目标：</strong>${esc(item.goal)}</p><h3>准备材料</h3><ul>${item.materials.map(text => `<li>${esc(text)}</li>`).join("")}</ul>` },
    ...item.steps.map(step => ({
      title: step.title,
      html: `<p>${esc(step.body)}</p>${step.prompt ? `<div class="pr">${esc(step.prompt).replace(/\n/g, "<br>")}</div>` : ""}`
    })),
    { title: "完成前核对", html: `<ul>${item.review.map(text => `<li>${esc(text)}</li>`).join("")}</ul>` },
    { title: "本案例产出", html: `<p>${esc(item.deliverable)}</p>` }
  ];
  const sections = sectionData.map((section, index) =>
    `<section id="s${index + 1}"><h2>${esc(section.title)}</h2>${section.html}</section>`
  ).join("\n");
  const toc = sectionData.map((section, index) =>
    `<a href="#s${index + 1}">${esc(section.title)}</a>`
  ).join("");
  const url = `${SITE}/cases/${item.slug}`;
  const description = esc(item.summary);
  const title = esc(item.title);
  let page = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · ${esc(meta.toolname)}实战案例 · AI/HUB</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:url" content="${url}">
<link rel="stylesheet" href="/css/style.css">
<link rel="stylesheet" href="/css/article.css">
</head>
<body data-lv="all">
<div class="progress"></div>
${head}
<main class="art">
<div class="ah"><span class="eyebrow">${esc(meta.toolname)} · 实战案例</span><h1>${title}</h1><p class="lead">${description}</p>
<div class="chips"><span>案例教程</span><span>工具：${esc(meta.toolname)}</span><span>按步骤练习</span></div></div>
<div class="gain"><span class="eyebrow">案例目标</span><p>${esc(item.goal)}</p></div>
<div class="wrap">
<div class="toc" role="navigation" aria-label="案例步骤">${toc}<a href="/tutorials/${esc(slug)}">返回${esc(meta.toolname)}工具教程</a></div>
<article>
${sections}
<div class="nx2"><a href="/tutorials/${esc(slug)}">← 返回${esc(meta.toolname)}工具教程</a><a href="/tool/${esc(item.tool)}">工具介绍 →</a></div>
</article>
</div>
</main>
${foot}
<script src="/js/nav.js"></script>
<script src="/js/article.js"></script>
</body>
</html>
`;
  for (const asset of ["css/style.css", "css/article.css", "js/nav.js", "js/article.js"]) {
    page = page.replaceAll(`"/${asset}"`, `"/${asset}?v=${await hashOf(asset)}"`);
  }
  return page;
}

const headMatch = index.match(/<header class="top">[\s\S]*?<\/header>/);
const footMatch = index.match(/<footer class="ft">[\s\S]*?<\/footer>/);
if (!headMatch || !footMatch) throw new Error("index.html 缺少页头或页脚，无法生成教程页和 404 页");
// 页头页脚直接取自 index.html，保证导航与首页一致
const head = headMatch[0].replaceAll('href="#/', 'href="/#/');
const foot = footMatch[0];

if (pages.length) {
  await mkdir("dist/tutorials", { recursive: true });
  await mkdir("dist/cases", { recursive: true });
  const assets = ["css/style.css", "css/article.css", "js/nav.js", "js/article.js"];
  for (const p of pages) {
    const { meta } = p, { html, toc } = render(p.body), url = `${SITE}/tutorials/${p.slug}`;
    const recommendations = renderRecommendations(pluginRecommendations[meta.tool], `${p.slug}.md`);
    const toolCases = casesByTool.get(meta.tool);
    if (!toolCases) throw new Error(`${p.slug}.md: 缺少实战案例`);
    const caseIndex = renderCaseIndex(toolCases);
    toc.push({ id: "s-cases", t: "实战案例", cls: "" });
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
${caseIndex}
${recommendations}
<div class="nx2"><a href="/tool/${esc(meta.tool)}">← 返回 ${esc(meta.toolname)}</a>${next ? `<a href="/tutorials/${next.slug}">下一篇：${esc(next.meta.title)} →</a>` : ""}</div>
</article>
</div>
</main>
${foot}
<script src="/js/nav.js"></script>
<script src="/js/article.js"></script>
</body>
</html>
`;
    const assets = ["css/style.css", "css/article.css", "js/nav.js", "js/article.js"];
    for (const a of assets) page = page.replaceAll(`"/${a}"`, `"/${a}?v=${await hashOf(a)}"`);
    await writeFile(`dist/tutorials/${p.slug}.html`, page);
  }
  for (const item of caseData) {
    const guide = guideByTool.get(item.tool);
    await writeFile(`dist/cases/${item.slug}.html`, await renderCasePage(item, guide, head, foot));
  }
}

let notFoundPage = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>页面不存在 · AI/HUB</title>
<meta name="description" content="没有找到这个地址。">
<meta name="robots" content="noindex">
<link rel="stylesheet" href="/css/style.css">
</head>
<body>
<a class="skip-link" href="#content">跳到主要内容</a>
${head}
<main id="content" class="pg" tabindex="-1">
<span class="eyebrow">404 / NOT FOUND</span>
<h1 class="big">页面不存在</h1>
<p class="lead">没有找到这个地址。可以回到工具库，或从导航打开教程、对比和账号页面。</p>
<div class="nx"><a href="/">← 返回工具库</a><a href="/#/tutorials">浏览场景教程 →</a></div>
</main>
${foot}
<script src="/js/nav.js"></script>
</body>
</html>
`;
notFoundPage = notFoundPage.replaceAll('"/css/style.css"', `"/css/style.css?v=${await hashOf("css/style.css")}"`);
notFoundPage = notFoundPage.replaceAll('"/js/nav.js"', `"/js/nav.js?v=${await hashOf("js/nav.js")}"`);
await writeFile("dist/404.html", notFoundPage);

// ---------- 可被搜索引擎直接读取的页面 ----------
// 工具库、按公司、按职业、工具介绍在构建时写成真实 HTML。爬虫不执行 JavaScript 也能看到正文。
const indexable = prerenderPages(index);
const textEscape = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const attrEscape = s => textEscape(s).replace(/"/g, "&quot;");
function applyShell(shell, page) {
  if (page.main.includes("</main>")) throw new Error(`${page.path} 的正文里出现了 </main>`);
  let html = shell.replace(/<main id="app" tabindex="-1">[\s\S]*?<\/main>/, `<main id="app" tabindex="-1">${page.main}</main>`);
  html = html.replace(/<header class="top">[\s\S]*?<\/header>/, header => {
    for (const href of page.navOn) {
      const from = `class="l" href="${href}"`;
      if (!header.includes(from)) throw new Error(`${page.path} 的导航里没有 ${href}`);
      header = header.replace(from, `class="l on" href="${href}"`);
    }
    return header;
  });
  if (page.path === "/") return html;
  const swap = (pattern, value) => {
    const next = html.replace(pattern, (_, a, b) => a + attrEscape(value) + b);
    if (next === html) throw new Error(`${page.path} 缺少标签 ${pattern}`);
    html = next;
  };
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${textEscape(page.title)}</title>`);
  swap(/(<meta name="description" content=")[^"]*(")/, page.description);
  swap(/(<link rel="canonical" href=")[^"]*(")/, page.canonical);
  swap(/(<meta property="og:title" content=")[^"]*(")/, page.title);
  swap(/(<meta property="og:description" content=")[^"]*(")/, page.description);
  swap(/(<meta property="og:url" content=")[^"]*(")/, page.canonical);
  swap(/(<meta name="twitter:title" content=")[^"]*(")/, page.title);
  swap(/(<meta name="twitter:description" content=")[^"]*(")/, page.description);
  return html;
}
function distHtml(urlPath) {
  if (urlPath === "/") return resolve("dist/index.html");
  const parts = urlPath.split("/").filter(Boolean).map(part => decodeURIComponent(part));
  for (const part of parts) {
    if (part === "." || part === ".." || part.includes("/") || part.includes("\\") || part.includes("\0")) {
      throw new Error(`无法写入页面路径 ${urlPath}`);
    }
  }
  const last = parts.pop();
  const file = resolve("dist", ...parts, `${last}.html`);
  const root = resolve("dist") + sep;
  if (!file.startsWith(root)) throw new Error(`页面路径越出 dist：${urlPath}`);
  return file;
}
for (const page of indexable) {
  const file = distHtml(page.path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, applyShell(index, page));
}

// ---------- 站点地图和 robots ----------
const xml = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
await emitLinuxAssets();

const urls = [...indexable.map(page => `${SITE}${page.path === "/" ? "/" : page.path}`), `${SITE}/linux`, `${SITE}/agents`, `${SITE}/agents/nextchat`, `${SITE}/agents/big-agi`, ...pages.map(p => `${SITE}/tutorials/${p.slug}`), ...caseData.map(item => `${SITE}/cases/${item.slug}`)];
await writeFile("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${xml(u)}</loc></url>`).join("\n")}\n</urlset>\n`);
await writeFile("dist/robots.txt", `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`build ok: ${indexable.length} 个可索引页面 + ${pages.length} 个教程页 + ${caseData.length} 个实战案例`);
