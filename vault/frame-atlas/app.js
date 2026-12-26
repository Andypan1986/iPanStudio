'use strict'
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const paths={heart:'M20.8 4.9a5.6 5.6 0 0 0-7.9 0l-.9.9-.9-.9a5.6 5.6 0 0 0-7.9 7.9l8.8 8.4 8.8-8.4a5.6 5.6 0 0 0 0-7.9Z',shuffle:'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3.5-1.4 5-3.5M14 9c1-2 3-3 5-3h2m-3-3 3 3-3 3',down:'M12 3v18m-7-7 7 7 7-7',left:'M20 12H4m7 7-7-7 7-7',right:'M4 12h16m-7 7 7-7-7-7',chev:'m6 9 6 6 6-6',search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',x:'M5 5l14 14M5 19 19 5',arrow:'M5 19 19 5M6 5h13v13',zoom:'M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6',copy:'M8 8h13v13H8zM16 5V3H3v13h2',share:'M9 15l6-6M11 6l2-2a5 5 0 0 1 7 7l-3 3M13 18l-2 2a5 5 0 0 1-7-7l3-3'}
function icon(key){return '<i class="icon-'+key+'" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg></i>'}
all('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon))
const byId=id=>ATLAS.find(x=>x.id===id),detail=$('#detail'),zoom=$('#zoom'),intro=$('#info'),query=$('#query'),vol=$('#vol')
let favorites=new Set()
try{favorites=new Set(JSON.parse(localStorage.getItem('frame-atlas:saved')||'[]').filter(byId))}catch{}
let category='',onlyFav=false,selected=null,frame=0,mode=0,timer,cover=0,visited=false
const highlights=['216','218','219','215','217','201','204','108','209','214','103']
const preferred=['215','219','218','217','216','214','102','204','201','108','211','106','213','205','101','212','104','209','110','202','105','113','207','107','208','111','203','109','206','112','210','103'].map(byId).filter(Boolean)
const sorted=[...new Set([...preferred,...ATLAS])]
const num=i=>String(i).padStart(2,'0')
function notify(s){let t=$('#toast');clearTimeout(timer);(document.querySelector('dialog[open]')||document.body).appendChild(t);t.textContent=s;t.hidden=false;timer=setTimeout(()=>t.hidden=true,2000)}
async function copy(value,msg='已复制提示词'){
 let ok=false
 try{await navigator.clipboard.writeText(value);ok=true}catch{
 const t=document.createElement('textarea');t.value=value;t.style='position:fixed;left:0;bottom:0;opacity:0';(document.querySelector('dialog[open]')||document.body).appendChild(t);t.select();try{ok=document.execCommand('copy')}catch{}t.remove()}
 if(ok)notify(msg);else prompt('选择并复制内容',value)
}
function setCover(i){
 cover=(i+highlights.length)%highlights.length
 const a=byId(highlights[cover]),pic=$('#featured')
 pic.src=a.images[0].src;pic.alt=a.name;$('#caption').innerHTML=esc(a.name)+icon('arrow');$('#pos').textContent=num(cover+1)+' / '+num(highlights.length)
}
$('#prev').onclick=()=>setCover(cover-1);$('#next').onclick=()=>setCover(cover+1)
$('#cover').onclick=$('#caption').onclick=()=>openArt(highlights[cover])
function heart(x,full=false){const saved=favorites.has(x.id);return '<button data-fav="'+x.id+'" aria-pressed="'+saved+'" aria-label="'+(saved?'取消收藏':'收藏')+esc(x.name)+'" class="'+(full?'':'round')+'">'+icon('heart')+(full?(saved?'已收藏':'收藏画风'):'')+'</button>'}
function toggle(id){
 if(favorites.has(id))favorites.delete(id);else favorites.add(id)
 try{localStorage.setItem('frame-atlas:saved',JSON.stringify([...favorites]));notify(favorites.has(id)?'已加入我的收藏':'已取消收藏')}catch{notify('仅在当前页面暂存')}
 render()
 if(detail.open){const b=detail.querySelector('[data-fav]');b.outerHTML=heart(byId(id),true);detail.querySelector('[data-fav]').focus({preventScroll:true})}
}
const categories=['','本次新增',...new Set(ATLAS.map(x=>x.category))]
$('#cats').innerHTML=categories.map(c=>'<button data-cat="'+esc(c)+'">'+(c||'全部')+'</button>').join('')
function results(){
 let terms=query.value.trim().toLowerCase().split(/\s+/)
 return (vol.value?ATLAS:sorted).filter(a=>{
 if(onlyFav&&!favorites.has(a.id)||category&&(category==='本次新增'?!a.recent:a.category!==category)||vol.value&&a.id[0]!==vol.value)return false
 let hay=[a.name,a.category,a.en,...a.keys,a.caption,a.note,a.style,...a.scenes,...a.colors].join(' ').toLowerCase()
 return terms.every(t=>hay.includes(t))
 })
}
function render(){
 let list=results()
 $('#favNum').textContent=favorites.size;$('#saved').setAttribute('aria-pressed',onlyFav);$('#home').setAttribute('aria-pressed',!onlyFav)
 $('#shelf').textContent=onlyFav?'我的收藏':query.value.trim()?'搜索结果':category||'全部画风'
 $('#count').textContent=list.length
 all('[data-cat]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.cat===category))
 $('#grid').innerHTML=list.map(a=>'<article class="card"><a href="#style-'+a.id+'" data-id="'+a.id+'"><div class="art"><img loading="lazy" width="'+a.images[0].w+'" height="'+a.images[0].h+'" src="'+a.images[0].thumb+'" alt="'+esc(a.caption||a.name)+'"><span class="badge">VOL. 0'+a.id[0]+'　/　'+a.id.slice(1)+(a.recent?' · 新增':'')+(a.images.length>1?' · 双图':'')+'</span></div><h3>'+esc(a.name)+'</h3><div class="meta"><span>'+esc(a.keys.slice(0,3).join(' · '))+'</span><div class="swatches">'+a.colors.map(c=>'<i style="background:'+c+'"></i>').join('')+'</div></div></a>'+heart(a)+'</article>').join('')
 $('#empty').hidden=!!list.length
 $('#empty').innerHTML=(onlyFav&&!favorites.size?'点画面右上角的爱心，收藏喜欢的画风。':'没有找到匹配的画风，试试「剪纸」或「水粉」。')+'<button id="reset">浏览全部画风</button>'
 $('#reset').onclick=()=>reset(false)
}
function reset(saved=false){
 category='';query.value='';vol.value='';onlyFav=saved;render();$('#cats').scrollLeft=0;$('#browse').scrollIntoView()
}
function openArt(id){
 if(!byId(id))return
 visited=true
 history.pushState({style:id},'','#style-'+id);route()
}
function route(){
 const a=byId(location.hash.replace('#style-',''))
 if(zoom.open)zoom.close()
 if(!a){if(detail.open)detail.close();return}
 selected=a;frame=0;mode=0;showDetail()
}
function dismiss(){
 if(!detail.open)return
 detail.close()
 if(history.state?.style&&visited)history.back();else history.replaceState(null,'',location.pathname+location.search)
}
function change(step){
 const list=results(),idx=list.findIndex(a=>a.id===selected.id),pool=idx<0?sorted:list,index=idx<0?pool.indexOf(selected):idx
 if(!pool.length)return
 const a=pool[(index+step+pool.length)%pool.length]
 history.replaceState({style:a.id},'','#style-'+a.id);route()
}
function showDetail(){
 const a=selected,p=a.images[frame]
 const t=$('#toast');if(detail.contains(t)){t.hidden=true;document.body.appendChild(t)}
 detail.innerHTML='<button class="round close" data-close aria-label="关闭详情">'+icon('x')+'</button><div class="article"><div class="visual"><button class="full" aria-label="放大参考图"><img alt="'+esc(a.caption||a.name)+'" src="'+p.src+'" width="'+p.w+'" height="'+p.h+'">'+icon('zoom')+'</button>'+
 (a.images.length>1?'<div class="thumbs">'+a.images.map((img,i)=>'<button data-frame="'+i+'" aria-label="切换到参考图 '+(i+1)+'" aria-pressed="'+(frame===i)+'"><img alt="" src="'+img.thumb+'"></button>').join('')+'</div>':'')+
 '<div class="line"><span>'+(a.caption?'《'+esc(a.caption)+'》　':'')+p.w+' × '+p.h+'</span><a download="'+esc(a.name)+'-'+(frame+1)+'.'+p.src.split('.').pop()+'" href="'+p.src+'">下载原图 ↓</a></div><h3>美术拆解</h3><p>'+esc(a.note)+'</p><div class="line">'+a.colors.map(c=>'<button class="paint" title="复制 '+c+'" aria-label="复制色号 '+c+'" data-color="'+c+'"><i style="background:'+c+'"></i>'+c+'</button>').join('')+'</div></div><div class="ink"><div class="small">VOL. 0'+a.id[0]+'　/　'+a.id.slice(1)+'　·　'+a.category+'</div><h2 id="title">'+esc(a.name)+'</h2><div class="credits">'+esc(a.en)+'</div><div class="tabs">'+['通用风格','画面复现'+(a.images.length>1?' '+(frame+1):''),a.negative?'视频动态':'动态建议',...(a.negative?['负面词']:[])].map((s,i)=>'<button data-mode="'+i+'">'+s+'</button>').join('')+'</div><p id="copybody"></p><button id="copy" class="action">'+icon('copy')+'复制提示词</button><div class="line">'+heart(a,true)+'<button id="share">'+icon('share')+'复制链接</button></div><div class="line"><button id="earlier">'+icon('left')+'上一种</button><button id="later">下一种'+icon('right')+'</button></div></div></div>'
 $('.full').onclick=()=>{let im=$('#zoom img');im.src=p.src;im.alt=a.name;zoom.showModal()}
 $('#copy').onclick=()=>copy($('#copybody').textContent);if(location.protocol==='file:'){$('#share').innerHTML=icon('copy')+'复制名称';$('#share').onclick=()=>copy(a.name+' · '+a.en,'已复制画风名称')}else $('#share').onclick=()=>copy(location.href,'已复制画风链接')
 $('#earlier').onclick=()=>change(-1);$('#later').onclick=()=>change(1)
 $('#earlier').parentNode.hidden=results().length===1&&results()[0].id===a.id
 selectTab(mode);if(!detail.open)detail.showModal();detail.scrollTop=0
}
function selectTab(i){
 mode=i;const a=selected
 all('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.mode)===i))
 $('#copybody').textContent=[a.style,a.scenes[frame],a.video,a.negative][mode];$('#copybody').scrollTop=0
}
document.addEventListener('click',e=>{
 const target=e.target.closest('button,a');if(!target)return
 const d=target.dataset
 if(d.fav)toggle(d.fav)
 if(d.id&&!e.metaKey&&!e.ctrlKey){e.preventDefault();openArt(d.id)}
 if(d.cat!==undefined){category=d.cat;render()}
 if(d.mode!==undefined)selectTab(+d.mode)
 if(d.frame!==undefined){frame=+d.frame;mode=1;showDetail()}
 if(d.color)copy(d.color,'已复制 '+d.color)
 if(d.close!==undefined){const dlg=target.closest('dialog');if(dlg===detail)dismiss();else dlg.close()}
})
detail.oncancel=e=>{e.preventDefault();dismiss()}
for(const el of [detail,intro])el.onclick=e=>{if(e.target===el){const r=el.getBoundingClientRect();if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)el===detail?dismiss():el.close()}}
zoom.onclick=()=>zoom.close()
$('#home').onclick=()=>reset(false);$('#saved').onclick=()=>reset(true);$('#about').onclick=()=>intro.showModal()
$('.intro .action').onclick=e=>{e.preventDefault();reset(false)}
$('#toplink').onclick=e=>{e.preventDefault();window.scrollTo(0,0)}
$('#random').onclick=()=>{let pool=results();if(!pool.length)pool=sorted;openArt(pool[Math.floor(Math.random()*pool.length)].id)}
query.oninput=render;vol.onchange=render
document.addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey||zoom.open||intro.open)return
 if(detail.open){if(e.key==='ArrowLeft')change(-1);if(e.key==='ArrowRight')change(1)}
 else if(e.key==='/'&&document.activeElement!==query){e.preventDefault();query.focus()}
})
window.addEventListener('hashchange',route)
setCover(0);render();route()