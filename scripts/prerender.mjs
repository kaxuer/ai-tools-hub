import { readFileSync } from "node:fs";
import vm from "node:vm";

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const RAW = new Set(["script", "style"]);

const decodeEntities = value => value
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"')
  .replace(/&apos;/g, "'")
  .replace(/&lt;/g, "<")
  .replace(/&gt;/g, ">")
  .replace(/&amp;/g, "&");

const escText = value => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escAttr = value => escText(value).replace(/"/g, "&quot;");

class ClassList {
  constructor(el) { this.el = el; }
  tokens() { return (this.el.attrs.class || "").split(/\s+/).filter(Boolean); }
  contains(token) { return this.tokens().includes(token); }
  add(...tokens) {
    const set = new Set(this.tokens());
    tokens.forEach(token => set.add(token));
    this.el.attrs.class = [...set].join(" ");
  }
  remove(...tokens) {
    const drop = new Set(tokens);
    this.el.attrs.class = this.tokens().filter(token => !drop.has(token)).join(" ");
  }
  toggle(token, force) {
    const next = force === undefined ? !this.contains(token) : !!force;
    if (next) this.add(token); else this.remove(token);
    return next;
  }
}

class Element {
  constructor(tag, attrs = {}) {
    this.nodeType = 1;
    this.tag = tag.toLowerCase();
    this.attrs = attrs;
    this.children = [];
    this.parentElement = null;
    this.classList = new ClassList(this);
    this.style = {};
  }
  get id() { return this.attrs.id || ""; }
  get textContent() {
    return this.children.map(child => child.nodeType === 3 ? child.data : child.textContent).join("");
  }
  set textContent(value) {
    this.children = [{ nodeType: 3, data: String(value), parentElement: this }];
  }
  get innerHTML() { return this.children.map(serialize).join(""); }
  set innerHTML(html) {
    const fragment = parseFragment(String(html));
    this.children = fragment.children;
    for (const child of this.children) child.parentElement = this;
  }
  getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null; }
  setAttribute(name, value) { this.attrs[name] = String(value); }
  hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name); }
  getBoundingClientRect() { return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }; }
  scrollIntoView() {}
  focus() {}
  addEventListener() {}
  querySelector(selector) { return queryAll(this, selector, false)[0] || null; }
  querySelectorAll(selector) { return queryAll(this, selector, false); }
}

function serialize(node) {
  if (node.nodeType === 3) return escText(node.data);
  const attrs = Object.entries(node.attrs).map(([key, value]) => ` ${key}="${escAttr(value)}"`).join("");
  if (VOID.has(node.tag)) return `<${node.tag}${attrs}>`;
  return `<${node.tag}${attrs}>${node.children.map(serialize).join("")}</${node.tag}>`;
}

function parseFragment(html) {
  const root = new Element("#document");
  const stack = [root];
  let i = 0;
  while (i < html.length) {
    if (html[i] !== "<") {
      const next = html.indexOf("<", i);
      const end = next === -1 ? html.length : next;
      const data = decodeEntities(html.slice(i, end));
      if (data) stack.at(-1).children.push({ nodeType: 3, data, parentElement: stack.at(-1) });
      i = end;
      continue;
    }
    if (html.startsWith("<!--", i)) {
      const end = html.indexOf("-->", i + 4);
      i = end === -1 ? html.length : end + 3;
      continue;
    }
    if (html.startsWith("<!", i)) {
      const end = html.indexOf(">", i + 2);
      i = end === -1 ? html.length : end + 1;
      continue;
    }
    if (html.startsWith("</", i)) {
      const end = html.indexOf(">", i + 2);
      const name = html.slice(i + 2, end === -1 ? html.length : end).trim().toLowerCase();
      i = end === -1 ? html.length : end + 1;
      for (let n = stack.length - 1; n > 0; n--) {
        if (stack[n].tag === name) { stack.length = n; break; }
      }
      continue;
    }
    const started = readStartTag(html, i);
    const el = new Element(started.tag, started.attrs);
    el.parentElement = stack.at(-1);
    stack.at(-1).children.push(el);
    i = started.next;
    if (RAW.has(el.tag) && !started.selfClosing) {
      const close = `</${el.tag}>`;
      const end = html.toLowerCase().indexOf(close, i);
      const raw = end === -1 ? html.slice(i) : html.slice(i, end);
      if (raw) el.children.push({ nodeType: 3, data: raw, parentElement: el });
      i = end === -1 ? html.length : end + close.length;
      continue;
    }
    if (!started.selfClosing && !VOID.has(el.tag)) stack.push(el);
  }
  return root;
}

function readStartTag(html, index) {
  let i = index + 1;
  const nameStart = i;
  while (i < html.length && /[^\s/>]/.test(html[i])) i++;
  const tag = html.slice(nameStart, i).toLowerCase();
  const attrs = {};
  while (i < html.length) {
    while (i < html.length && /\s/.test(html[i])) i++;
    if (html[i] === ">" || html.startsWith("/>", i) || i >= html.length) break;
    const attrStart = i;
    while (i < html.length && /[^\s=/>]/.test(html[i])) i++;
    const name = html.slice(attrStart, i);
    if (!name) break;
    while (i < html.length && /\s/.test(html[i])) i++;
    if (html[i] !== "=") { attrs[name] = ""; continue; }
    i++;
    while (i < html.length && /\s/.test(html[i])) i++;
    let value = "";
    if (html[i] === '"' || html[i] === "'") {
      const quote = html[i++];
      const end = html.indexOf(quote, i);
      value = html.slice(i, end === -1 ? html.length : end);
      i = end === -1 ? html.length : end + 1;
    } else {
      const valueStart = i;
      while (i < html.length && /[^\s>]/.test(html[i])) i++;
      value = html.slice(valueStart, i);
    }
    attrs[name] = decodeEntities(value);
  }
  const selfClosing = html.startsWith("/>", i);
  if (selfClosing) i += 2;
  else if (html[i] === ">") i++;
  return { tag, attrs, selfClosing, next: i };
}

function parseSimple(selector) {
  let i = 0;
  const source = selector.trim();
  let tag = null;
  let id = null;
  const classes = [];
  const absent = [];
  const attrs = [];
  if (source[i] && !".#[:".includes(source[i])) {
    const match = /^[a-zA-Z][\w-]*/.exec(source.slice(i));
    if (!match) throw new Error(`无法解析选择器 ${selector}`);
    tag = match[0].toLowerCase();
    i += match[0].length;
  }
  while (i < source.length) {
    if (source[i] === "#") {
      const match = /^[\w-]+/.exec(source.slice(i + 1));
      id = match[0];
      i += match[0].length + 1;
    } else if (source[i] === ".") {
      const match = /^[\w-]+/.exec(source.slice(i + 1));
      classes.push(match[0]);
      i += match[0].length + 1;
    } else if (source.startsWith(":not(.", i)) {
      const match = /^[\w-]+/.exec(source.slice(i + 6));
      absent.push(match[0]);
      i += 6 + match[0].length + 1;
    } else if (source[i] === "[") {
      const end = source.indexOf("]", i);
      const body = source.slice(i + 1, end);
      const eq = body.indexOf("=");
      if (eq === -1) attrs.push([body.trim(), null]);
      else {
        const name = body.slice(0, eq).replace(/[~|^$*]$/, "").trim();
        let value = body.slice(eq + 1).trim();
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
        attrs.push([name, value]);
      }
      i = end + 1;
    } else throw new Error(`无法解析选择器 ${selector}`);
  }
  return el => {
    if (!el || el.nodeType !== 1 || el.tag === "#document") return false;
    if (tag && el.tag !== tag) return false;
    if (id && el.id !== id) return false;
    if (classes.some(token => !el.classList.contains(token))) return false;
    if (absent.some(token => el.classList.contains(token))) return false;
    if (attrs.some(([name, value]) => value == null ? !el.hasAttribute(name) : el.getAttribute(name) !== value)) return false;
    return true;
  };
}

function collect(node, predicate) {
  const found = [];
  for (const child of node.children || []) {
    if (child.nodeType !== 1) continue;
    if (predicate(child)) found.push(child);
    found.push(...collect(child, predicate));
  }
  return found;
}

function queryAll(root, selector, includeSelf) {
  const steps = selector.trim().split(/\s+/).filter(Boolean).map(parseSimple);
  let current = includeSelf ? [root] : collect(root, () => true);
  if (!includeSelf) {
    current = collect(root, steps[0]);
    steps.shift();
  }
  for (const predicate of steps) {
    current = current.flatMap(node => collect(node, predicate));
  }
  return [...new Set(current)];
}

function walk(node, visit) {
  visit(node);
  for (const child of node.children || []) walk(child, visit);
}

function createDocument(html) {
  const parsed = parseFragment(html);
  const htmlEl = parsed.children.find(child => child.nodeType === 1 && child.tag === "html");
  if (!htmlEl) throw new Error("页面缺少 html");
  const titleEl = () => {
    let found = null;
    walk(htmlEl, node => { if (!found && node.nodeType === 1 && node.tag === "title") found = node; });
    return found;
  };
  const document = {
    documentElement: htmlEl,
    addEventListener() {},
    createElement(tag) { return new Element(tag); },
    getElementById(id) {
      let found = null;
      walk(htmlEl, node => { if (!found && node.nodeType === 1 && node.id === id) found = node; });
      return found;
    },
    querySelector(selector) { return queryAll(htmlEl, selector, true)[0] || null; },
    querySelectorAll(selector) { return queryAll(htmlEl, selector, true); },
    get title() { return titleEl()?.textContent || ""; },
    set title(value) { const el = titleEl(); if (el) el.textContent = value; }
  };
  return document;
}

function appProgram() {
  const dataJs = readFileSync(new URL("../js/data.js", import.meta.url), "utf8");
  const appJs = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const replaced = appJs.replace(
    /\nroute\(\);\nrefreshAuthNavigation\(\);\s*$/,
    "\nglobalThis.__route=route;\nglobalThis.__companies=()=>sortedCompanies('all');\nglobalThis.__tools=()=>T.map(t=>t.id);\n"
  );
  if (replaced === appJs) throw new Error("js/app.js 末尾没有 route()，无法预渲染");
  return `${dataJs}\n${replaced}`;
}

const program = appProgram();

function render(shell, pathname, hash = "") {
  const document = createDocument(shell);
  let navigated = null;
  const location = {
    pathname,
    hash,
    search: "",
    origin: "https://toai.work",
    assign(url) { navigated = url; },
    replace(url) { navigated = url; }
  };
  const context = {
    document,
    location,
    history: { replaceState() {}, pushState() {} },
    innerWidth: 1280,
    innerHeight: 900,
    scrollY: 0,
    scrollTo() {},
    requestAnimationFrame() { return 0; },
    cancelAnimationFrame() {},
    addEventListener() {},
    removeEventListener() {},
    matchMedia() { return { matches: false, addEventListener() {}, removeEventListener() {} }; },
    getComputedStyle() { return { position: "static" }; },
    navigator: { clipboard: null },
    IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} },
    ImageData: class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } },
    Uint8ClampedArray,
    console
  };
  vm.createContext(context);
  vm.runInContext(program, context, { filename: "js/app.js" });
  context.__route(hash ? true : false);
  const main = document.getElementById("app");
  return {
    path: pathname,
    title: document.title,
    description: document.querySelector('meta[name="description"]')?.getAttribute("content") || "",
    canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") || "",
    main: main ? main.innerHTML : "",
    navOn: [...document.querySelectorAll(".top .l")].filter(link => link.classList.contains("on")).map(link => link.getAttribute("href")),
    companies: context.__companies(),
    tools: context.__tools(),
    navigated
  };
}

export function previewRoute(shellHtml, pathname, hash = "") {
  return render(shellHtml, pathname, hash);
}

export function prerenderPages(shellHtml = readFileSync(new URL("../index.html", import.meta.url), "utf8")) {
  const home = render(shellHtml, "/");
  const roles = ["secretary", "programmer", "foreign-trade"];
  const paths = [
    "/",
    "/companies",
    ...home.companies.map(name => "/companies/" + encodeURIComponent(name)),
    "/careers",
    ...roles.map(id => "/role/" + encodeURIComponent(id)),
    ...home.tools.map(id => "/tool/" + encodeURIComponent(id))
  ];
  return paths.map(path => {
    const page = path === "/" ? home : render(shellHtml, path);
    if (page.navigated) throw new Error(`${path} 在预渲染时试图跳转到 ${page.navigated}`);
    if (!page.main.trim()) throw new Error(`${path} 没有渲染出正文`);
    if (!page.title || !page.description || page.canonical !== "https://toai.work" + (path === "/" ? "/" : path)) {
      throw new Error(`${path} 的标题、描述或规范地址不完整：${page.title} | ${page.canonical}`);
    }
    if (page.main.includes("本站需要启用 JavaScript")) throw new Error(`${path} 仍只有 JavaScript 提示`);
    return { path: page.path, title: page.title, description: page.description, canonical: page.canonical, main: page.main, navOn: page.navOn };
  });
}
