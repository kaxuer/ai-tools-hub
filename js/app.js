// ===== 页面逻辑 =====
const $=s=>document.querySelector(s),A=$('#app'),pad=n=>String(n+1).padStart(2,'0');
let cat='all',kw='',cmp=['deepseek','claude'],raf;
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dot=t=>(t.cn==null||!CN[t.cn])?'':`<i class="dt d${t.cn}"></i>${CN[t.cn][1]}`;
const lis=s=>s.split('|').map(x=>`<li>${x}</li>`).join('');
const row=(t,x)=>`<a class="rw" href="/tool/${t.id}"><span class="mono">${pad(T.indexOf(t))}</span><span><b>${t.n}</b><small>${x||t.d}</small></span><span class="mono c">${C[t.c]}</span><span class="mono s">${dot(t)}</span><span>→</span></a>`;
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.08});
const reveal=()=>document.querySelectorAll('.rw:not(.in)').forEach(e=>io.observe(e));

function home(){
  A.innerHTML=`<section class="hero"><canvas id="dz"></canvas>
  <span class="eyebrow" style="position:relative;color:var(--accent)">AI TOOLKIT FOR ASIA · 学会用好每一个工具</span>
  <h1><span class="ln"><span>把 AI，</span></span><span class="ln"><span>变成你的能力。</span></span></h1>
  <div class="meta"><p>从选对工具到真正会用。清晰教程、真实场景与地区可用性说明，帮你把 AI 稳定用进学习与工作。</p>
  <div><a class="btn" href="/#tools">探索工具库 ↓</a><a class="btn" href="/#/start">新手完整路径 →</a></div></div>
  <div class="meta"><span class="mono">${T.length} 款精选工具 · ${Object.keys(C).length} 个实用分类</span><span class="mono">持续更新 · 中文指南</span></div></section>
  <div class="feature-grid">
    <a class="feature primary" href="/#/start"><span class="eyebrow">01 / START</span><strong>零基础也能开始</strong><p>从需求出发，循序渐进掌握 AI 的正确用法。</p></a>
    <a class="feature" href="/#/compare"><span class="eyebrow">02 / COMPARE</span><strong>先比较，再选择 ↗</strong><p>对比价格、用途、免费额度与地区可用信息。</p></a>
    <a class="feature" href="/#/tutorials"><span class="eyebrow">03 / REAL WORKFLOW</span><strong>跟着场景做一遍 ↗</strong><p>从素材到成片，拆解真实创作工作流。</p></a>
  </div>
  <section class="sec"><div class="intro"><div><span class="eyebrow">AI FOR YOUR WORK</span><h2>先从你的职业开始</h2></div><a class="l" href="/careers">查看全部职业指南 →</a></div>
    <div class="tutorial-grid">
      <a class="tutorial-card" href="/role/secretary"><span class="eyebrow">文秘 / 行政</span><h3>少花时间整理，多留时间判断</h3><p>会议纪要、邮件草稿、周报和资料整理的 AI 工作流。</p><span class="tag">看文秘工具与流程 →</span></a>
      <a class="tutorial-card" href="/role/programmer"><span class="eyebrow">程序员 / 开发者</span><h3>让 AI 协助写代码，不替你负责</h3><p>从 IDE 助手选择、拆任务，到测试、代码审查和安全检查。</p><span class="tag">看开发者工具与流程 →</span></a>
      <a class="tutorial-card" href="/role/foreign-trade"><span class="eyebrow">外贸 / 跨境业务</span><h3>把 AI 用在交易流程的每一环</h3><p>市场调研、产品资料、多语言沟通、跟进与报价复核。</p><span class="tag">看外贸工具与流程 →</span></a>
    </div>
  </section>
  <section class="sec"><div class="intro"><div><span class="eyebrow">LEARN BY DOING</span><h2>不只告诉你有什么，<br>也带你做出结果。</h2></div></div>
    <a class="tutorial-card" href="/#/tutorial/creator"><span class="eyebrow">CREATOR WORKFLOW · 单条视频试跑</span><h3>我是抖音创作者，怎么让 AI 帮我剪视频？</h3><p>从挑选工具、注册安装、准备素材，到 AI 辅助剪辑、人工审核和发布，按步骤跑通第一条视频。</p><span class="tag">打开完整教程 →</span></a>
  </section>
  <section class="sec" id="agents"><div class="intro"><div><span class="eyebrow">OPEN SOURCE AGENTS</span><h2>在本站试用开源智能体</h2></div><a class="l" href="/agents">查看全部 →</a></div>
    <div class="tutorial-grid">
      <a class="tutorial-card" href="/agents/nextchat"><span class="eyebrow">NextChat · MIT</span><h3>自选大模型来对话</h3><p>接入开源项目 NextChat 的用法：切换 DeepSeek、OpenAI、Kimi、千问等模型。真正对话需要你自己的 API 密钥。</p><span class="tag">打开 NextChat →</span></a>
      <a class="tutorial-card" href="/agents/big-agi"><span class="eyebrow">big-AGI · MIT</span><h3>换模型，或并排比较</h3><p>接入开源项目 big-AGI 的用法：设置角色、切换模型，或用 Beam 同时比较两个模型。</p><span class="tag">打开 big-AGI →</span></a>
    </div>
  </section>
  <section class="sec" id="tools"><div class="intro"><div><span class="eyebrow">THE TOOL DIRECTORY</span><h2>找到适合你的工具</h2></div><a class="l" href="/#/pick">不知道选什么？帮我推荐 →</a></div>
  ${browseTabs('use')}
  <div class="bar"><div class="cats" id="cats"></div><input id="q" aria-label="搜索 AI 工具" placeholder="搜索工具、厂商或用途…" value="${esc(kw)}"></div><div id="ix"></div></section>
  <section class="band"><div><span class="eyebrow">LEARN WITH AI/HUB</span><h2>不只是收藏工具，<br>更要学会用它。</h2><p>以场景为线索，逐步建立提示词、工作流和判断结果的能力。高级内容围绕官方工具与合规使用方式设计。</p></div><a class="btn" href="/#/tutorials">浏览场景教程 →</a></section>`;
  $('#q').oninput=e=>{kw=e.target.value.trim().toLowerCase();list()};
  list(); raf=requestAnimationFrame(dither);
}
function list(){
  $('#cats').innerHTML=[['all','全部'],...Object.entries(C)].map(([k,v])=>`<button class="${cat===k?'on':''}" data-c="${k}">${v}</button>`).join('');
  const l=T.filter(t=>(cat==='all'||t.c===cat)&&(!kw||(t.n+t.co+t.d).toLowerCase().includes(kw)));
  $('#ix').innerHTML=l.length?l.map(t=>row(t)).join(''):'<div class="empty-state"><strong>没有找到相关工具</strong>试试换个关键词，或切换分类查看全部工具。</div>';
  reveal();
}
function start(){
  A.innerHTML=`<section class="pg"><span class="eyebrow">START HERE / 新手完整路径</span>
  <h1 class="big">从“听说过 AI”，<br>到自己做成一件事。</h1>
  <p class="lead">先明确要解决的问题，再选工具、注册安装、用一条小任务练习，最后核验结果。你不需要一次学会所有工具。</p>
  <div class="guide-step"><span class="num">01 / 目标</span><div><h3>把想法变成具体任务</h3><p>写下你要完成什么、给谁看、希望得到什么结果、有哪些限制。比如：“每周把 3 段口播素材剪成 30 秒以内的竖屏视频，并保留我的原声。”</p></div></div>
  <div class="guide-step"><span class="num">02 / 认识</span><div><h3>分清工具类型</h3><p>对话工具适合构思、写脚本和整理；视频剪辑工具适合处理已有素材；生成式视频工具适合生成新画面。先确定自己缺的是哪一环，不要为“AI”两个字付费。</p></div></div>
  <div class="guide-step"><span class="num">03 / 选择</span><div><h3>按条件筛选，再比较</h3><p>确认设备和系统、所在地区是否支持、预算、素材是否上传到云端、导出限制及商用条款。先用免费或低成本方案试做一条。</p><a class="btn" href="/#/pick">按需求帮我选 →</a><a class="btn" href="/#/compare">对比工具 →</a></div></div>
  <div class="guide-step"><span class="num">04 / 注册</span><div><h3>只从官方渠道创建账号</h3><p>查看该工具官方注册网址和地区要求；使用自己能长期访问的邮箱或手机号，设置独立密码并启用官方提供的安全验证。不要把密码或验证码交给教程作者或第三方代注册。</p></div></div>
  <div class="guide-step"><span class="num">05 / 安装</span><div><h3>从官网或官方应用商店安装</h3><p>核对开发者名称、版本、设备系统要求和权限。避免来历不明的安装包；首次使用先检查隐私、云端上传和素材保存设置。</p></div></div>
  <div class="guide-step"><span class="num">06 / 练习</span><div><h3>用一份低风险样例跑通流程</h3><p>不要一开始就上传客户、未公开商业内容或他人隐私素材。给 AI 明确目标、背景、限制和输出格式；结果要检查，不要直接照单全收。</p></div></div>
  <div class="guide-step"><span class="num">07 / 复盘</span><div><h3>确认质量与成本，再决定是否常用</h3><p>记录花费时间、返工次数、订阅或额度消耗、输出质量。AI 有稳定帮助再把步骤做成模板；发布、付款、删改等关键动作保留人工确认。</p></div></div>
  <div class="guide-box"><strong>想看完整实战示范？</strong>从抖音短视频创作者的工作流开始：用一条素材演练选工具、安装、剪辑、审核和发布。<a href="/#/tutorial/creator">打开短视频教程 →</a></div>
  <div class="nx"><a href="/">← 工具库</a><a href="/#/tutorials">浏览场景教程 →</a></div></section>`;
}
function tutorials(){
  A.innerHTML=`<section class="pg"><span class="eyebrow">TUTORIALS / 按场景学 AI</span>
  <h1 class="big">从你的工作，<br>开始学 AI。</h1>
  <p class="lead">教程以具体任务为单位，涵盖如何判断需求、选择工具、注册安装、完成操作、检查结果和建立可复用流程。</p>
  <div class="guide-box"><strong>按职业开始</strong>查看文秘、程序员和外贸工作者的工具组合与日常工作流。<a href="/careers">打开职业指南 →</a></div>
  <div class="tutorial-grid">
    ${T.filter(t=>GUIDES[t.id]).map(t=>`<a class="tutorial-card" href="${GUIDES[t.id]}"><span class="eyebrow">工具详解 · 新手 + 进阶</span><h3>${t.n} 完整上手指南</h3><p>${t.d} 从入门流程、提示词练习到结果核验。</p><span class="tag">含练习与自测 →</span></a>`).join('')}
    <a class="tutorial-card" href="/#/tutorial/creator"><span class="eyebrow">短视频创作 · 抖音</span><h3>从原始素材到发布</h3><p>为每天制作短视频的创作者，完整走一遍 AI 辅助剪辑流程，并说明发布自动化的适用边界。</p><span class="tag">单条视频试跑 · 含检查清单 →</span></a>
  </div>
  <div class="notice">教程会随工具版本和平台规则变化而更新。开始前请先核实所在地区可用性、官方功能说明、素材授权和隐私条款。</div>
  <div class="nx"><a href="/#/start">← 新手完整路径</a><a href="/">返回工具库 →</a></div></section>`;
}
function careers(){
  setHead('按职业找工具 · AI/HUB','先从每天重复、容易检查、出错成本可控的一项工作开始。每份指南都给出工具搭配、实践步骤、可改写的提示词和需要人工把关的环节。','/careers');
  A.innerHTML=`<section class="pg"><span class="eyebrow">ROLE-BASED AI / 按职业找工具</span>
  <h1 class="big">你的工作，<br>就是最好的起点。</h1>
  <p class="lead">先从每天重复、容易检查、出错成本可控的一项工作开始。每份指南都给出工具搭配、实践步骤、可改写的提示词和需要人工把关的环节。</p>
  <div class="tutorial-grid">
    <a class="tutorial-card" href="/role/secretary"><span class="eyebrow">文秘 / 行政</span><h3>会议、邮件与资料整理</h3><p>把录音/笔记整理成纪要、行动项和跟进邮件，并学习处理敏感资料的边界。</p><span class="tag">打开文秘指南 →</span></a>
    <a class="tutorial-card" href="/role/programmer"><span class="eyebrow">程序员 / 开发者</span><h3>从需求到可验证的代码</h3><p>用 IDE 助手做代码解释、小步实现、测试和审查，不把生成结果直接当成正确答案。</p><span class="tag">打开程序员指南 →</span></a>
    <a class="tutorial-card" href="/role/foreign-trade"><span class="eyebrow">外贸 / 跨境业务</span><h3>调研、翻译与客户跟进</h3><p>辅助整理公开市场信息、产品资料和多语言沟通；交易与合规细节始终由人确认。</p><span class="tag">打开外贸指南 →</span></a>
    <a class="tutorial-card" href="/#/tutorial/creator"><span class="eyebrow">短视频创作者</span><h3>从素材到成片</h3><p>用一条视频练习 AI 辅助剪辑、人工审核和发布流程。</p><span class="tag">打开创作者指南 →</span></a>
  </div>
  <div class="notice">工具推荐是起点，不代表适合所有行业或组织。先检查地区可用性、单位政策、数据处理方式和成本，再用非敏感的小任务试用。</div>
  <div class="nx"><a href="/#/start">← 新手入门</a><a href="/">返回工具库 →</a></div></section>`;
}
function roleGuide(id){
  const guides={
    secretary:{
      name:'文秘 / 行政',title:'让 AI 接手初稿，<br>你把住细节。',intro:'先从会议纪要、邮件草稿和周报等重复任务开始。AI 负责整理与起草，你负责核对事实、决定事项和对外发送。',
      tools:'<a href="/tool/deepseek">DeepSeek · 中文初稿</a><a href="/tool/kimi">Kimi · 长文档整理</a><a href="/tool/doubao">豆包 · 日常问答</a>',
      steps:`<div class="guide-step"><span class="num">01 / 选任务</span><div><h3>从容易核对的文书开始</h3><p>先选一份非敏感的会议笔记或公开资料，明确目标：整理纪要、提炼待办、起草通知，还是改写语气。不要一上来就自动处理邮箱或日历。</p></div></div>
      <div class="guide-step"><span class="num">02 / 选工具</span><div><h3>按材料长度和单位政策选择</h3><p><a href="/tool/deepseek">DeepSeek</a>可作为中文归纳与起草的试用选项；需要整理较长文档时可比较<a href="/tool/kimi">Kimi</a>。先核对所在地区、账号要求、文件限制和数据是否会上传云端。单位有指定工具时以单位规定为准。</p></div></div>
      <div class="guide-step"><span class="num">03 / 整理输入</span><div><h3>只提供完成任务所需的信息</h3><p>将笔记按主题分段，去掉不必要的姓名、电话、客户信息和未公开决策。录音转写前遵守组织规定并取得必要同意；不确定能否上传时，不上传。</p></div></div>
      <div class="guide-step"><span class="num">04 / 生成初稿</span><div><h3>让输出有固定结构</h3><p>要求工具分清“已确认事实”“待确认内容”和“建议”，并给行动项标注负责人和期限。AI 不清楚的地方应标记待核实，不能自行补全。</p></div></div>
      <div class="guide-step"><span class="num">05 / 人工核对</span><div><h3>逐项检查再发送</h3><ul><li>人名、日期、数字、决定和负责人是否准确？</li><li>有没有把讨论意见误写成正式决议？</li><li>邮件收件人、附件和语气是否合适？</li><li>确认后再由你保存、发送或录入正式系统。</li></ul></div></div>
      <div class="guide-step"><span class="num">06 / 固化模板</span><div><h3>保留一份经过验证的模板</h3><p>记录哪种输入结构和输出格式最省时间。连续试用几次，确认质量稳定后，再考虑用于周期性周报或通知。</p></div></div>`,
      prompt:`请把以下会议笔记整理为会议纪要。
只使用笔记中明确出现的信息，不要猜测或补充。
请输出：
1. 会议主题与日期（缺失则标注“待补充”）
2. 已确认的决定
3. 待办事项：事项、负责人、期限（未提供则标注“待确认”）
4. 仍需确认的问题
请保留原意，并标出不确定或可能有歧义的内容。
会议笔记：
{粘贴已获准处理且已去敏的笔记}`,
      notice:'不要把公司机密、员工个人信息、客户资料或未经授权的会议录音上传到个人 AI 账号。AI 生成的纪要不是正式记录，必须由参会人员或负责人确认。'
    },
    programmer:{
      name:'程序员 / 开发者',title:'让 AI 协助写代码，<br>但不替你负责。',intro:'最适合从代码解释、补测试、简单重构和小功能开始。把 AI 当作结对助手：你提供上下文、审查改动、运行测试并决定是否合并。',
      tools:'<a href="/tool/cursor">Cursor · AI 编辑器</a><a href="/tool/copilot">GitHub Copilot · IDE 助手</a><a href="/tool/deepseek">DeepSeek · 中文问答</a>',
      steps:`<div class="guide-step"><span class="num">01 / 挑任务</span><div><h3>选一个范围清晰的小问题</h3><p>例如解释一段陌生代码、为已有函数补测试、修一个有复现步骤的 bug。避免一开始让 AI 重写整个项目或直接部署生产环境。</p></div></div>
      <div class="guide-step"><span class="num">02 / 选工具</span><div><h3>按 IDE、地区和代码政策选择</h3><p><a href="/tool/cursor">Cursor</a>适合尝试 AI 编辑器工作流；<a href="/tool/copilot">GitHub Copilot</a>适合在受支持的编辑器中使用代码补全和对话。公司项目先确认组织是否批准该工具及其代码处理条款。</p></div></div>
      <div class="guide-step"><span class="num">03 / 准备上下文</span><div><h3>给必要信息，不给秘密</h3><p>提供相关文件、预期行为、复现步骤、技术栈和限制。先检查编辑器的项目索引与隐私设置；不要把 API Key、令牌、客户数据或未授权的私有代码粘贴给外部服务。</p></div></div>
      <div class="guide-step"><span class="num">04 / 小步实现</span><div><h3>先要方案，再改少量代码</h3><p>让 AI 先说明计划和涉及文件；确认方向后只做一个可审查的改动。要求它列出假设、边界情况和需要你决定的问题。</p></div></div>
      <div class="guide-step"><span class="num">05 / 测试与审查</span><div><h3>运行项目检查，逐行看 diff</h3><ul><li>运行相关单元测试、类型检查和 lint。</li><li>检查权限、输入校验、错误处理和依赖变更。</li><li>对照需求确认没有改动无关文件。</li><li>由你决定是否提交；不要自动合并或部署未经审查的代码。</li></ul></div></div>
      <div class="guide-step"><span class="num">06 / 复盘</span><div><h3>记录有效提示与失败案例</h3><p>比较节省的时间、测试发现的问题和返工次数。把适用项目的规则写进仓库说明，并定期检查 AI 生成的依赖和代码许可风险。</p></div></div>`,
      prompt:`请先阅读相关代码和测试，不要立刻修改。
目标：{具体需求}
现状/复现步骤：{现状}
约束：{语言版本、兼容性、不可改动范围}
先给出实现计划、涉及文件和边界情况；等我确认后再修改。
完成后列出改动、运行的测试及未覆盖的风险。
不要输出或读取密钥、令牌和环境变量。`,
      notice:'AI 生成的代码可能有缺陷、不安全实现或不合适的依赖。不要把它当作代码审查、测试或安全审计的替代；敏感项目遵守组织的代码与数据政策。'
    },
    'foreign-trade':{
      name:'外贸 / 跨境业务',title:'让 AI 加快准备，<br>让事实决定交易。',intro:'AI 可以辅助公开市场资料整理、产品内容翻译、邮件初稿和客户跟进；它不能替你确认客户真实性、报价、贸易条款、法规或成交可能性。',
      tools:'<a href="/tool/deepl">DeepL 翻译 · 多语言初稿</a><a href="/tool/deepseek">DeepSeek · 中文内容整理</a><a href="/tool/perplexity">Perplexity · 来源检索</a>',
      steps:`<div class="guide-step"><span class="num">01 / 定市场</span><div><h3>先把目标客户和产品边界说清楚</h3><p>明确目标国家/地区、行业、客户类型、产品用途和已验证的卖点。让 AI 帮你列出调研问题，不要让它编造市场规模、客户名单或采购意向。</p></div></div>
      <div class="guide-step"><span class="num">02 / 查来源</span><div><h3>用公开来源做线索，不把总结当证据</h3><p>可用<a href="/tool/perplexity">带来源的搜索工具</a>整理公开网页线索，再回到政府、行业协会、客户官网和正式数据库核实。记录来源链接、发布日期和适用市场。</p></div></div>
      <div class="guide-step"><span class="num">03 / 整产品资料</span><div><h3>建立一份“已确认事实”产品表</h3><p>整理规格、材料、用途、包装、产能、交期、认证及其证明文件。标注哪些数据可对外，哪些必须由业务或技术负责人确认；不要让 AI 补齐未知参数。</p></div></div>
      <div class="guide-step"><span class="num">04 / 翻译与沟通</span><div><h3>先生成语言初稿，再做行业复核</h3><p><a href="/tool/deepl">DeepL</a>可作为翻译初稿选项；也可用<a href="/tool/deepseek">对话工具</a>按目标客户调整邮件语气。核对产品术语、单位、数字、承诺、礼貌程度和当地表达习惯。</p></div></div>
      <div class="guide-step"><span class="num">05 / 跟进机会</span><div><h3>把每次沟通变成可追踪的下一步</h3><p>将客户已公开或已获准处理的需求摘要为：客户问题、已回复内容、待确认事项、下次跟进时间。邮件发送和 CRM 更新前由业务员确认，避免虚构个性化信息或未经同意批量触达。</p></div></div>
      <div class="guide-step"><span class="num">06 / 人工核价与合规</span><div><h3>报价、承诺和合规信息必须复核</h3><ul><li>价格、币种、MOQ、交期和付款条件由内部授权人员确认。</li><li>Incoterms、税费、HS 编码、进出口限制和认证要求向官方或专业人员核实。</li><li>客户身份、付款风险和合同条款按公司流程尽调。</li><li>AI 不得替你承诺供货、认证、交期或法律结论。</li></ul></div></div>`,
      prompt:`请根据以下已确认的产品资料，起草一封面向{国家/地区}潜在客户的英文初次联系邮件。
目标行业/客户类型：{客户类型}
产品事实（只可使用以下信息）：{规格、用途、已验证优势}
邮件目标：简短介绍并询问对方是否愿意了解资料。
要求：语气专业自然，不编造客户背景、认证、市场数据、价格或交付承诺；不确定的术语标注给我复核。
草稿后附中文回译和需要业务员确认的事实清单。`,
      notice:'AI 输出的市场研究、客户信息、翻译及贸易建议可能过时或错误。报价、认证、税则、制裁/出口管制、隐私和合同事项必须依据适用地区的官方来源及公司流程核实；AI 不保证获客或成交。'
    }
  };
  const g=guides[id];
  if(!g){notFound();return}
  setHead(g.name+' · 按职业找工具 · AI/HUB',g.name+'：'+g.intro,'/role/'+encodeURIComponent(id));
  A.innerHTML=`<section class="pg"><a class="mono back" href="/careers">← 职业指南</a>
    <span class="eyebrow" style="display:block;margin-top:35px">ROLE GUIDE / ${g.name}</span>
    <h1 class="big">${g.title}</h1>
    <p class="lead">${g.intro}</p>
    <div class="role-scope"><strong>建议先做一个小试点：</strong>挑一项重复、低风险、容易核对的任务，用一份非敏感样例比较“原来怎么做”和“AI 辅助后怎么做”。结果有帮助再扩大使用。</div>
    <h2 class="section-title" style="margin-top:42px">工具怎么搭配</h2>
    <div class="role-tools">${g.tools}</div>
    <p class="muted">工具的可用地区、价格、注册要求和数据处理方式会变化。点击工具卡查看基础介绍，并以官方页面和单位政策为准。</p>
    <h2 class="section-title" style="margin-top:46px">按这个顺序试一次</h2>
    ${g.steps}
    <h2 class="section-title" style="margin-top:42px">可直接改写的提示词</h2>
    <div class="guide-box prompt-example pr">${g.prompt}</div>
    <div class="notice"><strong>使用边界：</strong>${g.notice}</div>
    <div class="nx"><a href="/careers">← 选择其他职业</a><a href="/#/start">新手完整路径 →</a></div>
  </section>`;
}
function creatorTutorial(){
  A.innerHTML=`<section class="pg">
  <a class="mono back" href="/#/tutorials">← 场景教程</a>
  <div class="guide-hero"><span class="eyebrow">CREATOR WORKFLOW / 抖音短视频</span><h1>让 AI 帮你剪，<br>你来把关。</h1>
    <p>适合每天拍摄口播、探店或知识分享视频的创作者。先用一条视频跑通“素材整理 → AI 辅助剪辑 → 人工审核 → 发布”，确认质量后再复制流程。</p>
  </div>
  <div class="guide-box"><strong>本教程的现实边界</strong>AI 可以辅助转写、字幕、粗剪和文案；具体能力受工具版本、素材和地区影响。自动发布不一定可用，本教程不承诺“一键自动发布”，只建议使用平台或工具明确支持的官方授权方式。</div>
  <h2 class="section-title">先选一套够用的工具</h2>
  <div class="tutorial-grid">
    <a class="tutorial-card" href="/tool/jianying"><span class="eyebrow">主工具 · 剪辑</span><h3>剪映 ↗</h3><p>用来整理已有视频、尝试当前版本提供的字幕与剪辑功能，并导出成片。先核对免费权益、云端处理和商用条款。</p><span class="tag">查看工具上手说明 →</span></a>
    <a class="tutorial-card" href="/tool/deepseek"><span class="eyebrow">可选 · 脚本与复盘</span><h3>DeepSeek ↗</h3><p>可用于构思选题、整理口播提纲和生成标题备选。最终事实、表达和敏感内容由你核对。</p><span class="tag">查看工具上手说明 →</span></a>
  </div>
  <div class="guide-step"><span class="num">01 / 定需求</span><div><h3>先明确这条视频要讲什么</h3><p>选一条 1–3 分钟的原始素材作为试跑样本，写下主题、目标观众、核心信息、期望时长和表达风格。第一次先做一条，不要整批上传。</p><ul><li>素材里是否有他人肖像、未公开信息或客户数据？</li><li>音乐、图片、字体和引用内容是否有使用授权？</li><li>是否接受素材被上传到服务商云端处理？</li></ul></div></div>
  <div class="guide-step"><span class="num">02 / 备素材</span><div><h3>整理文件，建立每日素材夹</h3><p>按日期和主题命名原视频、配音、图片及授权文件。保留未经剪辑的原件；如果工具支持本地处理且你更在意隐私，优先确认并使用相应设置。</p><div class="guide-box"><strong>示例目录</strong>日期_选题名称 / 原片 / 配图与授权 / 导出 / 发布文案</div></div></div>
  <div class="guide-step"><span class="num">03 / 注册安装</span><div><h3>从官方来源下载安装并试用</h3><p>前往<a href="/tool/jianying">剪映工具页</a>查看官方入口；移动端从手机官方应用商店安装，桌面端从官网获取对应系统版本。核实开发者、权限、地区支持和价格，再用自己的账号登录。</p><p>不要使用陌生人提供的安装包，不要把账号密码、短信验证码或平台登录 Cookie 交给第三方。开通付费前先看清续费方式和素材处理条款。</p></div></div>
  <div class="guide-step"><span class="num">04 / AI 辅助</span><div><h3>把剪辑要求说清楚</h3><p>如果工具接受文字指令，可用下面的剪辑简报；如果是按钮式编辑器，就把它当作人工剪辑清单，逐项检查工具生成的结果。</p><div class="guide-box prompt-example">请根据这段口播素材，制作一条适合抖音的短视频剪辑初稿。
主题：{主题}
目标观众：{观众}
核心信息：{不超过3点}
目标时长：{时长}
风格：自然、清楚，不夸大。
请优先保留表达完整的原话，建议删掉明显停顿和重复；生成字幕后标出听不清或可能识别错误的词。不要添加素材中没有的事实。输出后等待我检查，不要代替我发布。</div><p>在剪映中导入素材后，按当前版本实际提供的功能尝试字幕识别、节奏调整或模板；功能名称和入口可能变化，不存在的按钮不要假设有。</p></div></div>
  <div class="guide-step"><span class="num">05 / 人工审核</span><div><h3>逐帧看完，再导出</h3><ul><li>字幕是否准确，尤其是人名、数字、品牌名和专业词？</li><li>剪辑是否改变原意，是否把不同语境拼在一起？</li><li>画面、声音、背景音乐和素材授权是否适合发布？</li><li>是否需要标注 AI 生成或合成内容？按平台当前规则处理。</li><li>确认画幅、清晰度、封面和导出设置符合账号的发布需求。</li></ul><p>保存剪辑工程和最终导出文件；不要把未经检查的 AI 成片直接发给观众。</p></div></div>
  <div class="guide-step"><span class="num">06 / 发布</span><div><h3>先人工发布，确认流程稳定后再考虑自动化</h3><p>新手建议先在剪辑工具导出，再通过<a href="https://creator.douyin.com/" target="_blank" rel="noopener">抖音创作者服务平台</a>或官方 App 手动上传、填写标题与话题，并在发布前预览。这样更容易发现封面、字幕、权限或内容问题。</p><p>如需自动发布，只能采用平台或获授权工具当前明确提供、适用于你账号和地区的官方授权/API能力；仔细核对权限范围、发布前确认、撤销授权和操作记录。不要用要求交出账号密码的工具，也不要用非官方脚本绕过平台限制。</p></div></div>
  <div class="guide-step"><span class="num">07 / 每日复用</span><div><h3>先跑 5 条，再决定是否批量化</h3><p>记录每条视频从拍摄到发布的用时、返工点、字幕错误和工具消耗。把重复有效的步骤做成自己的模板；每次发布仍保留最终人工确认，并关注平台规则与工具功能变化。</p></div></div>
  <div class="notice"><strong>隐私与版权提醒：</strong>上传他人肖像、客户素材、未公开信息或受版权保护的内容前，先获得必要授权并阅读工具的数据处理条款。不同服务和地区的功能、价格及发布接口会变化，以官方页面和平台规则为准。</div>
  <div class="nx"><a href="/#/tutorials">← 更多场景教程</a><a href="/tool/jianying">开始看剪映上手说明 →</a></div></section>`;
}
// 没有独立教程页时，介绍页补出「教程」栏。文案保持原文，点击后打开已有的右下角高级助手。
const GUIDE_ASK='该工具的详细教程请直接点击本站右下角（AI）高级助手索取该工具的教程';
function toolGuideBlock(id){
  if(GUIDES[id]) return '';
  return `<div class="blk tool-guide"><span class="lb">教程</span><button type="button" class="tool-guide-open">${GUIDE_ASK}</button></div>`;
}
function tutorialRequest(name){return `请给我${name}的详细教程。`}
function openHubAssistant(text){
  const panel=document.querySelector('.chat-panel');
  const fab=document.querySelector('.chat-fab');
  if(fab&&(!panel||panel.hidden)) fab.click();
  const input=document.querySelector('#chat-input');
  if(!input||!text) return;
  input.value=text;
  input.dispatchEvent(new Event('input'));
  input.focus();
}
function tool(id){
  const i=T.findIndex(x=>x.id===id); if(i<0)return notFound();
  const t=T[i],nx=T[(i+1)%T.length],pv=T[(i+T.length-1)%T.length];
  setHead(t.n+' · '+t.co+' · AI/HUB',t.n+'：'+t.d,'/tool/'+encodeURIComponent(t.id));
  const free=t.f===1?'有':t.f===0?'无':t.freeNote||'';
  const facts=[
    `<div><span class="lb">厂商</span><a href="/companies/${encodeURIComponent(t.co)}">${t.co}</a></div>`,
    `<div><span class="lb">类别</span>${C[t.c]}</div>`,
    t.p?`<div><span class="lb">价格</span>${t.p}</div>`:'',
    t.cn!=null?`<div><span class="lb">中国大陆</span>${dot(t)}</div>`:'',
    free?`<div><span class="lb">免费额度</span>${free}</div>`:''
  ].join('');
  const steps=t.st?`<div class="blk"><span class="lb">上手步骤</span>${t.st.split('|').map((s,k)=>`<div class="sp"><span class="n">${pad(k)}</span><p>${s}</p></div>`).join('')}</div>`:'';
  const prompt=t.q?`<div class="blk"><span class="lb">提示词示例 · 点击复制</span><div class="pr">${t.q}</div></div>`:'';
  const notes=(t.pro||t.con)?`<div class="two">${t.pro?`<div><span class="lb">优点</span><ul>${lis(t.pro)}</ul></div>`:''}${t.con?`<div><span class="lb">注意</span>${t.con}</div>`:''}</div>`:'';
  A.innerHTML=`<section class="pg"><a class="mono back" href="/">← 索引</a>
  <h1 class="big">${t.n}</h1>
  <div class="gr">${facts}</div>
  <p class="lead">${t.d}</p>${t.local?`<a class="btn" href="${t.local}">在本站打开 →</a>`:''}<a class="btn" target="_blank" rel="noopener" href="${t.u}">${t.local?'查看开源仓库 ↗':'前往官网 ↗'}</a><a class="btn" href="/#/compare">去对比 →</a>${GUIDES[t.id]?`<a class="btn" href="${GUIDES[t.id]}">详细教程 →</a>`:''}
  ${toolGuideBlock(t.id)}${steps}${prompt}${notes}
  <div class="nx"><a href="/tool/${pv.id}">← ${pv.n}</a><a href="/tool/${nx.id}">${nx.n} →</a></div></section>`;
}
function learn(){
  A.innerHTML=`<section class="pg"><span class="eyebrow">LEARNING PATHS / 学习路径</span>
  <h1 class="big">从会提问，<br>到会创造。</h1>
  <p class="lead">不需要技术背景。先从一个真实任务开始，再逐步学会评估结果、组合工具和搭建自己的 AI 工作流。</p>
  <div class="steps">
    <article class="step"><span class="num">01 / FIND YOUR USE</span><h3>找到一个真实需求</h3><p class="muted">从写作、整理资料、学习语言或编程中挑一个具体任务，明确你希望 AI 帮你节省什么时间。</p></article>
    <article class="step"><span class="num">02 / TRY & ITERATE</span><h3>给清楚的上下文</h3><p class="muted">说明目标、背景、限制和输出格式。先检查答案，再补充信息继续迭代。</p></article>
    <article class="step"><span class="num">03 / VERIFY & APPLY</span><h3>核实后再应用</h3><p class="muted">对重要事实、代码和建议进行验证；不要把隐私、账号凭据或机密资料交给未授权的工具。</p></article>
  </div>
  <span class="eyebrow">PICK A PATH / 按目标继续</span><h2 class="section-title">选一个你想解决的问题</h2>
  <div class="path-grid">
    <a class="path" href="/tool/chatgpt"><span class="eyebrow">写作与效率</span><h3>让 AI 成为工作搭档 →</h3><p>从邮件、会议纪要和资料整理开始，学习拆解任务与校对结果。</p></a>
    <a class="path" href="/tool/deepseek"><span class="eyebrow">学习与研究</span><h3>更高效地理解复杂知识 →</h3><p>用追问、总结和引用核查辅助学习，不把生成内容当作唯一来源。</p></a>
    <a class="path" href="/tool/cursor"><span class="eyebrow">编程与创作</span><h3>用 AI 一起完成项目 →</h3><p>从解释代码、生成小功能到测试和审查，建立可验证的开发流程。</p></a>
  </div>
  <div class="notice">使用 AI 时请遵守所在地区的法律法规、服务条款与组织政策。工具可用性和数据处理规则可能因地区及时间而异，请以官方说明为准。</div>
  <div class="nx"><a href="/">← 返回工具库</a><a href="/#/member">查看进阶内容 →</a></div></section>`;
}
function member(){
  A.innerHTML=`<section class="pg"><div class="member-hero">
    <span class="eyebrow">AI/HUB PLUS · 会员说明</span>
    <h1>从会用工具，<br>到搭建工作流。</h1>
    <p>工具索引、上手教程、场景教程和学习路径现在就可以免费使用。注册账号不收费，登录后可以保存学习进度。付费会员和进阶课程尚未开放，目前不能购买课程或开通付费权限。</p>
    <div class="auth-actions"><a class="btn" href="/#/auth/register">创建免费账号 →</a><a class="btn" href="/#/auth/login">已有账号？登录</a><a class="btn" href="/#/account">我的账号</a><a class="btn" href="/#/learn">先从公开学习路径开始</a></div>
  </div>
  <div style="margin-top:42px"><span class="eyebrow">MEMBER CURRICULUM / 进阶课程方向</span><h2 class="section-title">这些课程尚未开放</h2></div>
  <div class="member-cards">
    <article class="member-card"><span class="status-tag">尚未开放</span><h3>高质量提示词与评估</h3><p>这一方向会讲任务拆解、上下文组织、结构化输出和结果核验。课程还没有上线，现在不能报名。</p><ul><li>真实场景模板</li><li>多轮对话与结果评估</li></ul></article>
    <article class="member-card"><span class="status-tag">尚未开放</span><h3>AI 工具组合工作流</h3><p>这一方向会讲如何在研究、内容创作和开发任务中组合工具，以及自动化的适用边界。课程还没有上线。</p><ul><li>项目式案例拆解</li><li>隐私与安全检查清单</li></ul></article>
    <article class="member-card"><span class="status-tag">尚未开放</span><h3>开发者与创作者进阶</h3><p>这一方向会讲官方 API、编辑器助手和创作工具的使用方式。课程还没有上线，现在不能购买。</p><ul><li>官方文档导读</li><li>按地区核对服务支持</li></ul></article>
  </div>
  <div class="notice"><strong>现在可用：</strong>公开的工具索引、教程和学习路径，以及免费账号的登录和学习进度。<strong>尚未提供：</strong>付费会员、课程购买和课程权限。本站不提供网络中转、访问限制绕过或账号代购服务。</div>
  <div class="nx"><a href="/#/learn">← 公开学习路径</a><a href="/">继续探索工具 →</a></div></section>`;
}
async function requestApi(url, options={}){
  const response=await fetch(url,{
    method:options.method||'GET',
    credentials:'same-origin',
    headers:options.data?{'Content-Type':'application/json'}:undefined,
    body:options.data?JSON.stringify(options.data):undefined
  });
  let data;
  try{data=await response.json()}catch(error){
    if(error instanceof SyntaxError)throw new Error('服务返回了无法识别的响应，请稍后重试。');
    throw error;
  }
  if(!response.ok){
    console.warn('[API]',url,response.status,data.code||data.message||data.error||'');
    const known={INVALID_ORIGIN:'请求来源不受信任，请通过 https://toai.work 打开本站后重试。',
      INVALID_EMAIL_OR_PASSWORD:'邮箱或密码不正确，请检查后重试。',
      EMAIL_NOT_VERIFIED:'该邮箱还没有完成验证。',
      USER_ALREADY_EXISTS:'该邮箱已经注册。请直接登录；如果尚未激活，登录时会尝试重发激活邮件。',
      USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:'该邮箱已经注册。请直接登录；如果尚未激活，登录时会尝试重发激活邮件。',
      INVALID_OTP:'验证码不正确，请重新输入。',
      OTP_EXPIRED:'验证码已过期，请重新发送。',
      TOO_MANY_ATTEMPTS:'验证码输错次数过多，请重新发送验证码。',
      PASSWORD_TOO_SHORT:'密码至少需要 8 位。',
      INVALID_EMAIL:'邮箱格式不正确。'};
    const message=data.code==='AUTH_NOT_CONFIGURED'
      ?'账号服务暂时不能使用，请稍后再试。'
      :known[data.code]||(response.status===429?'操作太频繁，请稍后再试。':response.status>=500?'账号服务暂时不能使用，请稍后再试。':(data.message||data.error||'请求未完成，请检查输入后重试。'));
    const failure=new Error(message);
    failure.status=response.status;
    failure.code=data.code;
    throw failure;
  }
  return data;
}
function showRequestError(element,error){
  if(element){element.dataset.error='1';element.textContent=error instanceof TypeError?'无法连接账号服务，请检查网络或稍后重试。':error.message}
}
let authNavigationVersion=0;
function ensureAuthUserChip(){
  let chip=$('#nav-user');
  if(chip)return chip;
  const nav=$('.top nav');
  if(!nav)return null;
  chip=document.createElement('a');
  chip.id='nav-user';
  chip.className='auth-user';
  chip.href='/#/account';
  chip.hidden=true;
  chip.setAttribute('aria-label','我的账号');
  const account=nav.querySelector('.nav-account');
  if(account)account.after(chip);
  else nav.appendChild(chip);
  return chip;
}
function setAuthNavigation(signedIn,user){
  authNavigationVersion++;
  const link=$('.auth-link')||$('#nav-auth');
  const chip=ensureAuthUserChip();
  if(link)link.hidden=!!signedIn;
  if(chip){
    if(signedIn&&user){
      const name=(user.name||user.email||'账号').trim();
      const initial=(name[0]||'A').toUpperCase();
      const short=name.length>12?name.slice(0,12)+'…':name;
      chip.innerHTML=`<span class="avatar" aria-hidden="true">${esc(initial)}</span><span>${esc(short)}</span>`;
      chip.hidden=false;
      chip.title=user.email||name;
    }else if(signedIn){
      chip.innerHTML=`<span class="avatar" aria-hidden="true">A</span><span>我的账号</span>`;
      chip.hidden=false;
    }else{
      chip.hidden=true;
      chip.removeAttribute('title');
      chip.innerHTML='';
    }
  }
}
async function refreshAuthNavigation(){
  const link=$('.auth-link')||$('#nav-auth');
  const version=authNavigationVersion;
  try{
    const result=await requestApi('/api/account');
    if(version!==authNavigationVersion)return;
    if(!result.user)throw new Error('账号状态响应缺少用户信息。');
    setAuthNavigation(true,result.user);
  }catch(error){
    if(version!==authNavigationVersion)return;
    if(error.status===401){
      setAuthNavigation(false);
      return;
    }
    setAuthNavigation(false);
    if(link){
      link.hidden=false;
      link.title=`无法确认登录状态：${error.message}`;
    }
    console.error('Unable to refresh authentication navigation:',error);
  }
}
function auth(mode='login'){
  const registering=mode==='register';
  const resetting=mode==='reset';
  const title=registering?'创建你的 AI/HUB 账号':resetting?'重置密码':'欢迎回来';
  A.innerHTML=`<section class="pg"><div class="auth-layout">
    <a class="mono back" href="/#/member">← 返回会员进阶</a>
    <span class="eyebrow" style="display:block;margin-top:42px">AI/HUB PLUS · MEMBER ACCESS</span>
    <h1 class="section-title" style="margin-top:12px">${title}</h1>
    <p class="muted" style="margin-top:12px">注册需要验证邮箱；登录后可管理个人资料并保存学习进度。</p>
    <div class="auth-switch"><a class="${!registering&&!resetting?'on':''}" href="/#/auth/login">登录</a><a class="${registering?'on':''}" href="/#/auth/register">注册</a></div>
    <form class="auth-form" id="auth-form">
      ${registering?'<label>昵称<input name="name" type="text" autocomplete="name" maxlength="80" placeholder="你的昵称" required></label>':''}
      <label>邮箱地址<input name="email" type="email" autocomplete="email" placeholder="you@example.com" required></label>
      ${resetting?'<label>邮箱验证码<input name="emailCode" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" placeholder="输入 6 位验证码" required></label><label>新密码<input name="password" type="password" autocomplete="new-password" minlength="8" maxlength="128" placeholder="至少 8 位" required></label><label>确认新密码<input name="confirmPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" placeholder="再次输入新密码" required></label><button class="btn" id="send-reset-code" type="button">发送重置验证码</button>':''}
      ${!resetting?`<label>密码<input name="password" type="password" autocomplete="${registering?'new-password':'current-password'}" minlength="8" maxlength="128" placeholder="${registering?'至少 8 位':'请输入密码'}" required></label>`:''}
      ${registering?'<label>确认密码<input name="confirmPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" placeholder="再次输入密码" required></label>':''}
      <button class="btn" type="submit">${registering?'注册并发送激活邮件':resetting?'确认重置密码':'登录'}</button>
    </form>
    <p class="auth-message" id="auth-message" role="status" aria-live="polite"></p>
    ${!registering&&!resetting?'<p><a class="l" href="/#/auth/reset">忘记密码？</a></p>':''}
    <div class="notice"><strong>说明：</strong>注册需验证邮箱。若长时间未收到邮件，请检查垃圾箱，或稍后再试。账号仅用于保存学习进度与个人资料。</div>
  </div></section>`;
  const form=$('#auth-form');
  form.addEventListener('submit',e=>{
    e.preventDefault();
    const message=$('#auth-message');
    const email=form.elements.email.value.trim();
    const password=form.elements.password.value;
    const run=async()=>{
      if(registering&&password!==form.elements.confirmPassword.value)throw new Error('两次输入的密码不一致，请检查后重试。');
      if(resetting&&password!==form.elements.confirmPassword.value)throw new Error('两次输入的新密码不一致，请检查后重试。');
      message.dataset.error='0';message.textContent='正在处理…';
      if(registering){
        await requestApi('/api/auth/sign-up/email',{method:'POST',data:{
          name:form.elements.name.value.trim(),
          email,
          password,
          callbackURL:(()=>{try{return sessionStorage.getItem('lx-vdi-return')==='/linux'?`${location.origin}/linux`:`${location.origin}/#/account`}catch{return `${location.origin}/#/account`}})()
        }});
        form.hidden=true;
        message.textContent='注册信息已提交。请查收激活邮件并点击链接完成验证；如果没有收到，请检查垃圾邮件。';
      }else if(resetting){
        await requestApi('/api/auth/email-otp/reset-password',{method:'POST',data:{email,otp:form.elements.emailCode.value.trim(),password}});
        message.textContent='密码已重置，请使用新密码登录。';
        setTimeout(()=>location.hash='#/auth/login',900);
      }else{
        try{
          await requestApi('/api/auth/sign-in/email',{method:'POST',data:{email,password}});
        }catch(error){
          if(error.code==='EMAIL_NOT_VERIFIED'){
            message.textContent='邮箱尚未激活。系统会尝试重发激活邮件，请查收邮件并点击链接后再登录。';
            return;
          }
          throw error;
        }
        await refreshAuthNavigation();
        let vdiReturn='';
        try{vdiReturn=sessionStorage.getItem('lx-vdi-return')||''}catch{}
        if(vdiReturn==='/linux'){
          try{sessionStorage.removeItem('lx-vdi-return')}catch{}
          location.href='/linux';
          return;
        }
        location.hash='#/account';
      }
    };
    run().catch(error=>showRequestError(message,error));
  });
  if(resetting){
    $('#send-reset-code').addEventListener('click',()=>{
      const email=form.elements.email;
      if(!email.checkValidity()){email.reportValidity();return}
      const message=$('#auth-message');
      requestApi('/api/auth/email-otp/request-password-reset',{method:'POST',data:{email:email.value.trim()}})
        .then(()=>{message.textContent='如果该邮箱已注册，重置验证码将发送到邮箱。'})
        .catch(error=>showRequestError(message,error));
    });
  }
}
async function account(){
  A.innerHTML=`<section class="pg"><div class="account-panel"><span class="eyebrow">MY ACCOUNT / 会员账号</span><h1 class="big">我的账号</h1><p id="account-status" class="muted">正在加载账号信息…</p><div id="account-content"></div></div></section>`;
  const status=$('#account-status');
  const content=$('#account-content');
  try{
    const {user}=await requestApi('/api/account');
    const {progress=[]}=await requestApi('/api/progress');
    const progressById=Object.fromEntries(progress.map(item=>[item.courseId,Boolean(item.completed)]));
    const courses=[
      {id:'start',name:'新手完整路径',href:'/#/start'},
      {id:'secretary',name:'文秘 / 行政指南',href:'/role/secretary'},
      {id:'programmer',name:'程序员 / 开发者指南',href:'/role/programmer'},
      {id:'foreign-trade',name:'外贸 / 跨境业务指南',href:'/role/foreign-trade'},
      {id:'creator',name:'抖音短视频创作指南',href:'/#/tutorial/creator'}
    ];
    status.textContent='账号已登录';
    setAuthNavigation(true,user);
    content.innerHTML=`<section class="account-card"><h2>个人资料</h2><p>邮箱：<strong id="account-email"></strong></p><p id="account-verified"></p><form class="account-form" id="profile-form"><label>昵称<input name="name" maxlength="80" required></label><button class="btn" type="submit">保存资料</button></form><p id="profile-message" class="auth-message" role="status"></p><button class="btn" id="sign-out" type="button">退出登录</button></section>
      <section class="account-card"><h2>我的学习进度</h2><div class="progress-list" id="progress-list"></div><p id="progress-message" class="auth-message" role="status"></p></section>`;
    $('#account-email').textContent=user.email;
    $('#account-verified').className=user.emailVerified?'account-status-ok':'account-status-warn';$('#account-verified').textContent=user.emailVerified?'邮箱已验证':'邮箱尚未验证';
    $('#profile-form').elements.name.value=user.name||'';
    $('#progress-list').innerHTML=courses.map(course=>`<div class="progress-item"><a href="${course.href}">${course.name}</a><button type="button" data-progress="${course.id}" aria-pressed="${progressById[course.id]?'true':'false'}">${progressById[course.id]?'已完成 ✓':'标记为已完成'}</button></div>`).join('');
    $('#profile-form').addEventListener('submit',e=>{
      e.preventDefault();
      const message=$('#profile-message');
      const nameInput=e.currentTarget.elements.name;
      requestApi('/api/account',{method:'POST',data:{name:nameInput.value.trim()}})
        .then(data=>{nameInput.value=data.user.name;message.textContent='资料已保存。'})
        .catch(error=>showRequestError(message,error));
    });
    $('#progress-list').addEventListener('click',e=>{
      const button=e.target.closest('[data-progress]');
      if(!button)return;
      const completed=button.getAttribute('aria-pressed')!=='true';
      const message=$('#progress-message');
      requestApi('/api/progress',{method:'POST',data:{courseId:button.dataset.progress,completed}})
        .then(()=>{button.setAttribute('aria-pressed',String(completed));button.textContent=completed?'已完成 ✓':'标记为已完成';message.textContent='学习进度已保存。'})
        .catch(error=>showRequestError(message,error));
    });
    $('#sign-out').addEventListener('click',()=>{
      requestApi('/api/auth/sign-out',{method:'POST'})
        .then(()=>{setAuthNavigation(false);location.hash='#/auth/login'})
        .catch(error=>{status.textContent='退出登录失败：'+error.message});
    });
  }catch(error){
    if(error.status===401){
      setAuthNavigation(false);
      status.textContent='请先登录后查看账号与学习进度。';
      content.innerHTML='<a class="btn" href="/#/auth/login">登录</a><a class="btn" href="/#/auth/register">注册</a>';
    }else{
      showRequestError(status,error);
    }
  }
}
function compare(){
  const sel=cmp.map(id=>T.find(x=>x.id===id)).filter(Boolean);
  const rows=[['类别',t=>C[t.c]],['厂商',t=>t.co],['价格',t=>t.p||''],['免费额度',t=>t.f===1?'有':t.f===0?'无':(t.freeNote||'')],['中国大陆',t=>dot(t)],['优点',t=>t.pro?t.pro.split('|').join('<br>'):''],['注意',t=>t.con||'']];
  A.innerHTML=`<section class="pg"><h1 class="big" style="margin-bottom:24px">工具对比</h1><span class="lb">最多选 3 个</span>
  <div class="cats">${T.map(t=>`<button class="${cmp.includes(t.id)?'on':''}" data-m="${t.id}">${t.n}</button>`).join('')}</div>
  <div class="tb"><table><tr><th></th>${sel.map(t=>`<th class="h"><a href="/tool/${t.id}">${t.n}</a></th>`).join('')}</tr>
  ${rows.map(([k,f])=>`<tr><th class="mono">${k}</th>${sel.map(t=>`<td>${f(t)}</td>`).join('')}</tr>`).join('')}</table></div></section>`;
}
function pick(){
  const o=(m,sel)=>Object.entries(m).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
  A.innerHTML=`<section class="pg"><span class="lb">帮我选工具</span>
  <h1 class="sent">我想找一款用于<select id="pc">${o(C)}</select>的工具，预算<select id="pb">${o({any:'可以付费',free:'只用免费'})}</select>，网络<select id="pn">${o({any:'不限',cn:'需大陆直接可用'})}</select>。</h1>
  <div id="res" style="margin-top:50px;border-top:1px solid var(--ln)"></div></section>`;
  const go=()=>{const c=$('#pc').value,fr=$('#pb').value==='free',cn=$('#pn').value==='cn';
    const l=T.filter(t=>t.c===c&&(!fr||t.f===1)&&(!cn||t.cn===1)).sort((a,b)=>(b.r||0)-(a.r||0));
    $('#res').innerHTML=l.length?l.map(t=>row(t,t.pro?'推荐理由：'+t.pro.split('|')[0]:t.d)).join(''):'<div class="empty-state"><strong>没有符合条件的工具</strong>试试放宽预算或网络条件，或换一个分类。</div>';reveal()};
  document.querySelectorAll('select').forEach(s=>s.onchange=go); go();
}
let companyRegion='all';
const ORDER=['chat','code','img','vid','audio','office','search','translate','agent'];
function browseTabs(which){
  const tab=(id,href,label)=>`<a class="browse-tab${which===id?' on':''}" href="${href}"${which===id?' aria-current="page"':''}>${label}</a>`;
  return `<div class="browse-tabs" role="navigation" aria-label="浏览方式">${tab('use','/#tools','按用途浏览')}${tab('company','/companies','按公司浏览')}</div>`;
}
function companyProducts(){
  return T.map(t=>({id:t.id,n:t.n,co:t.co,c:t.c,d:t.d,u:t.u,cn:t.cn==null?null:t.cn,f:t.f==null?null:t.f,old:t.old||FORMER[t.id]||'',src:t.added?'new':'site',freeNote:t.freeNote||''}));
}
function productsOf(co){return companyProducts().filter(p=>p.co===co)}
function sortedCompanies(region){
  const names=[...new Set(companyProducts().map(p=>p.co))];
  return names.filter(co=>region==='all'||((DOMESTIC.has(co)?'cn':'os')===region)).sort((a,b)=>{
    const diff=productsOf(b).length-productsOf(a).length;
    if(diff) return diff;
    const place=name=>DOMESTIC.has(name)?0:1;
    if(place(a)!==place(b)) return place(a)-place(b);
    return a.localeCompare(b,'zh');
  });
}
function regionOf(co){return DOMESTIC.has(co)?'国内':'海外'}
function productBadges(p){
  let html='';
  if(p.src==='new') html+=`<span class="co-badge co-new">新增</span>`;
  if(p.old) html+=`<span class="co-badge co-old">原名 ${esc(p.old)}</span>`;
  if(p.cn!=null&&CN[p.cn]) html+=`<span class="co-badge">${dot({cn:p.cn})}</span>`;
  if(p.f===1) html+=`<span class="co-badge co-free">有免费额度</span>`;
  else if(p.f===0) html+=`<span class="co-badge co-paid">无免费额度</span>`;
  else if(p.freeNote) html+=`<span class="co-badge co-free">${esc(p.freeNote)}</span>`;
  return html;
}
function officialLink(url){
  if(!/^https:\/\//.test(url)) return esc(url);
  return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a>`;
}
function productGuide(p){
  if(!p.id) return '';
  if(GUIDES[p.id]) return `<p class="co-plinks"><a class="co-more" href="${GUIDES[p.id]}">详细教程</a></p>`;
  return `<p class="co-plinks"><button type="button" class="co-more co-ask" data-tool="${esc(p.n)}">详细教程</button></p>`;
}
function productCard(p){
  const title=p.id?`<a class="co-pn" href="/tool/${p.id}">${esc(p.n)}</a>`:`<span class="co-pn">${esc(p.n)}</span>`;
  return `<article class="co-prod"><div class="co-pn-row">${title}${productBadges(p)}</div><p class="co-pd">作用：${esc(p.d)}</p><p class="co-pu">官网：${officialLink(p.u)}</p>${productGuide(p)}</article>`;
}
function companyCard(co){
  const list=productsOf(co);
  return `<a class="co-card" href="/companies/${encodeURIComponent(co)}"><span><span class="co-nm">${esc(co)}</span><span class="co-meta">${regionOf(co)} · ${list.map(p=>esc(p.n)).join('、')}</span></span><span class="co-cnt">${list.length} 款</span></a>`;
}
function drawCompanyLinks(){
  const svg=document.getElementById('co-links'),stage=document.getElementById('co-stage');
  if(!svg||!stage) return;
  if(innerWidth<=900){svg.innerHTML='';return}
  const sr=stage.getBoundingClientRect();
  if(!sr.width||!sr.height) return;
  svg.setAttribute('viewBox','0 0 '+sr.width+' '+sr.height);
  const pt=(el,side)=>{const r=el.getBoundingClientRect();const y=r.top+r.height/2-sr.top;const x=(side==='r'?r.right:side==='l'?r.left:r.left+r.width/2)-sr.left;return [x,y]};
  const pairs=[];
  const root=document.getElementById('co-root');
  const node=document.getElementById('co-node');
  if(node){
    pairs.push([root,'r',node,'l']);
    document.querySelectorAll('.co-cat').forEach(cat=>{
      pairs.push([node,'r',cat,'l']);
      cat.parentElement.querySelectorAll('.co-prod').forEach(prod=>pairs.push([cat,'r',prod,'l']));
    });
  }else{
    document.querySelectorAll('#co-left .co-card').forEach(el=>pairs.push([root,'l',el,'r']));
    document.querySelectorAll('#co-right .co-card').forEach(el=>pairs.push([root,'r',el,'l']));
  }
  svg.innerHTML=pairs.map(([a,sa,b,sb])=>{
    const [x1,y1]=pt(a,sa),[x2,y2]=pt(b,sb),mx=(x1+x2)/2;
    return `<path d="M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}" fill="none" stroke="#9fb08f" stroke-width="1.6"/>`;
  }).join('');
}
function scheduleCompanyLinks(){requestAnimationFrame(drawCompanyLinks)}
function renderCompanyOverview(){
  companyNarrow=innerWidth<=900;
  setHead('按公司浏览 AI · AI/HUB','按公司浏览 AI 产品。点开一家公司，会按对话、编程、绘图等用途列出它的 AI 产品。','/companies');
  const products=companyProducts();
  const names=sortedCompanies(companyRegion);
  const shown=names.reduce((sum,co)=>sum+productsOf(co).length,0);
  const mobile=innerWidth<=900;
  const filters=[['all','全部'],['cn','国内'],['os','海外']].map(([id,label])=>`<button type="button" class="browse-tab${companyRegion===id?' on':''}" data-co-region="${id}" aria-pressed="${companyRegion===id}">${label}</button>`).join('');
  let map;
  if(mobile){
    map=`<div class="co-ov co-stack"><div class="co-root" id="co-root"><b>AI 公司</b><small>${names.length} 家公司 · ${shown} 款产品</small></div><div class="co-col">${names.map(companyCard).join('')}</div></div>`;
  }else{
    const left=[],right=[];
    names.forEach((co,i)=>(i%2?right:left).push(co));
    map=`<div class="co-ov"><div class="co-col co-left" id="co-left">${left.map(companyCard).join('')}</div><div class="co-root" id="co-root"><b>AI 公司</b><small>${names.length} 家公司 · ${shown} 款产品</small></div><div class="co-col co-right" id="co-right">${right.map(companyCard).join('')}</div></div>`;
  }
  A.innerHTML=`<section class="co-page"><div class="eyebrow">TOOLS / BY COMPANY</div><h1 class="co-title">按公司浏览 AI</h1>
  <p class="co-sub">中心是「AI 公司」，外圈是各家公司。点开一家公司，会按对话、编程、绘图等用途列出它的 AI 产品。改过名的标出原名；工具库里已有介绍的，名称可以点进站内页面。</p>
  ${browseTabs('company')}
  <div class="co-filters" role="group" aria-label="按公司所在地筛选">${filters}<span class="co-filter-note">产品多的公司排在前面。国内 / 海外按公司所在地划分，和「大陆可用」不是同一件事。</span></div>
  <div class="co-stage" id="co-stage"><svg class="co-links" id="co-links" aria-hidden="true"></svg><div class="co-canvas">${map}</div></div>
  <p class="co-hint">点击任意公司查看它的产品 · 共 ${sortedCompanies('all').length} 家公司，${products.length} 款产品，与按用途浏览列出的是同一批。</p>
  <p class="co-hint">标「新增」的产品也已收入工具库。大陆可用和免费额度只在 2026-12-15 核对过官方页面时才标注。</p></section>`;
  scheduleCompanyLinks();
}
function renderCompany(co){
  companyNarrow=innerWidth<=900;
  const products=companyProducts();
  const list=productsOf(co);
  setHead(co+' 的 AI 产品 · AI/HUB',regionOf(co)+'公司 '+co+' 的 AI 产品：'+list.map(p=>p.n).join('、')+'。','/companies/'+encodeURIComponent(co));
  const cats=ORDER.filter(c=>list.some(p=>p.c===c));
  const rows=cats.map(c=>{
    const items=list.filter(p=>p.c===c);
    return `<div class="co-catrow"><div class="co-cat">${C[c]}<small>${items.length} 款</small></div><div class="co-prods">${items.map(productCard).join('')}</div></div>`;
  }).join('');
  const chips=sortedCompanies('all').map(name=>`<a class="co-chip${name===co?' on':''}" href="/companies/${encodeURIComponent(name)}"${name===co?' aria-current="page"':''}>${esc(name)}</a>`).join('');
  const mobile=innerWidth<=900;
  const body=mobile
    ? `<div class="co-cv co-stack"><a class="co-root" id="co-root" href="/companies"><b>${esc(co)}</b><small>返回全部公司</small></a><div class="co-cats">${rows}</div></div>`
    : `<div class="co-cv"><a class="co-root" id="co-root" href="/companies" title="返回全部公司"><b>AI 公司</b><small>点击返回</small></a><div class="co-node" id="co-node"><b>${esc(co)}</b><small>${list.length} 款产品 · ${cats.length} 个分类</small></div><div class="co-cats">${rows}</div></div>`;
  A.innerHTML=`<section class="co-page"><div class="eyebrow">TOOLS / BY COMPANY</div><h1 class="co-title">${esc(co)} 的 AI 产品</h1>
  <p class="co-sub">${regionOf(co)}公司 · ${esc(list.map(p=>p.n).join('、'))}。官网地址可以点击；已收入工具库的产品，名称链到站内介绍。</p>
  ${browseTabs('company')}
  <p class="co-back"><a class="browse-tab" href="/companies">← 返回全部公司</a></p>
  <div class="co-stage" id="co-stage"><svg class="co-links" id="co-links" aria-hidden="true"></svg><div class="co-canvas">${body}</div></div>
  <div class="co-switch"><span>切换公司：</span>${chips}</div>
  <p class="co-hint">共 ${sortedCompanies('all').length} 家公司，${products.length} 款产品</p></section>`;
  scheduleCompanyLinks();
}
function scrollBelowHeader(el){
  if(!el) return;
  const header=document.querySelector('.top');
  const sticky=header&&getComputedStyle(header).position==='sticky';
  const offset=sticky?header.offsetHeight+16:12;
  const top=Math.max(0, el.getBoundingClientRect().top+scrollY-offset);
  try{scrollTo({top, left:0, behavior:'instant'})}catch(error){scrollTo(0, top)}
}
function openCompanies(name){
  highlightNav('companies');
  if(!name){renderCompanyOverview();return}
  if(sortedCompanies('all').includes(name)){renderCompany(name);return}
  notFound();
}
const ORIGIN='https://toai.work';
const PAGE_TITLE=document.title;
const PAGE_DESC=(()=>{const el=document.querySelector('meta[name="description"]');return el?el.getAttribute('content')||'':''})();
const ROLE_IDS=['secretary','programmer','foreign-trade'];
function setMetaContent(sel,value){
  const el=document.querySelector(sel);
  if(el&&value) el.setAttribute('content',value);
}
function setHead(title,description,path){
  if(title) document.title=title;
  setMetaContent('meta[name="description"]',description);
  const canon=document.querySelector('link[rel="canonical"]');
  if(canon&&path) canon.setAttribute('href',ORIGIN+path);
  if(!path||path==='/') return;
  setMetaContent('meta[property="og:title"]',title);
  setMetaContent('meta[property="og:description"]',description);
  setMetaContent('meta[property="og:url"]',ORIGIN+path);
  setMetaContent('meta[name="twitter:title"]',title);
  setMetaContent('meta[name="twitter:description"]',description);
}
function decodePart(part){try{return decodeURIComponent(part)}catch(error){return part}}
function currentPath(){
  let path=location.pathname||'/';
  try{path=decodeURI(path)}catch(error){}
  path=path.replace(/\/+$/,'')||'/';
  if(path==='/') return '/';
  return '/'+path.split('/').filter(Boolean).map(part=>encodeURIComponent(decodePart(part))).join('/');
}
function canonicalPath(parts){
  const [p,id,extra]=parts;
  if(extra!==undefined) return null;
  if(!p) return '/';
  if(p==='companies'&&!id) return '/companies';
  if(p==='companies'&&id&&sortedCompanies('all').includes(id)) return '/companies/'+encodeURIComponent(id);
  if(p==='careers'&&!id) return '/careers';
  if(p==='tool'&&id&&T.some(t=>t.id===id)) return '/tool/'+encodeURIComponent(id);
  if(p==='role'&&id&&ROLE_IDS.includes(id)) return '/role/'+encodeURIComponent(id);
  return null;
}
function hrefRoute(href){
  if(!href) return null;
  const hashAt=href.indexOf('#');
  if(hashAt>=0){
    const frag=href.slice(hashAt);
    if(!frag.startsWith('#/')) return null;
    return frag.slice(2).split('/')[0]||'';
  }
  if(!href.startsWith('/')) return null;
  return href.split('#')[0].split('?')[0].split('/').filter(Boolean)[0]||'';
}
function highlightNav(activePath){
  document.querySelectorAll('.top .l').forEach(a=>{
    let route=hrefRoute(a.getAttribute('href')||'');
    if(route==='auth') route='account';
    a.classList.toggle('on',activePath!=null&&route===activePath);
  });
  document.querySelectorAll('.top [data-nav-drop]').forEach(drop=>{
    drop.classList.toggle('is-current',!!drop.querySelector('.l.on'));
  });
}
function notFound(){
  document.title='页面不存在 · AI/HUB';
  highlightNav(null);
  A.innerHTML=`<section class="pg"><span class="eyebrow">404 / NOT FOUND</span>
  <h1 class="big">页面不存在</h1>
  <p class="lead">没有找到这个地址。可以回到工具库，或从导航打开教程、对比和账号页面。</p>
  <div class="nx"><a href="/">← 返回工具库</a><a href="/#/tutorials">浏览场景教程 →</a></div></section>`;
}
function hashParts(){
  return location.hash.replace(/^#\/?/,'').split('/').filter(Boolean).map(decodePart);
}
function pathParts(){
  const path=currentPath();
  return path==='/'?[]:path.split('/').filter(Boolean).map(decodePart);
}
let routed=false;
function route(fromHashChange){
  cancelAnimationFrame(raf);
  const hash=location.hash;
  // #tools 这类页内锚点不是应用路由。以 #/ 开头的才是旧书签路由。
  const hashApp=hash==='#/'||hash.startsWith('#/');
  if(hashApp||!hash||hash==='#'){
    const parts=hashApp?hashParts():pathParts();
    const canon=canonicalPath(parts);
    if(canon&&currentPath()!==canon){
      const url=canon+(location.search||'');
      if(fromHashChange) location.assign(url);
      else location.replace(url);
      return;
    }
  }
  setHead(PAGE_TITLE,PAGE_DESC,'/');
  if(!hashApp&&hash&&hash!=='#'){
    if(!routed||!A.querySelector('#ix')) home();
    routed=true;
    highlightNav('');
    let anchorId=hash.slice(1);
    try{anchorId=decodeURIComponent(anchorId)}catch(error){anchorId=''}
    const target=document.getElementById(anchorId);
    if(target&&target.scrollIntoView) target.scrollIntoView();
    return;
  }
  scrollTo(0,0);
  routed=true;
  const parts=hashApp?hashParts():pathParts();
  const [p,id,extra]=parts;
  if(p==='companies'){if(extra!==undefined){notFound();return} openCompanies(id||'');return}
  if(extra!==undefined){notFound();return}
  const activePath=!p?'':p==='tutorial'?'tutorials':p==='role'?'careers':p==='auth'?'account':p;
  if(!p){highlightNav('');home();return}
  if(p==='use'){highlightNav('');home();requestAnimationFrame(()=>{scrollTo({top:0,left:0,behavior:'instant'});scrollBelowHeader(document.getElementById('tools'))});return}
  if(p==='tool'){if(id&&T.some(t=>t.id===id)){highlightNav(activePath);tool(id)}else notFound();return}
  if(p==='role'){if(id){highlightNav(activePath);roleGuide(id)}else notFound();return}
  if(p==='tutorial'){if(id==='creator'){highlightNav(activePath);creatorTutorial()}else notFound();return}
  if(p==='auth'){if(!id||id==='login'||id==='register'||id==='reset'){highlightNav(activePath);auth(id||'login')}else notFound();return}
  const pages={careers,tutorials,start,compare,pick,learn,member,account};
  if(pages[p]){highlightNav(activePath);pages[p]();return}
  notFound();
}
document.addEventListener('click',e=>{
  const ask=e.target.closest('.co-ask');
  if(ask){openHubAssistant(tutorialRequest(ask.dataset.tool));return}
  if(e.target.closest('.tool-guide-open')){openHubAssistant();return}
  const regionBtn=e.target.closest('[data-co-region]');
  if(regionBtn){companyRegion=regionBtn.dataset.coRegion;renderCompanyOverview();return}
  const c=e.target.closest('[data-c]'),m=e.target.closest('[data-m]'),p=e.target.closest('.pr');
  if(c){cat=c.dataset.c;list()}
  else if(m){const id=m.dataset.m;cmp=cmp.includes(id)?cmp.filter(x=>x!==id):[...cmp,id].slice(-3);compare()}
  else if(p&&navigator.clipboard){const tx=p.textContent;navigator.clipboard.writeText(tx).then(()=>{p.textContent='已复制 ✓';setTimeout(()=>p.textContent=tx,1200)}).catch(()=>{})}
});
addEventListener('hashchange',()=>route(true));
let companyResize=0,companyNarrow=null;
function companiesParts(){
  const hash=location.hash;
  const parts=(hash==='#/'||hash.startsWith('#/'))?hashParts():pathParts();
  if(hash.startsWith('#/')&&!hash.startsWith('#/companies')) return null;
  if(parts[0]!=='companies'||parts.length>2) return null;
  return parts;
}
addEventListener('resize',()=>{
  const parts=companiesParts();
  if(!parts) return;
  cancelAnimationFrame(companyResize);
  companyResize=requestAnimationFrame(()=>{
    const narrow=innerWidth<=900;
    if(narrow!==companyNarrow){if(parts[1]) renderCompany(parts[1]); else renderCompanyOverview()}
    else drawCompanyLinks();
  });
});

// ===== 首页背景：抖动（dither）噪声场 =====
const W=192,H=108,im=new ImageData(W,H),BY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5],still=matchMedia('(prefers-reduced-motion: reduce)').matches;
function dither(ms){
  const cv=$('#dz'); if(!cv)return;
  if(cv.width!==W){cv.width=W;cv.height=H}
  const t=ms*.0004,d=im.data;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    let v=Math.sin(x*.045+t)+Math.sin(y*.06-t*1.3)+Math.sin((x+y)*.03+t*.7)+Math.sin(Math.hypot(x-W*.65,y-H*.4)*.07-t*2);
    v=(v+4)/8; v*=v;
    const i=(y*W+x)*4,on=v>(BY[(y&3)*4+(x&3)]+.5)/16?255:0;
    d[i]=d[i+1]=d[i+2]=on; d[i+3]=on;
  }
  cv.getContext('2d').putImageData(im,0,0);
  if(!still)raf=requestAnimationFrame(dither);
}
route();
refreshAuthNavigation();
