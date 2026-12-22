/** 云电脑桌面启动器目录。布局对齐原版 unkernel 桌面的分类，应用在本页启动。 */

export const DESKTOP_CATEGORIES = [
  { id: "favorites", title: "Favorites", icon: "▦" },
  { id: "all", title: "All Applications", icon: "☰" },
  { id: "system", title: "System", icon: "⚙" },
  { id: "ai", title: "AI", icon: "☺" },
  { id: "tools", title: "Tools", icon: "⚒" },
  { id: "runtimes", title: "Runtimes", icon: "▷" },
  { id: "servers", title: "Servers", icon: "▤" },
  { id: "linux", title: "Linux", icon: "🐧" },
  { id: "browsers", title: "Browsers", icon: "◎" },
  { id: "desktop", title: "Desktop", icon: "▢" },
  { id: "games", title: "Games", icon: "▶" },
  { id: "media", title: "Media", icon: "▣" }
];

export const APP_ICONS = {
  terminal: "›_",
  settings: "⚙",
  docs: "▤",
  system: "ℹ",
  files: "📁",
  python: "🐍",
  "python-ai": "🐍",
  git: "⎇",
  nvim: "N",
  tmux: "▦",
  galculator: "÷",
  node: "⬢",
  perl: "P",
  nginx: "N",
  sqlite: "▣",
  postgres: "🐘",
  htop: "▥",
  mc: "▤",
  firefox: "🦊",
  chromium: "◉",
  foot: "›_",
  thunar: "📁",
  l3afpad: "✎",
  xpaint: "🖌",
  doom: "☠",
  puzzles: "◆",
  mpv: "▶",
  vlc: "▶"
};

export const DESKTOP_APPS = [
  { id: "terminal", title: "Terminal", category: "system", favorite: true, kind: "page", page: "terminal", desc: "Debian 登录 shell" },
  { id: "settings", title: "Settings", category: "system", favorite: true, kind: "page", page: "settings", desc: "存储、网络与重置" },
  { id: "docs", title: "Docs", category: "system", favorite: true, kind: "page", page: "docs", desc: "常用命令与桌面说明" },
  { id: "system", title: "System", category: "system", kind: "page", page: "system", desc: "内核与发行版信息" },
  { id: "python-ai", title: "Python", category: "ai", kind: "term", command: "python3", desc: "用 Python 跑本地脚本" },
  { id: "git", title: "Git", category: "tools", kind: "term", packages: ["git"], command: "git --version && git status", desc: "版本管理" },
  { id: "nvim", title: "Neovim", category: "tools", kind: "term", packages: ["neovim"], bin: "nvim", command: "nvim", desc: "终端编辑器" },
  { id: "tmux", title: "tmux", category: "tools", kind: "term", packages: ["tmux"], command: "tmux", desc: "终端复用" },
  { id: "galculator", title: "Galculator", category: "tools", kind: "wayland", packages: ["galculator"], command: "wland galculator", desc: "图形计算器" },
  { id: "python", title: "Python", category: "runtimes", favorite: true, kind: "term", command: "python3", desc: "Python 交互环境" },
  { id: "node", title: "Node", category: "runtimes", kind: "term", command: "node", desc: "首次运行会安装 Node LTS" },
  { id: "perl", title: "Perl", category: "runtimes", kind: "term", command: "perl -de 0", desc: "Perl 调试器" },
  { id: "nginx", title: "nginx", category: "servers", kind: "term", packages: ["nginx"], command: "sudo apt-get install -y nginx && nginx -v", desc: "安装并查看 nginx" },
  { id: "sqlite", title: "SQLite", category: "servers", kind: "term", packages: ["sqlite3"], command: "sqlite3", desc: "本地数据库" },
  { id: "postgres", title: "PostgreSQL", category: "servers", kind: "term", packages: ["postgresql"], command: "psql --version", desc: "安装 PostgreSQL 客户端" },
  { id: "files", title: "Files", category: "linux", favorite: true, kind: "term", command: "ls -la ~", desc: "列出主目录" },
  { id: "htop", title: "htop", category: "linux", kind: "term", packages: ["htop"], command: "htop", desc: "进程监视" },
  { id: "mc", title: "Midnight Commander", category: "linux", kind: "term", packages: ["mc"], command: "mc", desc: "双栏文件管理" },
  { id: "firefox", title: "Firefox", category: "browsers", kind: "wayland", packages: ["firefox-esr"], command: "wland firefox-esr", desc: "图形浏览器" },
  { id: "chromium", title: "Chromium", category: "browsers", kind: "wayland", packages: ["chromium"], command: "wland chromium --no-sandbox", desc: "图形浏览器" },
  { id: "foot", title: "Foot", category: "desktop", favorite: true, kind: "wayland", packages: ["foot", "fontconfig", "fonts-dejavu-core"], command: "wland foot -o font=\"DejaVu Sans Mono:pixelsize=14\"", desc: "Wayland 图形终端" },
  { id: "thunar", title: "Thunar", category: "desktop", kind: "wayland", packages: ["thunar", "dbus-daemon", "librsvg2-common"], command: "wland dbus-run-session -- thunar \"$HOME\"", desc: "图形文件管理器" },
  { id: "l3afpad", title: "L3afpad", category: "desktop", kind: "wayland", packages: ["l3afpad"], command: "wland l3afpad", desc: "图形文本编辑器" },
  { id: "xpaint", title: "XPaint", category: "desktop", kind: "wayland", packages: ["xpaint"], command: "wland xpaint", desc: "简易画图" },
  { id: "doom", title: "Doom", category: "games", kind: "wayland", packages: ["chocolate-doom", "doom-wad-shareware"], command: "wland chocolate-doom -iwad /usr/share/games/doom/doom1.wad", desc: "Chocolate Doom" },
  { id: "puzzles", title: "Puzzles", category: "games", kind: "wayland", packages: ["sgt-puzzles"], bin: "sgt-launcher", command: "wland sgt-launcher", desc: "Simon Tatham 谜题" },
  { id: "mpv", title: "mpv", category: "media", kind: "wayland", packages: ["mpv"], command: "wland mpv --idle", desc: "媒体播放器" },
  { id: "vlc", title: "VLC", category: "media", kind: "wayland", packages: ["vlc"], command: "wland vlc", desc: "媒体播放器" }
];

export function appsForCategory(categoryId) {
  if (categoryId === "favorites") return DESKTOP_APPS.filter((app) => app.favorite);
  if (categoryId === "all") return DESKTOP_APPS.slice();
  return DESKTOP_APPS.filter((app) => app.category === categoryId);
}

export function findApp(id) {
  return DESKTOP_APPS.find((app) => app.id === id) || null;
}

export function installCommand(app) {
  if (!app?.packages?.length) return "";
  return `sudo apt-get update && sudo apt-get install -y ${app.packages.join(" ")}`;
}

export function packagesReadyCommand(app) {
  const install = installCommand(app);
  if (!install) return "true";
  const checks = app.packages.map((pkg) => `dpkg -s ${pkg} >/dev/null 2>&1`).join(" && ");
  return `(${checks} || (${install}))`;
}
