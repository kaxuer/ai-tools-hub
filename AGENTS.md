# 给 AI 助手

这个仓库是 AI/HUB（规范地址 <https://toai.work>。`www.toai.work` 和原来的 <https://ai.zezhi.work> 都会跳到同一路径，不要移除旧主机名）。开始任何修改之前，请先完整阅读：

1. [`docs/协作说明.md`](docs/协作说明.md)：项目结构、部署方式、安全红线、检查清单
2. [`content/README.txt`](content/README.txt)：教程和案例的写法与校验规则

最重要的五条：

- 产品功能、价格、版本先查官方来源，不凭记忆写，并填写核对日期。
- 密钥不进仓库，不写进前端，也不要让用户在聊天里发密钥。
- 不要整文件覆盖他人刚改过的内容，先拉取最新、对比差异。
- 改动后运行 `npm run build`，并说明哪些验证过、哪些没验证。
- 不提交 `.wrangler/`、`dist/`、`.dev.vars`。
