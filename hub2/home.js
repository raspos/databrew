
/* Public home and deep links. Editing is restricted to the independent newsroom CMS. */
(() => {
'use strict';
const one=(s,r=document)=>r.querySelector(s);
const all=(s,r=document)=>Array.from(r.querySelectorAll(s));
const boards=all('main.artboard'),catalog=one('#catalog5');
const preview=new URLSearchParams(location.search).get('preview')==='desk';
const source=async file=>{
 try{
  const res=await fetch('hub2/'+file+'.json',{cache:'no-cache',signal:AbortSignal.timeout(5500)});
  if(!res.ok)throw Error('Unavailable: '+file);
  return await res.json();
 }catch{return null}
};
const order=(a,n)=>Array.isArray(a)&&a.length===n&&new Set(a).size===n&&a.every(i=>Number.isInteger(i)&&i>=0&&i<n)?a:Array.from({length:n},(_,i)=>i);
const day=new Intl.DateTimeFormat("ko-KR",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit",weekday:"short"}).formatToParts(new Date());
const p=k=>day.find(v=>v.type===k).value;
const date=[p("year"),p("month"),p("day")].join('.')+' '+p('weekday');
all('.when time,.count-date time').forEach(t=>t.textContent=date);
let edition={topics:order(null,6),stories:order(null,4),videos:order(null,4),pick:0,mags:[],first:0,speed:8};
const topics=all('.desktop .topic-btn').map(b=>[b.textContent]);
function jump(sel){
 const active=boards.find(b=>b.offsetWidth);
 const section=active&&one(sel,active);
 if(!section)return;
 section.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}
function route(){
 const key=location.hash.slice(1);
 const list=['directory','watch','sports','craft','watchdog','archive','main'].includes(key);
 const panel=one('#projects-panel'),front=one('#front-page');
 const entering=panel.hidden===list;
 if(catalog.open)catalog.close();
 if(entering||!list){
   panel.hidden=!list;front.hidden=list;
   one('#directory-style').media=list?'all':'not all';
   one('#home-style').media=list?'not all':'all';
 }
 if(entering||key==='home')window.scrollTo(0,0);
 if(['stories','videos','now','numbers','projects'].includes(key)) requestAnimationFrame(()=>jump('.'+key));
}
route();
window.addEventListener('hashchange',route);
 function openCatalog(command){
  const content=one('.catalog-content',catalog);
  const narrow=/^[0-5]$/.test(command);
  const groups=all('.topic-group',content);
  const query=one('input',catalog);
  query.value='';
  one('.find5',catalog).hidden=command!=='search';
  one('.mobnav',catalog).hidden=command!=='menu';
  const filter=()=>{
    let n=0;
    edition.topics.forEach(k=>{
      let group=one('[data-group="'+k+'"]',catalog);
      one('.cat-grid',catalog).append(group);
      const q=query.value.toLowerCase().replace(/\s+/g,'');
      const matches=all('a',group).filter(a=>{
       let ok=(!narrow||k===Number(command))&&(a.textContent+topics[k][0]+a.href).toLowerCase().replace(/\s+/g,'').includes(q);
       a.hidden=!ok;return ok;
      });
      n+=matches.length;group.hidden=!matches.length;
    });
    one('.cat-grid',catalog).classList.toggle('narrow5',narrow);
    one('.cat-title h3',content).firstChild.textContent=(narrow?topics[command][0]:command==='search'?'프로젝트 검색':'프로젝트')+' ';
    one('.cat-title span',content).textContent=n;one('.nothing',catalog).hidden=n>0;
  };
  query.oninput=filter;filter();catalog.showModal();catalog.scrollTop=0;
  if(command==='search')query.focus();
 }
 all('dialog').forEach(d=>{d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-dismiss]'))d.close()})});
 all('[data-discover]').forEach(b=>b.onclick=()=>openCatalog(b.dataset.discover));
 all('[data-jump]').forEach(b=>b.onclick=()=>{if(catalog.open)catalog.close();jump(b.dataset.jump)});

one('.all-index').addEventListener('click',()=>catalog.close());
function apply(root,library){
 const {reg,features}=library;
 const f=features[edition.pick]||features[0],id=f[0],project=reg[id];
 const el=s=>one(s,root);
 if(!project)return;
 const head=(edition.headline||'').trim()||f[1];
 const deck=(edition.deck||'').trim()||f[2];
 el('.feature').setAttribute('aria-label','오늘의 특집 · '+project.title);
 el('.kicker span').textContent=project.title;
 el('.feature h1').textContent=head;
 el('.feature .deck').textContent=deck;
 if(edition.pick){
  const poster = id==='parcel'||id==='politube';
  const art=el('.hero-art');
  art.src=(poster?'thumbs/magazine/':'thumbs/')+project.img+'.webp';
  if(poster){art.style.objectFit='contain';art.style.background='#062433'}
  el('.hero-art').alt=project.title;
  el('.hero-link').href=el('.cta').href=project.url;
  el('.cta').firstChild.textContent=f[3];
  all('.parts>div',root).forEach((row,i)=>{
    one('b',row).textContent=f[4+i*2];row.childNodes[1].textContent=f[8];one('span',row).textContent=f[5+i*2]
  });
  el('.ratio div').style.width=100*Number(f[4])/(Number(f[4])+Number(f[6]))+'%';
  el('.split').setAttribute('aria-label',el('.parts').textContent);
 }
 const buttons=all('.topic-btn',root);
 edition.topics.forEach(i=>el('.categories').append(buttons[i]));
 all('.magazine',root).forEach((a,i)=>{
  let key=edition.mags[i];
  if(!Object.hasOwn(reg,key))return;
  const target=reg[key];a.href=target.url;
  const img=one('img',a);img.src='thumbs/magazine/'+target.img+'.webp';img.alt=target.title;
 });
}
async function start(){
 const [library,base,daily,data]=await Promise.all(['library','edition','daily','metrics'].map(source));
 let draft=base||{};
 if(preview){
  one('#preview-note').hidden=false;
  try{
   const temp=JSON.parse(sessionStorage.getItem('databrew-hub-preview'));
   if(!temp)throw Error('Preview not found');
   draft=temp;
  }catch{one('#preview-note').textContent='저장된 초안이 없습니다. 현재 발행된 지면을 표시합니다.'}
 }
 const lead=draft.auto&&daily?daily:draft;
 edition={
   first:Number.isInteger(draft.first)&&draft.first>=0&&draft.first<=3?draft.first:0,
   speed:[0,8,12,16].includes(draft.speed)?draft.speed:8,
   pick:Number.isInteger(lead.pick)&&library?.features[lead.pick]?lead.pick:0,
   headline:typeof lead.headline==='string'?lead.headline.slice(0,90):'',
   deck:typeof lead.deck==='string'?lead.deck.slice(0,240):'',
   mags:Array.isArray(draft.mags)&&new Set(draft.mags).size===3?draft.mags:[],
   topics:order(draft.topics,6),stories:order(draft.stories,4),videos:order(draft.videos,4)
 };
 if(library)boards.forEach(root=>apply(root,library));
 if(window.dbFeeds)boards.forEach(b=>window.dbFeeds(b,edition));
 if(window.dbWatch)window.dbWatch(data||{},edition);
}
start();
})();
