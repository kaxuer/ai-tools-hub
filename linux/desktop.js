/** 云电脑桌面启动器目录。布局对齐原版 unkernel 桌面的分类，应用在本页启动。 */

export const DESKTOP_CATEGORIES = [
  { id: "favorites", title: "Favorites" },
  { id: "all", title: "All Applications" },
  { id: "system", title: "System" },
  { id: "ai", title: "AI" },
  { id: "tools", title: "Tools" },
  { id: "runtimes", title: "Runtimes" },
  { id: "servers", title: "Servers" },
  { id: "linux", title: "Linux" },
  { id: "browsers", title: "Browsers" },
  { id: "desktop", title: "Desktop" },
  { id: "games", title: "Games" },
  { id: "media", title: "Media" }
];

export const DESKTOP_APPS = [
  { id: "terminal", title: "Terminal", category: "system", favorite: true, kind: "page", page: "terminal", desc: "Debian 登录 shell" },
  { id: "settings", title: "Settings", category: "system", favorite: true, kind: "page", page: "settings", desc: "存储、网络与重置" },
  { id: "docs", title: "Docs", category: "system", favorite: true, kind: "page", page: "docs", desc: "常用命令与桌面说明" },
  { id: "system", title: "System", category: "system", kind: "page", page: "system", desc: "内核与发行版信息" },
  { id: "files", title: "Files", category: "linux", favorite: true, kind: "term", command: "ls -la ~", desc: "列出主目录" },
  { id: "htop", title: "htop", category: "linux", kind: "term", command: "htop", desc: "进程监视" },
  { id: "python", title: "Python", category: "runtimes", kind: "term", command: "python3", desc: "Python 交互环境" },
  { id: "node", title: "Node", category: "runtimes", kind: "term", command: "node", desc: "首次运行会安装 Node LTS" },
  { id: "foot", title: "Foot", category: "desktop", favorite: true, kind: "wayland", packages: ["foot", "fonts-dejavu-core"], command: "wland foot", desc: "Wayland 图形终端" },
  { id: "thunar", title: "Thunar", category: "desktop", kind: "wayland", packages: ["thunar", "dbus-daemon", "librsvg2-common"], command: "wland dbus-run-session -- thunar \"$HOME\"", desc: "图形文件管理器" },
  { id: "l3afpad", title: "L3afpad", category: "desktop", kind: "wayland", packages: ["l3afpad"], command: "wland l3afpad", desc: "图形文本编辑器" },
  { id: "galculator", title: "Galculator", category: "tools", kind: "wayland", packages: ["galculator"], command: "wland galculator", desc: "图形计算器" }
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
