(()=>{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}},put=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
// 阅读进度条
const bar=$('.progress');
addEventListener('scroll',()=>{const h=document.documentElement;bar.style.width=Math.min(100,h.scrollTop/((h.scrollHeight-h.clientHeight)||1)*100)+'%'},{passive:true});
// 难度筛选：新手 / 有基础 / 全部
const setLv=v=>{document.body.dataset.lv=v;$$('.lvl button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));put('lv',v)};
setLv(get('lv')||'all');
$$('.lvl button').forEach(b=>b.onclick=()=>setLv(b.dataset.v));
// 点击复制提示词
$$('.pr').forEach(p=>p.onclick=()=>{
  if(!navigator.clipboard)return;
  navigator.clipboard.writeText(p.innerText).then(()=>{p.classList.add('ok');setTimeout(()=>p.classList.remove('ok'),1400)}).catch(()=>{});
});
// 练习与自测：勾选状态保存在本机浏览器
const boxes=$$('input[data-k]'),pre='ck:'+location.pathname+':';
const count=()=>{const d=$('#done');if(d)d.textContent='已完成 '+boxes.filter(b=>b.checked).length+' / '+boxes.length+' 项练习与自测'};
boxes.forEach(b=>{b.checked=get(pre+b.dataset.k)==='1';b.onchange=()=>{put(pre+b.dataset.k,b.checked?'1':'0');count()}});
count();
// 目录高亮
const links=$$('.toc a[href^="#s"]');
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)links.forEach(a=>a.classList.toggle('on',a.getAttribute('href')==='#'+e.target.id))}),{rootMargin:'-20% 0px -70% 0px'});
$$('article section').forEach(s=>io.observe(s));
async function setupMemberGate(){
  const article=$('article');
  if(!article)return;
  let signedIn=false,checkError='';
  try{
    const response=await fetch('/api/account',{credentials:'same-origin'});
    if(response.status===401){
      signedIn=false;
    }else if(!response.ok){
      throw new Error(`账号状态检查失败（HTTP ${response.status}）。`);
    }else{
      const result=await response.json();
      if(!result.user)throw new Error('账号状态响应缺少用户信息。');
      signedIn=true;
    }
  }catch(error){
    checkError=error instanceof Error?error.message:String(error);
    console.error('Unable to check tutorial access:',error);
  }
  const authLink=$('.auth-link');
  if(authLink)authLink.hidden=signedIn;
  if(signedIn)return;
  const sections=$$('section',article);
  if(sections.length<2){
    console.error('Tutorial member gate needs at least two article sections.');
    return;
  }
  const heights=sections.map(section=>section.getBoundingClientRect().height);
  const total=heights.reduce((sum,height)=>sum+height,0);
  let cumulative=0,cutoff=1,bestDistance=Infinity;
  for(let i=1;i<sections.length;i++){
    cumulative+=heights[i-1];
    const distance=Math.abs(cumulative-total*.55);
    if(distance<bestDistance){bestDistance=distance;cutoff=i}
  }
  const lockedIds=new Set(sections.slice(cutoff).map(section=>section.id));
  const lockedContent=document.createElement('div');
  lockedContent.className='member-locked-preview';
  lockedContent.setAttribute('aria-hidden','true');
  lockedContent.setAttribute('inert','');
  let node=sections[cutoff];
  while(node){
    const next=node.nextSibling;
    lockedContent.appendChild(node);
    node=next;
  }
  const gate=document.createElement('div');
  gate.className='member-gate';
  gate.id='member-gate';
  gate.innerHTML='<div class="member-gate-panel"><h2>后续内容已隐藏</h2><p></p><div class="member-gate-actions"><a class="btn" href="/#/auth/register">注册/登录后继续阅读</a><a href="/#/auth/login">已有账号？登录</a></div><button class="member-gate-retry" type="button">我已登录，重新检查</button></div>';
  gate.querySelector('p').textContent=checkError
    ?`暂时无法确认登录状态：${checkError}`
    :'免费注册或登录账号，即可继续阅读完整教程。';
  gate.querySelector('.member-gate-retry').addEventListener('click',()=>location.reload());
  const locked=document.createElement('div');
  locked.className='member-locked';
  locked.append(lockedContent,gate);
  article.appendChild(locked);
  $$('.toc a[href^="#s"]').forEach(link=>{
    if(lockedIds.has(link.hash.slice(1))){
      link.href='#member-gate';
      link.classList.add('member-locked-link');
      link.title='注册或登录后查看';
    }
  });
}
setupMemberGate();
})();
