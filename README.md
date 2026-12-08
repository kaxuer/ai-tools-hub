# AI/HUB

面向亚洲学习者的 AI 工具索引与中文学习指南。前端为单页应用，动态账号功能使用 Cloudflare Workers、D1、Better Auth 和 Resend。

## 本地预览

安装依赖后运行 `npm run dev`，可在本地预览前端和 Worker API。`npm run build` 将 `index.html` 输出到静态资源目录 `dist`。应用包含工具搜索与分类、工具详情、横向对比、按需求推荐、新手完整入门路径、按职业编写的工作流指南、场景教程和会员介绍。

## Cloudflare 动态功能配置

1. 在 Cloudflare 创建 D1 数据库，并将生成的数据库 ID 填入 `wrangler.toml`。当前数据库名称为 `ai-tools-hub-db`。
2. 运行 `npm run db:apply:local` 创建本地开发数据库表；部署前运行 `npm run db:apply:remote` 将 migration 应用到 Cloudflare D1。
3. 在 Cloudflare Worker 的 Production 环境中添加两个 Secrets：`BETTER_AUTH_SECRET`（至少 32 字节随机密钥）和 `RESEND_API_KEY`。非敏感变量 `BETTER_AUTH_URL` 与 `EMAIL_FROM` 已在 `wrangler.toml` 中配置，避免部署时和仪表板变量不同步。
4. 可使用 `npm run deploy` 从本地部署；如果使用 Workers Builds 连接 GitHub，构建命令设为 `npm run build`，部署命令设为 `npx wrangler deploy`。

本地开发时复制 `.dev.vars.example` 为 `.dev.vars` 并填入本地配置；不要提交 `.dev.vars` 或把密钥发到聊天中。Resend 必须先验证发件域名，否则注册验证邮件和密码重置邮件无法投递。D1 绑定名 `DB` 与 Worker 静态资源绑定 `ASSETS` 已在 `wrangler.toml` 配置。

## 内容与功能状态

- 工具目录维护在 `js/data.js`；详细教程维护在 `content/tutorials/`；插件与搭配推荐维护在 `content/plugins.json`，由构建脚本生成教程页。
- 新手入口包含从明确需求、选择工具、注册安装到练习和复盘的步骤；职业指南目前涵盖文秘、程序员、外贸工作者和抖音短视频创作者。
- 外贸指南提供翻译、公开来源调研、产品资料整理和客户跟进的 AI 辅助流程，并要求人工核验交易与合规信息。
- 账号功能通过邮箱密码注册并发送激活链接、邮箱密码登录、邮箱验证码重置密码、昵称管理和课程完成进度保存；需要完成 Cloudflare D1 与 Resend 配置后才能使用。
- 工具教程对未登录访客仅展示约 55% 正文预览，登录后可阅读完整内容；这是前端注册引导，不是内容加密或付费权限控制，页面源码仍包含完整教程。
- 每个工具教程均链接至少一个独立实战案例；剪映、即梦、可灵和 Runway 另有系列视频制作与官方发布流程案例。批量排期/上传能力因平台和账号而异，案例不依赖非官方自动化。
- 会员区展示规划中的进阶课程；付费和课程权限尚未开放。当前不接入手机/微信登录，也不提供网络中转或访问限制绕过服务。
- 服务价格、地区支持、工具功能和平台发布能力可能变化，请以各服务商官方说明为准。教程不承诺自动发布；仅建议通过平台或工具明确支持的官方授权方式操作。本站不提供网络中转或访问限制绕过服务。

## 账号注册与邮件排查

部署后先运行 `npm run doctor`（默认检查 `https://ai.zezhi.work`），它会通过 `/api/health` 告诉你缺少哪些 Secrets、数据库表是否已创建。常见现象与处理：

| 现象 | 常见原因 | 处理 |
| --- | --- | --- |
| 登录或注册提示“账号服务尚未配置完成” | `/api/health` 和 `npm run doctor` 会列出缺少的配置项 | 在 Cloudflare Worker 的 Variables and Secrets 中补齐 health 检查列出的 Secret 或变量，然后重新运行 `npm run doctor` 确认就绪并重新测试 |
| 提示“账号服务暂不可用” | D1 里没有数据表 | 运行 `npm run db:apply:remote` |
| 提示“请求来源不受信任” | 不是通过 `https://ai.zezhi.work` 访问 | 用正式域名访问，不要用 workers.dev 预览地址或 http |
| 页面显示已发送但收不到邮件 | Resend 拒绝发送（域名未验证、Key 无效、发件地址与已验证域名不一致） | 在 Cloudflare Logs 里查找 `Resend rejected the email`，按其中的原因处理；同时检查垃圾箱 |
| 提示“操作太频繁” | 触发限流：密码重置验证码每分钟 2 次，注册每小时 5 次，登录每分钟 5 次 | 等待后再试；调试时可运行 `npx wrangler d1 execute ai-tools-hub-db --remote --command "DELETE FROM rateLimit"` 清空限流记录 |

## 项目文件结构

```
index.html                 页面外壳与导航
css/                       全站样式
js/data.js                 工具目录、分类和教程入口
js/app.js                  单页路由、页面渲染与账号交互
js/article.js              教程页交互与学习进度
content/tutorials/         工具教程源文件（Markdown）
content/plugins.json       教程页中的插件与搭配推荐
src/worker.js              Cloudflare Worker 入口与 API 路由
src/auth.js                Better Auth、激活邮件、重置验证码与限流配置
functions/api/             Worker 调用的 API 处理模块
migrations/                D1 数据库迁移
scripts/build.mjs          生成 dist/ 首页、教程页、站点地图和资源指纹
scripts/doctor.mjs         检查线上或本地账号服务配置
wrangler.toml              Worker、静态资源与 D1 配置
```

`npm run build` 会重建 `dist/`。部署到 Cloudflare Workers 时，Worker 入口为 `src/worker.js`，静态资源由 `dist/` 提供；若使用 Workers Builds，构建命令设为 `npm run build`，部署命令设为 `npx wrangler deploy`。
