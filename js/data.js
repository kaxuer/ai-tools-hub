// ===== 数据区：新增工具只需复制一条并修改 =====
// c 类别 | cn 中国大陆：1 可用 0 官方不开放 2 需自行确认 | f 有免费额度 | r 推荐排序(编辑主观) | st/pro 用 | 分隔
const C={chat:'对话',code:'编程',img:'绘图',vid:'视频',search:'搜索',translate:'翻译'};
const CN={1:['ok','大陆可用'],0:['no','大陆官方不开放'],2:['mid','大陆访问需自行确认']};
const T=[
{id:'chatgpt',n:'ChatGPT',co:'OpenAI',c:'chat',cn:0,f:1,r:5,u:'https://chatgpt.com',p:'免费版 + 付费订阅',d:'通用对话、写作、分析与编程助手',st:'打开官网并注册登录|描述任务，可上传文件或图片|继续追问，直到结果满意',q:'请把下面的会议记录整理成要点和待办事项：……',pro:'功能全面、生态成熟|多模态能力强',con:'中国大陆官方不开放'},
{id:'claude',n:'Claude',co:'Anthropic',c:'chat',cn:0,f:1,r:5,u:'https://claude.ai',p:'免费版 + 付费订阅',d:'擅长长文阅读、写作与代码',st:'访问官网并注册账号|上传文档或粘贴长文本|提出具体问题：总结、改写、找错',q:'请阅读这份文档，用 5 点总结核心观点，并指出可能的漏洞。',pro:'长文本理解好|写作与代码质量高',con:'中国大陆官方不开放'},
{id:'gemini',n:'Gemini',co:'Google',c:'chat',cn:0,f:1,r:4,u:'https://gemini.google.com',p:'免费版 + 付费订阅',d:'Google 的多模态助手，联动 Google 服务',st:'用 Google 账号登录|输入文字或上传图片提问|可将结果导出到 Google 文档',q:'根据这张图片，帮我写一段产品介绍文案。',pro:'与 Google 服务联动|多模态能力强',con:'中国大陆官方不开放'},
{id:'deepseek',n:'DeepSeek',co:'深度求索',c:'chat',cn:1,f:1,r:5,u:'https://chat.deepseek.com',p:'网页端免费，API 按量计费',d:'中文能力强，擅长推理、数学与代码',st:'打开官网用手机号或邮箱注册|遇到难题开启深度思考模式|需要最新信息时开启联网搜索',q:'请一步步推导这道题，并检查每一步是否正确。',pro:'中文与推理表现好|网页端可免费使用',con:'高峰期可能出现繁忙'},
{id:'kimi',n:'Kimi',co:'月之暗面',c:'chat',cn:1,f:1,r:4,u:'https://www.kimi.com',p:'可免费使用，部分功能付费',d:'擅长长文档阅读与联网搜索',st:'打开官网或 App，手机号登录|上传 PDF、Word 等长文件|让它总结、对比或提取数据',q:'对比这两份文件的主要差异，用表格列出来。',pro:'长文档处理方便|中文体验好',con:'高级功能需付费'},
{id:'doubao',n:'豆包',co:'字节跳动',c:'chat',cn:1,f:1,r:3,u:'https://www.doubao.com',p:'可免费使用',d:'日常问答、写作、绘图与语音交互',st:'下载 App 或打开网页版并登录|文字或语音都可以提问|试试 AI 绘图与翻译功能',q:'用通俗的话向小学生解释什么是光合作用。',pro:'上手简单|语音交互自然',con:'专业深度任务可搭配专用工具'},
{id:'jianying',n:'剪映',co:'字节跳动',c:'vid',cn:1,f:1,r:5,u:'https://www.capcut.cn',p:'基础功能可用，部分权益可能付费',d:'面向短视频创作的剪辑工具，可结合其当前版本提供的字幕、模板和智能剪辑功能使用',st:'从剪映官网或手机官方应用商店下载安装|用自己的账号登录并新建项目|导入一段短素材，试用当前版本提供的字幕和剪辑功能|检查字幕、节奏、音乐版权后导出',q:'剪辑前先写清目标：视频主题、目标观众、重点信息、期望时长和风格。把 AI 输出当作剪辑建议，逐项核对后再应用。',pro:'适合短视频剪辑工作流|可先用一条素材熟悉流程',con:'功能、平台支持和免费权益会随版本变化；自动发布能力需另行核实官方支持'},
{id:'cursor',n:'Cursor',co:'Anysphere',c:'code',cn:2,f:1,r:5,u:'https://cursor.com',p:'免费额度 + 付费订阅',d:'AI 代码编辑器，可在项目里对话并修改代码',st:'下载安装并登录|打开你的项目文件夹|用对话让它解释或修改代码',q:'给这个函数补充错误处理，并写出对应的测试。',pro:'能理解整个项目上下文|编辑与对话一体',con:'免费额度有限'},
{id:'copilot',n:'GitHub Copilot',co:'GitHub',c:'code',cn:2,f:1,r:4,u:'https://github.com/features/copilot',p:'有免费额度，另有付费订阅',d:'GitHub 官方 AI 编程助手，集成在编辑器中',st:'用 GitHub 账号开通 Copilot|在 VS Code 等编辑器安装插件|边写代码边接受补全，或打开对话提问',q:'为这段代码补充注释，并指出潜在的 bug。',pro:'与 GitHub 深度集成|支持多种编辑器',con:'复杂任务仍需人工检查'},
{id:'midjourney',n:'Midjourney',co:'Midjourney',c:'img',cn:0,f:0,r:4,u:'https://www.midjourney.com',p:'付费订阅',d:'以艺术感见长的 AI 绘图工具',st:'在官网登录并订阅|输入英文描述词生成图像|用变体和放大功能继续微调',q:'a neon-lit futuristic city at night, cinematic lighting, ultra detailed',pro:'画面艺术感强|风格多样',con:'需付费，中国大陆官方不开放'},
{id:'jimeng',n:'即梦 AI',co:'字节跳动',c:'img',cn:1,f:1,r:4,u:'https://jimeng.jianying.com',p:'有免费额度，另有付费',d:'字节旗下的 AI 绘图与视频创作平台',st:'访问官网或 App 并登录|输入中文描述生成图片|选中满意的图片继续生成视频',q:'一只穿宇航服的柴犬漂浮在星空中，赛博朋克风格。',pro:'中文描述友好|图像与视频一站式',con:'免费额度有限'},
{id:'kling',n:'可灵 AI',co:'快手',c:'vid',cn:1,f:1,r:4,u:'https://klingai.com',p:'有免费额度，另有付费',d:'AI 视频生成工具，支持文生视频与图生视频',st:'访问官网或 App 登录|输入描述或上传一张图片|选择时长，生成后下载',q:'镜头缓缓推进，雨夜霓虹街头，一个撑伞的人走过。',pro:'中文提示词友好|图生视频方便',con:'生成需要排队并消耗额度'},
{id:'runway',n:'Runway',co:'Runway',c:'vid',cn:2,f:1,r:3,u:'https://runwayml.com',p:'有免费额度，另有付费',d:'创作者常用的 AI 视频工具',st:'访问官网并注册|上传图片或输入文字描述|调整镜头与风格后生成',q:'a slow cinematic dolly shot through a foggy forest at dawn',pro:'创作控制项丰富|自带剪辑工具',con:'上手需要一定学习成本'},
{id:'perplexity',n:'Perplexity',co:'Perplexity AI',c:'search',cn:2,f:1,r:4,u:'https://www.perplexity.ai',p:'免费版 + 付费订阅',d:'带引用来源的 AI 搜索引擎',st:'打开官网直接提问|查看答案下方的引用来源|点击追问继续深入',q:'总结当前主流 AI 编程工具的差异，并附上来源。',pro:'答案附来源，便于核实|适合快速调研',con:'引用内容仍需自行核对'},
{id:'metaso',n:'秘塔 AI 搜索',co:'秘塔科技',c:'search',cn:1,f:1,r:4,u:'https://metaso.cn',p:'可免费使用，部分功能付费',d:'面向中文用户的 AI 搜索引擎，适合查资料',st:'打开官网输入问题|选择搜索范围与深度|查看结构化结果并继续追问',q:'帮我梳理“大模型应用落地”的研究脉络和关键文献。',pro:'中文资料覆盖好|结果结构清晰',con:'专业领域仍需交叉验证'},
{id:'deepl',n:'DeepL 翻译',co:'DeepL',c:'translate',cn:2,f:1,r:4,u:'https://www.deepl.com/translator',p:'免费功能与付费方案以官网为准',d:'多语言文本翻译工具，可用于翻译初稿和表达润色',st:'打开官方翻译页面或安装官方应用|选择源语言和目标语言|粘贴非敏感内容并核对术语、语气与数字',q:'请将以下内容翻译成自然、专业的{目标语言}。保留产品型号、数字和专有名词，不要添加原文没有的信息。\n文本：{待翻译内容}',pro:'适合多语言初稿翻译|便于快速比较表达',con:'地区支持、免费额度和数据处理方式以官网说明为准；重要商务文本需人工复核'}
];

// 独立详细教程页（对应 content/tutorials/ 下的文件名）：工具 id → 地址
const GUIDES={
  chatgpt:'/tutorials/chatgpt',
  claude:'/tutorials/claude',
  gemini:'/tutorials/gemini',
  deepseek:'/tutorials/deepseek',
  kimi:'/tutorials/kimi',
  doubao:'/tutorials/doubao',
  cursor:'/tutorials/cursor',
  copilot:'/tutorials/copilot',
  midjourney:'/tutorials/midjourney',
  jimeng:'/tutorials/jimeng',
  kling:'/tutorials/kling',
  runway:'/tutorials/runway',
  perplexity:'/tutorials/perplexity',
  jianying:'/tutorials/jianying',
  metaso:'/tutorials/metaso',
  deepl:'/tutorials/deepl'
};
