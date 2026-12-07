---
title: Gemini 完整上手指南：多模态提问与 Google 工作流
desc: 学习用清晰提示词处理文字、图片或文件（若账户支持），在使用 Google 服务联动前核对权限，并验证答案和保护个人资料。
minutes: 8
tool: gemini
toolname: Gemini
next: deepseek
updated: 2026-12-07
outcomes:
- 能为 Gemini 提供明确任务、背景和结果格式
- 能对文字、图片和文件结果做针对性核验
- 能在连接 Google 服务或共享资料前检查权限与数据范围
---

## [新手] 从官方入口开始

从 [Gemini 官网](https://gemini.google.com) 或官方应用商店进入。服务是否支持所在地区、账号要求、模型、额度及 Google 服务联动范围会变化，请以 Google 当前说明和实际账户界面为准。

先用公开、非敏感的问题试用文字对话。熟悉当前可用的输入方式和设置后，再尝试图片、文件或其他工具；不要因为界面出现入口，就假设每个账户都能使用相同功能。

## [新手] 写出完整请求

说明你要完成什么、谁会使用结果、可以依据哪些材料、有哪些限制，以及希望用什么格式呈现。涉及 Google 文档或表格时，先确认内容来源和编辑权限。

>bad 帮我分析这张图。
>good 请描述这张图片中能直接观察到的物体、文字和空间关系，并用项目符号列出。看不清的部分写“无法辨认”；不要推测人物身份、拍摄地点或图片之外的背景。

>p 任务：【想完成什么】。¶背景和读者：【说明】。¶依据：【粘贴文字或说明已上传文件】。¶限制：【范围、语气、字数】。¶输出：【表格/步骤/要点】。¶请把材料事实与推断分开；未知信息标注“待确认”。

## [新手] 图片和文件要逐项核对

如果账户当前支持图片或文件输入，提问时聚焦一个明确目标，例如提取图中文字、比较两个版本或总结某个章节。复杂图表、扫描文件、低分辨率截图可能识别错误；将关键数字和结论回到原文件确认。

>do 上传一张自己有权使用、没有隐私信息的图片，要求 Gemini 只提取可见文字。逐字对照图片，记录错字、漏字或模型添加的内容。

## [进阶] Google 服务联动前看清权限

如果当前界面可以连接 Google 服务、文件或扩展，连接前查看会读取哪些内容、需要什么权限、如何撤销访问。只授权当前任务所必需的范围。共享文档时检查收件人、链接访问权限和是否包含内部信息。

让模型起草内容而不是直接执行敏感操作。发送邮件、编辑共享文件、删除内容或更改权限之前，亲自检查最终内容和目标对象。

## [进阶] 联网研究和事实核查

如果当前版本提供搜索能力，可用它收集近期信息，但要求给出来源和日期，再逐条打开来源核对。搜索摘要可能忽略限制条件；政策、价格和产品信息优先查发布方的一手页面。

>p 请研究【主题】并回答【具体问题】。¶每项结论附上可打开的来源链接和发布日期。¶区分来源原文、归纳和推断；若来源互相矛盾，请分别说明。¶列出仍需人工核实的事实，不要把没有证据的内容写成确定结论。

## [新手] 隐私、账户与地区支持

- 不上传密码、验证码、身份证件、客户资料或未公开工作文件。
- 检查个人 Google 账户与组织账户的不同管理和数据规则。
- 文件或服务联动完成后，按需要撤销不再使用的授权。
- 只通过官方支持的方式和地区使用服务。

## [进阶] 8 个高安装量 Agent Skills

以下按 [Skills.sh 的 Anthropic Skills 安装量榜单](https://skills.sh/anthropics/skills) 选取，截至 2026-12-07；这是第三方安装统计，不是 Gemini 用户的实际使用量排名。Agent Skills 可用于支持该开放标准的客户端；目前 [Gemini CLI](https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/skills.md) 支持 Skills，不能据此推断 Gemini 网页或手机应用也能加载。请先确认使用的是兼容客户端。

1. [frontend-design](https://skills.sh/anthropics/skills/frontend-design)（约 120 万次安装）：创建有明确视觉方向的前端界面。
2. [skill-creator](https://skills.sh/anthropics/skills/skill-creator)（约 45.36 万次）：将重复任务整理成可复用的 Skill。
3. [pptx](https://skills.sh/anthropics/skills/pptx)（约 27.26 万次）：生成和编辑 PowerPoint 演示文稿。
4. [pdf](https://skills.sh/anthropics/skills/pdf)（约 24.6 万次）：提取、整理和处理 PDF 内容。
5. [docx](https://skills.sh/anthropics/skills/docx)（约 23.37 万次）：创建、编辑和检查 Word 文档。
6. [webapp-testing](https://skills.sh/anthropics/skills/webapp-testing)（约 22.54 万次）：按步骤测试网页应用并整理发现的问题。
7. [xlsx](https://skills.sh/anthropics/skills/xlsx)（约 21.35 万次）：创建、读取和分析 Excel 工作簿。
8. [mcp-builder](https://skills.sh/anthropics/skills/mcp-builder)（约 15.38 万次）：辅助设计和构建 MCP 服务。

安装前先阅读 Skill 的说明、脚本和权限需求；只从可信来源获取，并在自己的兼容客户端中测试。

## 自测清单

>ck 我明确了 Gemini 应依据哪些材料回答
>ck 我对图片或文件结果做过原文核验
>ck 我在连接 Google 服务前检查了权限和共享范围
