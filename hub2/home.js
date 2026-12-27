
/* Public home and deep links. Editing is restricted to the independent newsroom CMS. */
(() => {
'use strict';
const one=(s,r=document)=>r.querySelector(s);
const all=(s,r=document)=>Array.from(r.querySelectorAll(s));
const boards=all('main.artboard'),catalog=one('#catalog5');
const preview=new URLSearchParams(location.search).get('preview')==='desk';
const source=async file=>{
 try{
  const res=await fetch('hub2/'+file+'.json?edition='+Math.floor(Date.now()/60000),{cache:'no-store',signal:AbortSignal.timeout(5500)});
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
 const list=['directory','watch','sports','craft','watchdog','archive','atlas','lab','main'].includes(key);
 const panel=one('#projects-panel'),front=one('#front-page');
 const entering=panel.hidden===list;
 if(catalog.open)catalog.close();
 if(entering||!list){
   panel.hidden=!list;front.hidden=list;
   one('#directory-style').media=list?'all':'not all';
   one('#home-style').media=list?'not all':'all';
 }
 if(entering||key==='home')window.scrollTo(0,0);
 if(['atlas','lab','archive','watch','sports','craft','watchdog'].includes(key))requestAnimationFrame(()=>document.getElementById(key)?.scrollIntoView({block:'start'}));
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
function apply(root,library,preserveInitialLead=false){
 const {reg,features}=library;
 const f=features[edition.pick]||features[0], dynamic=edition.featured;
 const id=dynamic?.id && Object.hasOwn(reg,dynamic.id) ? dynamic.id : f[0], project=reg[id];
 const el=s=>one(s,root);
 if(!project)return;
 if(!preserveInitialLead){
 const head=(edition.headline||'').trim()||f[1];
 const deck=(edition.deck||'').trim()||f[2];
 el('.feature').setAttribute('aria-label','오늘의 특집 · '+project.title);
 el('.kicker span').textContent=project.title;
 el('.feature .lead-heading').textContent=head;
 el('.feature .deck').textContent=deck;
 el('.edition-date').textContent=edition.date||date;
 el('.edition-date').dateTime=edition.date||'';
 const art=el('.hero-art'), credit=el('.hero-credit'), asset=dynamic?.lead_art||project.lead_art;
 const existing=id==='mlb'?'hub2/park.webp':('thumbs/magazine/'+project.img+'.webp');
 const heroCover=!dynamic?.lead_art&&project.covers?.hero;
 const hasLead=asset && typeof asset.src==='string' && /^hub2\/lead\/[a-z0-9_-]+\.webp$/.test(asset.src);
 function useExisting(){
   art.onerror=null;
   art.removeAttribute('width');art.removeAttribute('height');
   art.alt=id==='mlb'?'다저스 유니폼을 입은 박찬호와 야구장 일러스트':project.title+' 프로젝트 대표 이미지';
   art.src=existing;
   if(credit)credit.hidden=true;
 }
 if(heroCover){
   art.alt=asset?.alt||project.title+' 프로젝트 대표 이미지';
   art.width=1035;art.height=666;
   if(credit)credit.hidden=asset?.ai_generated!==true;
   art.onerror=useExisting;art.src=heroCover;
 }else if(hasLead){
   art.alt=asset.alt||project.title+' 특집 일러스트';
   if(Number.isInteger(asset.width)&&Number.isInteger(asset.height)&&asset.width>0&&asset.height>0){
     art.width=asset.width;art.height=asset.height;
   }
   if(credit)credit.hidden=asset.ai_generated!==true;
   art.onerror=useExisting;
   art.src=asset.src;
 }else useExisting();
 el('.hero-link').href=el('.cta').href=project.url;
 el('.cta').firstChild.textContent=dynamic?'프로젝트 열기':f[3];
 const box=el('.lead-metric'), split=el('.split');
 if(dynamic){
   split.hidden=true;box.hidden=!dynamic.metric;
   one('b',box).textContent=dynamic.metric||'';
   one('span',box).textContent=dynamic.metric_label||'';
   one('small',box).textContent=dynamic.detail||'';
 }else{
   box.hidden=true;split.hidden=false;
   all('.parts>div',root).forEach((row,i)=>{
     one('b',row).textContent=f[4+i*2];row.childNodes[1].textContent=f[8];one('span',row).textContent=f[5+i*2]
   });
   el('.ratio div').style.width=100*Number(f[4])/(Number(f[4])+Number(f[6]))+'%';
   split.setAttribute('aria-label',el('.parts').textContent);
 }
 }
 const buttons=all('.topic-btn',root);
 edition.topics.forEach(i=>el('.categories').append(buttons[i]));
 if(preserveInitialLead)return;
 const cards=edition.recommendations||[];
 if(cards.length===6&&new Set(cards.map(c=>c.id)).size===6&&cards.every(c=>Object.hasOwn(reg,c.id))){
   const updateCard=(element,card,main)=>{
     const registered=reg[card.id], link=main?one('.long-main',element):element;
     element.setAttribute('aria-label',registered.title);link.href=registered.url;
     const image=one('img',element), slot=main?(root.classList.contains('mobile')?'wide':'main'):'compact';
     image.onerror=()=>{image.onerror=null;image.src='thumbs/magazine/'+registered.img+'.webp';};
     image.src=registered.covers?.[slot]||(slot==='wide'?card.image_mobile:card.image)||card.image;
     image.alt=registered.title+' 프로젝트 대표 이미지';
     one('.series-line b',element).textContent=registered.series;
     one('.series-line span',element).textContent=card.category;
     one('h3',element).textContent=registered.title;
     if(main){one('h4',element).textContent=card.headline;one('p',element).textContent=card.description;one('.proj-link',element).firstChild.textContent='프로젝트 열기';}
     else one('p',element).textContent=card.headline;
   };
   const main=el('.long-pick'), compact=all('.compact-pick',root);
   const complete=(c,selectors)=>c&&selectors.every(sel=>one(sel,c));
   const shared=['img','.series-line b','.series-line span','h3','p'];
   if(compact.length===2&&complete(main,[...shared,'.long-main','h4','.proj-link'])&&compact.every(c=>complete(c,shared))){
     updateCard(main,cards[0],true);
     compact.forEach((c,i)=>updateCard(c,cards[i+1],false));
   }
 }
 all('.magazine',root).forEach((a,i)=>{
  let key=edition.manualMags?edition.mags[i]:(cards.length===6?cards[i+3].id:edition.mags[i]);
  if(!Object.hasOwn(reg,key))return;
  const target=reg[key];a.href=target.url;
  const img=one('img',a);img.onerror=()=>{img.onerror=null;img.src='thumbs/magazine/'+target.img+'.webp';};img.src=target.covers?.banner||'thumbs/magazine/'+target.img+'.webp';img.alt=target.title;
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
 const reserved=new Set([lead.featured?.id,...(lead.recommendations||[]).slice(0,3).map(p=>p.id)]);
 const manualMags=draft.mags_override===true&&Array.isArray(draft.mags)&&draft.mags.length===3&&new Set(draft.mags).size===3&&draft.mags.every(id=>library?.reg&&Object.hasOwn(library.reg,id)&&(!draft.auto||!reserved.has(id)));
 edition={
   first:Number.isInteger(draft.first)&&draft.first>=0&&draft.first<=3?draft.first:0,
   speed:[0,8,12,16].includes(draft.speed)?draft.speed:8,
   pick:Number.isInteger(lead.pick)&&library?.features[lead.pick]?lead.pick:0,
   headline:typeof lead.headline==='string'?lead.headline.slice(0,90):'',
   deck:typeof lead.deck==='string'?lead.deck.slice(0,240):'',
   manualMags,
   mags:manualMags?draft.mags:Array.isArray(lead.mags)&&lead.mags.length===3&&new Set(lead.mags).size===3?lead.mags:(Array.isArray(draft.mags)&&new Set(draft.mags).size===3?draft.mags:[]),
   featured:draft.auto&&lead.featured?lead.featured:(!draft.auto && library?.reg && Object.hasOwn(library.reg, draft.feature_id) ? {id:draft.feature_id} : null),
   recommendations:draft.auto&&Array.isArray(lead.recommendations)?lead.recommendations:[],
   date:lead.date||daily?.date||'',
   video_ids:draft.auto&&!preview?lead.video_ids:[],
   topics:order(draft.topics,6),stories:order(draft.stories,4),videos:order(draft.videos,4)
 };
 // On a failed edition fetch, leave the published first-render lead intact.
 const preserveInitialLead=!preview&&(!base||(base.auto&&!daily));
 // Independent modules must not block the public feeds if a card fails.
 const safely=(name,fn)=>{try{fn()}catch(error){console.error('databrew '+name,error)}};
 if(library)boards.forEach(root=>safely('edition',()=>apply(root,library,preserveInitialLead)));
 if(window.dbFeeds)boards.forEach(b=>safely('feeds',()=>window.dbFeeds(b,edition)));
 if(data)all('[data-metric-id]').forEach(el=>safely('metric',()=>{const v=data[el.dataset.metricId];if(!v?.value||!v.as_of)return;one('b',el).textContent=v.value+(v.unit||'');one('span',el).textContent=v.label+' · '+v.as_of.slice(5).replace('-','.')+' 기준'+(v.status==='ok'?'':' · 갱신 지연');}));
 if(window.dbWatch)safely('watch',()=>window.dbWatch(data||{},edition));
}
start();
})();
