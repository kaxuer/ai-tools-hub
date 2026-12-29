import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { prerenderPages, previewRoute } from "../scripts/prerender.mjs";

const shell = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const pages = prerenderPages(shell);
const byPath = new Map(pages.map(page => [page.path, page]));

test("indexable pages have unique titles, descriptions, and canonical URLs", () => {
  assert.equal(new Set(pages.map(page => page.title)).size, pages.length);
  assert.equal(new Set(pages.map(page => page.description)).size, pages.length);
  assert.equal(new Set(pages.map(page => page.canonical)).size, pages.length);
  for (const page of pages) {
    assert.equal(page.canonical, "https://toai.work" + (page.path === "/" ? "/" : page.path));
    assert.match(page.main, /\S/);
    assert.doesNotMatch(page.main, /本站需要启用 JavaScript/);
  }
});

test("tool library HTML lists tools and links to real URLs", () => {
  const home = byPath.get("/");
  assert.ok(home);
  for (const name of ["DeepSeek", "千问", "文心（百度）", "Grok Build", "NextChat", "big-AGI"]) {
    assert.ok(home.main.includes(name), name);
  }
  assert.match(home.main, /href="\/tool\/qwen"/);
  assert.match(home.main, /href="\/agents\/nextchat"/);
  assert.match(home.main, /href="\/agents\/big-agi"/);
  assert.match(home.main, /href="\/companies"/);
  assert.match(home.main, /href="\/careers"/);
  assert.match(home.main, /href="\/role\/secretary"/);
  assert.deepEqual(home.navOn, ["/"]);
});

test("company, career, and tool pages include Chinese content", () => {
  const companies = byPath.get("/companies");
  assert.match(companies.main, /月之暗面/);
  assert.match(companies.main, /href="\/companies\/%E6%9C%88%E4%B9%8B%E6%9A%97%E9%9D%A2"/);
  const moonshot = byPath.get("/companies/" + encodeURIComponent("月之暗面"));
  assert.match(moonshot.main, /Kimi/);
  assert.match(moonshot.main, /作用：/);
  assert.match(moonshot.main, /href="\/tool\/kimi"/);
  const careers = byPath.get("/careers");
  assert.match(careers.main, /文秘 \/ 行政/);
  assert.match(careers.main, /href="\/role\/programmer"/);
  const secretary = byPath.get("/role/secretary");
  assert.match(secretary.main, /请把以下会议笔记整理为会议纪要。/);
  assert.match(secretary.main, /href="\/tool\/deepseek"/);
  const qwen = byPath.get("/tool/qwen");
  assert.match(qwen.title, /千问/);
  assert.match(qwen.main, /阿里的 AI 助手/);
  assert.match(qwen.main, /该工具的详细教程请直接点击本站右下角（AI）高级助手索取该工具的教程/);
  assert.match(qwen.main, /href="\/companies\/%E9%98%BF%E9%87%8C%E5%B7%B4%E5%B7%B4"/);
  const deepseek = byPath.get("/tool/deepseek");
  assert.match(deepseek.main, /href="\/tutorials\/deepseek"/);
  const nextchat = byPath.get("/tool/nextchat");
  assert.match(nextchat.main, /href="\/agents\/nextchat"/);
  const bigagi = byPath.get("/tool/bigagi");
  assert.match(bigagi.main, /href="\/agents\/big-agi"/);
});

test("header keeps every original destination under grouped menus", () => {
  for (const href of ["/", "/companies", "/careers", "/#/pick", "/agents", "/#/start", "/#/tutorials", "/#/compare", "/#/member", "/#/account", "/#/auth/login"]) {
    assert.match(shell, new RegExp(`href="${href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`));
  }
  assert.match(shell, />找工具</);
  assert.match(shell, />学习</);
  assert.match(shell, />账号</);
  assert.match(shell, /data-nav-drop/);
});

test("old hash bookmarks redirect to real URLs, and account routes stay on the hash", () => {
  assert.equal(previewRoute(shell, "/", "#/tool/qwen").navigated, "/tool/qwen");
  assert.equal(previewRoute(shell, "/", "#/companies/" + encodeURIComponent("月之暗面")).navigated, "/companies/" + encodeURIComponent("月之暗面"));
  assert.equal(previewRoute(shell, "/tool/qwen", "#/careers").navigated, "/careers");
  const login = previewRoute(shell, "/", "#/auth/login");
  assert.equal(login.navigated, null);
  assert.match(login.main, /欢迎回来/);
  const start = previewRoute(shell, "/", "#/start");
  assert.equal(start.navigated, null);
  assert.match(start.main, /听说过 AI/);
});
