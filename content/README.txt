如何新增一篇工具教程
1. 复制 content/tutorials/deepseek.md，改名为新工具的英文小写名，例如 kimi.md
2. 改文件开头 --- 之间的信息：title 标题、desc 简介、minutes 阅读分钟、tool 工具 id（与 js/data.js 里的 id 一致）、toolname 工具显示名、next 下一篇的文件名（不带 .md，可留空）、updated 最后核对日期、outcomes 学完能做到的事（每行以 "- " 开头）
3. 正文写法
   ## [新手] 标题      新手小节（只有新手模式和全部模式能看到）
   ## [进阶] 标题      进阶小节
   ## 标题             通用小节
   普通段落直接写；列表用 "- " 或 "1. "；**加粗**；`代码`；[文字](https://链接)
   >p 提示词内容         可点击复制的提示词框（用 ¶ 表示换行）
   >bad 反面例子 / >good 正面例子   连续写两行会并排显示
   >tip 提示            高亮提示框
   >do 练习内容          带勾选框的动手练习（勾选状态保存在访客本机）
   >ck 自测项           自测清单
4. 在 js/data.js 的 GUIDES 里加一项，例如 kimi:'/tutorials/kimi'；工具页和「场景教程」入口会自动显示该教程
5. 如需补充该工具的插件与搭配建议，在 content/plugins.json 添加同 ID 条目：free 恰好 3 项、paid 恰好 2 项；没有原生插件生态时，明确标注为独立搭配工具
6. 不需要再手动修改 js/app.js 的教程入口卡片。Push 到 GitHub 后，Cloudflare 自动构建教程页和 sitemap.xml
7. Agent Skills 推荐维护在对应教程 Markdown 中；标注 Skills.sh 安装量榜单日期，并说明非原生兼容的工具（如 Midjourney）只能通过其他兼容 Agent 辅助，不能称为原生 Skills
8. 独立实战案例维护在 content/cases.json。每个 tool id 必须对应一个案例；jianying、jimeng、kling、runway 各对应两个。每个案例填写 slug、tool、title、summary、scenario、goal、materials、steps、review 和 deliverable；steps 中可提供 prompt。构建脚本会生成 /cases/<slug> 页面、把案例卡片加入对应工具教程，并更新 sitemap.xml
9. 视频发布案例只讲各平台官方工具当前提供的发布或排期流程；如账号不支持定时/批量上传，就逐条人工发布。不要承诺通用自动发布，也不要使用非官方脚本、代登录或绕过平台限制
