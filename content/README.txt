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
4. 在 js/data.js 的 GUIDES 里加一项，例如 kimi:'/tutorials/kimi'，工具页就会出现「详细教程」按钮
5. 在 js/app.js 的 tutorials() 里照 DeepSeek 那张卡片加一张入口卡片（可选）
6. Push 到 GitHub，Cloudflare 自动构建，教程页和 sitemap.xml 会自动生成
