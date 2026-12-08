# AI/HUB Grok Chat Bot 使用说明

## 文件说明
- `chat.css`  → 放到项目的 `css/chat.css`
- `chat.js`   → 放到项目的 `js/chat.js`
- `worker-chat.js` → 参考实现，把逻辑整合进你现有的 Cloudflare Worker

## 前端接入（index.html）

在 `</body>` 前加入：

```html
<link rel="stylesheet" href="css/chat.css">
<script src="js/chat.js"></script>
```

## 后端配置

1. 在 Cloudflare Workers → Settings → Variables and Secrets 添加：
   - 名称：`XAI_API_KEY`
   - 类型：Secret
   - 值：你的 xAI API Key（从 console.x.ai 获取）

2. 在你的 Worker 里增加 `/api/chat` 路由。
   如果使用 Pages Functions，可以新建 `functions/api/chat.js`，把 `worker-chat.js` 的内容贴进去并调整导出方式。

3. 重新部署 Worker。

## 测试
打开网站，右下角应出现黑色圆形 “AI” 按钮。
点击后弹出聊天窗口，发一条消息测试。

## 可选优化
- 把 `model` 改成 `grok-3` 或 `grok-4`（根据你账号可用模型）
- 在 system prompt 里加入更多网站具体工具说明
- 增加登录用户识别（把用户名带进上下文）
