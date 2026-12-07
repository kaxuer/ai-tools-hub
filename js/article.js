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
})();
