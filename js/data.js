// ===== 数据区：新增工具只需复制一条并修改 =====
// c 类别 | cn 中国大陆：1 可用 0 官方不开放 2 需自行确认 | f 有免费额度 | r 推荐排序(编辑主观) | st/pro 用 | 分隔
const C={chat:'对话',code:'编程',img:'绘图',vid:'视频',audio:'音频',office:'办公',search:'搜索',translate:'翻译',agent:'智能体与本地'};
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
{id:'deepl',n:'DeepL 翻译',co:'DeepL',c:'translate',cn:2,f:1,r:4,u:'https://www.deepl.com/translator',p:'免费功能与付费方案以官网为准',d:'多语言文本翻译工具，可用于翻译初稿和表达润色',st:'打开官方翻译页面或安装官方应用|选择源语言和目标语言|粘贴非敏感内容并核对术语、语气与数字',q:'请将以下内容翻译成自然、专业的{目标语言}。保留产品型号、数字和专有名词，不要添加原文没有的信息。\n文本：{待翻译内容}',pro:'适合多语言初稿翻译|便于快速比较表达',con:'地区支持、免费额度和数据处理方式以官网说明为准；重要商务文本需人工复核'},
{id:'qwen',n:'千问',co:'阿里巴巴',c:'chat',cn:1,f:1,r:4,u:'https://www.qianwen.com',p:'可免费使用，部分功能与模型以官网说明为准',d:'阿里的 AI 助手（前身是通义），支持对话、写作、学习辅导、AI PPT 和生图生视频',st:'打开官网或在应用商店搜索“千问”安装|直接提问，或上传文档、图片让它总结|需要做汇报时，试试对话里的 AI PPT 功能',q:'请把这份资料整理成 5 个要点，并给出一份 8 页的 PPT 大纲，每页写标题和 3 条要点。',pro:'功能覆盖面广：对话、办公、学习、生图|国内可直接使用',con:'名称和入口调整过（原“通义”），功能更新快，请以官网和 App 界面为准'},
{id:'yuanbao',n:'腾讯元宝',co:'腾讯',c:'chat',cn:1,f:1,r:3,u:'https://yuanbao.tencent.com',p:'可免费使用，部分功能以官网说明为准',d:'腾讯推出的 AI 助手，支持对话、写作和阅读文档',st:'打开官网或在应用商店搜索“腾讯元宝”|用微信或手机号等方式登录|提问或上传文档，让它总结和改写',q:'请阅读下面的文章，用三句话概括核心观点，并列出两个值得追问的问题。',pro:'国内可直接使用|上手门槛低',con:'可选模型和功能随版本变化，请以官网和 App 界面为准'},
{id:'ernie',n:'文心（百度）',co:'百度',c:'chat',cn:1,f:1,r:3,u:'https://ernie.baidu.com',p:'可免费使用，部分功能以官网说明为准',d:'百度的 AI 助手，前身是文心一言；2026 年 6 月起并入统一的百度文心网站，提供对话、AI PPT、深入研究等功能',st:'从百度官方入口进入文心网站并登录|用对话提问，或使用 AI PPT、深入研究等功能|需要保留旧记录的，请参考官方迁移公告',q:'请围绕下面的主题做一次深入研究，列出关键结论，并说明每条结论的来源。主题：……',pro:'依托百度搜索与生态|国内可直接使用',con:'文心一言旧网址的提问入口已关闭，请只从百度官方入口进入，小心仿冒网站'},
{id:'grok',n:'Grok',co:'xAI',c:'chat',cn:2,f:1,r:3,u:'https://grok.com',p:'有免费使用额度，部分功能需订阅，以官网为准',d:'xAI 推出的 AI 助手，可对话、分析图片和文件，并支持联网查询',st:'打开官网或安装应用并登录|提问，需要最新信息时使用联网功能|上传图片或文件让它分析',q:'请根据这张图表，用通俗的话说明趋势，并指出数据里可能被误读的地方。',pro:'可以获取较新的网络信息|支持图片和文件分析',con:'地区可用性和免费额度以官网为准；联网得到的信息仍需自行核实'},
{id:'mscopilot',n:'Microsoft Copilot',co:'微软',c:'chat',cn:2,f:1,r:3,u:'https://copilot.microsoft.com',p:'有免费使用方式，更多功能以官网和订阅说明为准',d:'微软的 AI 助手，可对话、写作和分析，并与 Windows、Edge 等微软产品结合',st:'打开官网，或在 Windows 和 Edge 里找到 Copilot 入口|用微软账号登录|直接提问，或让它帮你整理和改写文字',q:'请把下面的邮件改写得更简洁礼貌，保留所有关键信息和日期：……',pro:'与微软系产品结合方便|适合日常办公场景',con:'地区可用性、功能和免费额度以官网说明为准'},
{id:'trae',n:'Trae',co:'字节跳动',c:'code',cn:1,f:1,r:3,u:'https://www.trae.cn',p:'免费与付费方案以官网说明为准',d:'字节跳动推出的 AI 编程编辑器，可在项目里对话、补全和修改代码',st:'在官网下载并安装编辑器|登录后打开你的项目文件夹|用对话让它解释、修改代码，并自己检查结果',q:'请阅读这个项目的结构，说明各文件的作用；再帮我给登录功能补充错误提示，并说明改了哪些文件。',pro:'国内可直接下载使用|适合在整个项目里做修改',con:'版本和模型选择更新快，请以官网为准；改动务必自己检查再提交'},
{id:'claudecode',n:'Claude Code',co:'Anthropic',c:'code',cn:0,f:0,r:4,u:'https://docs.claude.com/en/docs/claude-code/overview',p:'需要付费订阅或 API 额度，以官网说明为准',d:'让 Claude 直接在你的项目里读代码、改文件、运行命令的编程助手，可在终端、桌面应用或编辑器中使用',st:'参考官方文档安装并登录|在项目文件夹里启动，用自然语言描述任务|查看它的改动和命令，确认无误再接受',q:'请阅读这个仓库，找出登录流程里可能的问题，先说明计划，再修改，并列出你运行过的测试。',pro:'能在整个项目范围内工作|适合重构和排查复杂问题',con:'免费版账号不能使用；中国大陆官方不开放；它会修改文件，请先用版本管理保存好当前代码'},
{id:'firefly',n:'Adobe Firefly',co:'Adobe',c:'img',cn:2,f:1,r:3,u:'https://firefly.adobe.com',p:'有免费额度，更多功能以官网订阅说明为准',d:'Adobe 的 AI 生图与图像编辑工具，可以和 Photoshop 等 Adobe 软件配合使用',st:'用 Adobe 账号登录官网|输入画面描述生成图片|在结果上继续做局部编辑或扩展',q:'一张干净明亮的产品海报背景，浅色桌面，柔和的自然光，留出左侧空白放文字，不要出现文字和标志。',pro:'适合与设计软件配合使用|编辑功能丰富',con:'地区可用性、额度和商用条款以官网说明为准'},
{id:'suno',n:'Suno',co:'Suno',c:'audio',cn:2,f:1,r:4,u:'https://suno.com',p:'有免费额度，更多功能需订阅，以官网为准',d:'AI 作曲工具，输入歌词或风格描述，就能生成带人声的歌曲',st:'打开官网并登录|输入歌词，或描述想要的风格和情绪|试听后调整描述，重新生成',q:'一首温暖的中文民谣，木吉他伴奏，节奏舒缓，主题是夏夜和老朋友，副歌好记。',pro:'创作门槛低|可以快速试多种风格',con:'生成内容的版权和商用规则以官网条款为准，发布前请自行确认'},
{id:'elevenlabs',n:'ElevenLabs',co:'ElevenLabs',c:'audio',cn:2,f:1,r:4,u:'https://elevenlabs.io',p:'有免费额度，更多功能需订阅，以官网为准',d:'AI 语音合成与配音工具，可以把文字转成自然的语音，支持多种语言',st:'打开官网并登录|粘贴文字，选择声音和语言|试听后调整语速和停顿，再导出',q:'请用沉稳亲切的语气朗读下面这段产品介绍，语速适中，在每个要点后稍作停顿：……',pro:'语音自然，适合旁白和课程配音|支持多语言',con:'使用他人声音必须取得授权，请遵守法律和平台规则'},
{id:'notebooklm',n:'NotebookLM',co:'Google',c:'office',cn:0,f:1,r:4,u:'https://notebooklm.google.com',p:'有免费使用方式，更多功能以官网说明为准',d:'Google 的资料助手：上传你自己的文档或链接，它会基于这些资料回答问题，并生成摘要和音频讲解',st:'用 Google 账号登录官网|新建笔记本，上传文档或添加链接|针对资料提问，并要求它标出依据',q:'只根据我上传的资料回答：这些文档的共同结论是什么？资料里没有提到的，请直接说没有。',pro:'回答基于你自己的资料，便于核对|适合读论文和长文档',con:'中国大陆官方不开放；上传前请确认资料不涉及保密内容'},
{id:'gamma',n:'Gamma',co:'Gamma',c:'office',cn:2,f:1,r:3,u:'https://gamma.app',p:'有免费额度，更多功能需订阅，以官网为准',d:'AI 制作演示文稿、文档和网页的工具，输入主题或大纲就能生成排好版的页面',st:'打开官网并登录|输入主题，或粘贴大纲让它生成|逐页检查内容，修改后导出或分享',q:'请为“团队季度复盘”生成 8 页演示文稿：目标回顾、数据、问题、经验、下季度计划，每页不超过 4 条要点。',pro:'出稿快，排版省心|适合做初稿',con:'生成的内容和数据需要自己逐页核对；导出与分享功能以官网为准'},
{id:'canva',n:'Canva',co:'Canva',c:'office',cn:2,f:1,r:4,u:'https://www.canva.com',p:'有免费方案，更多功能需订阅，以官网为准',d:'在线设计工具，里面的 AI 功能可以辅助生成图片和文案，并排版海报和演示文稿',st:'打开官网并登录|选择海报、PPT 或社交图片模板|用 AI 功能生成内容，再调整排版和配色',q:'帮我做一张读书分享会的海报：标题“一起读书”，时间地点留空位，风格简洁温暖。',pro:'模板多，适合没有设计基础的人|可在线协作',con:'AI 功能的额度与可用范围以官网说明为准；商用素材请留意授权'},
{id:'coze',n:'扣子 Coze',co:'字节跳动',c:'agent',cn:1,f:1,r:3,u:'https://www.coze.cn',p:'免费与付费方案以官网说明为准',d:'字节跳动的智能体搭建平台，不写代码也能做自己的聊天机器人和自动化工作流',st:'打开官网并登录|创建一个智能体，写清楚它的角色和规则|添加需要的插件或知识库，在预览里反复测试',q:'你是一名“新手 AI 学习助手”。只回答与 AI 入门有关的问题，用通俗的话回答，每次最后给出一个小练习。',pro:'上手门槛低，适合做第一个智能体|国内可直接使用',con:'复杂流程需要花时间调试；对外发布前要测试各种提问并检查回答是否可靠'},
{id:'ollama',n:'Ollama',co:'Ollama',c:'agent',cn:2,f:1,r:3,u:'https://ollama.com',p:'软件免费，模型的使用条款以各模型说明为准',d:'在自己电脑上运行开源大模型的工具，数据留在本机，不依赖在线服务',st:'到官网下载安装|在命令行或客户端里选择并下载一个模型|在本机直接对话，或让其他软件连接它',q:'请用简单的话解释什么是提示词，并给我 3 个可以立刻练习的例子。',pro:'数据留在本机，便于处理敏感内容|可离线使用',con:'需要较好的电脑配置，效果取决于所选模型；下载模型需要较大空间和流量'},
// 以下 9 款原只出现在按公司浏览。added 表示后来补进工具库。
// cn / f / freeNote 只保留 2026-12-15 已核对的官方信息；没有核对的字段不写，页面上不标注。
{id:'codex',n:'Codex',co:'OpenAI',c:'code',added:1,u:'https://openai.com/codex/',d:'OpenAI 的 AI 编程助手，可处理修 bug、重构、开发新功能等工程任务，支持多个智能体并行工作，也能自动审查代码改动；包含在 ChatGPT 套餐中'},
{id:'antigravity',n:'Google Antigravity',co:'Google',c:'code',added:1,u:'https://antigravity.google/',d:'Google 的智能体开发平台，提供桌面应用、命令行和 AI 编程 IDE，可让多个编程智能体并行工作'},
{id:'flow',n:'Flow',co:'Google',c:'vid',added:1,f:1,u:'https://labs.google/flow',d:'Google 的 AI 影片制作工具，基于 Veo 等模型，用文字描述生成和制作电影感的视频片段与场景'},
{id:'kimicode',n:'Kimi Code',co:'月之暗面',c:'code',added:1,cn:1,f:0,u:'https://www.kimi.com/code/docs/',d:'面向开发者的编程助手套件，用于写代码、维护代码库，可在命令行（CLI）或 VS Code 插件中使用'},
{id:'kimiwork',n:'Kimi Work',co:'月之暗面',c:'agent',added:1,cn:1,f:1,u:'https://www.kimi.com/products/kimi-work',d:'面向知识工作者的本地桌面智能体（Mac / Windows），可处理电脑本地文件、跨桌面应用自动化、完成长任务'},
{id:'kimiclaw',n:'Kimi Claw',co:'月之暗面',c:'agent',added:1,cn:1,freeNote:'云端需会员，插件关联可免费',u:'https://www.kimi.com/bot',d:'零部署的云端自动化平台，可 7×24 常驻云端运行，并能接入飞书、微信等平台做机器人'},
{id:'qoder',n:'Qoder CN',co:'阿里巴巴',c:'code',added:1,cn:1,f:1,old:'通义灵码',u:'https://qoder.cn/',d:'阿里云的智能编码助手，提供代码补全、智能问答、多文件修改和编程智能体，支持 IDE 及 VS Code、JetBrains 等插件'},
{id:'ima',n:'ima',co:'腾讯',c:'office',added:1,cn:1,u:'https://ima.qq.com',d:'腾讯的 AI 知识管家：以个人或团队知识库为基础，导入文件、网页、音频等资料后，可基于知识库问答并溯源原文，辅助阅读和写作'},
{id:'grokbuild',n:'Grok Build',co:'xAI',c:'code',added:1,u:'https://grok.com/product/build',d:'xAI 的自主 AI 编程智能体平台，供工程团队把编码任务交给智能体处理'},
{id:'nextchat',n:'NextChat',co:'NextChat',c:'agent',added:1,u:'https://github.com/ChatGPTNextWeb/NextChat',local:'/agents/nextchat',p:'软件开源免费；真正对话需自备模型 API 密钥',d:'开源对话前端。可在本站选择 DeepSeek、OpenAI、Kimi、千问等大模型。完整上游项目需单独部署，本站提供可直接打开的中文界面',st:'打开本站 NextChat 页面|选择模型服务商和大模型|没有密钥时可先看演示；真正对话时填写你自己的 API 密钥',q:'请用条目列出学习提示词的三个练习，并说明每一步要检查什么。',pro:'可自选多家大模型|密钥留在访客浏览器，不使用本站助手额度',con:'完整 NextChat 应用不能直接跑在本站 Worker 上；这里接入的是可在本站使用的对话界面'},
{id:'bigagi',n:'big-AGI',co:'big-AGI',c:'agent',added:1,u:'https://github.com/enricoros/big-AGI',local:'/agents/big-agi',p:'软件开源免费；真正对话需自备模型 API 密钥',d:'开源多智能体工作台。可切换大模型，并用 Beam 同时比较两个模型的回答。完整上游项目需单独部署，本站提供可直接打开的中文界面',st:'打开本站 big-AGI 页面|选择主模型和对比模型|需要时填写角色说明，再用发送或 Beam 对比',q:'请从学习者和上班族两个角度，比较先学提示词还是先学工作流。',pro:'支持中途换模型|Beam 可并排比较两个模型',con:'完整 big-AGI 应用不能直接跑在本站 Worker 上；Beam 会按你自己的 API 账户计两次调用'}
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

// 工具库里已有产品的曾用名，只在按公司浏览时标出
const FORMER={
  gemini:'Bard',
  qwen:'通义（通义千问）',
  ernie:'文心一言（中间曾用名文小言）',
  mscopilot:'Bing Chat（必应聊天）'
};
// 公司所在地在中国大陆。按公司浏览用来区分国内 / 海外，不表示产品是否能在大陆打开。
const DOMESTIC=new Set(['深度求索','月之暗面','字节跳动','快手','秘塔科技','阿里巴巴','腾讯','百度']);
