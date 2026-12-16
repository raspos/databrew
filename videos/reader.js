(() => {
 'use strict';
 const $ = id => document.getElementById(id);
 const video = $('movie'), script = $('script');
 const pad = n => String(n).padStart(2, '0');
 const clock = n => Math.floor(n/60) + ':' + pad(Math.floor(n % 60));
 const norm = value => value.toLocaleLowerCase().replace(/\s/g,'');
 const node = (tag,text) => {const el=document.createElement(tag); if(text!=null) el.textContent=text; return el;};
 const local = location.protocol==='file:';
 const feed = new URL(document.querySelector('link[rel="alternate"][type="application/json"]')?.href || 'feed.json', location.href);
 const assets = new URL('.', feed);
 const link = path => {
   if(!path) return '';
   try{
     const u = new URL(path,assets);
     if(u.protocol==='https:' || (u.protocol===location.protocol && u.origin===location.origin)) return u.href;
   }catch{}
   return '';
 };
 let entries=[], selected, visible=[], topic='', limit=10, subtitleIndex=-1;
 let generation=0, manualUntil=0, pending=null, localTrack=null;
 function parseVtt(raw) {
   const seconds = s=>s.replace(',','.').split(':').reduce((a,x)=>a*60+Number(x),0);
   return raw.trim().split(/\r?\n\s*\n/).flatMap(block=>{
     const lines=block.split(/\r?\n/), idx=lines.findIndex(x=>x.includes('-->'));
     if(idx<0)return [];
     const [a,b]=lines[idx].split(/\s+-->\s+/);
     if(!b)return [];
     const start=seconds(a), end=seconds(b.split(/\s/)[0]), text=lines.slice(idx+1).join(' ').replace(/<[^>]+>/g,'').trim();
     return Number.isFinite(start)&&end>start&&text?[{start,end,text}]:[];
   });
 }
 async function load() {
   // The local collection is embedded at build time. Online feeds never expose drafts.
   let rows=[];
   if (Array.isArray(window.__videosPreview) && local) rows=window.__videosPreview;
   else if(Array.isArray(window.__videosPublished))rows=window.__videosPublished.filter(x=>x.status==='published');
   else{
     const seen=new Set();
     let url=feed.href;
     while(url&&!seen.has(url)){
       seen.add(url);
       const response=await fetch(url,{cache:'no-cache'});
       if(!response.ok)throw Error('feed');
       const page=await response.json();
       rows.push(...page.items.filter(x=>x.status==='published'));
       url=/^feed-\d+\.json$/.test(page.older)?new URL(page.older,assets).href:null;
     }
   }
   const ids=new Set();
   entries=rows.filter(x=>{
     if(!/^[a-z0-9][a-z0-9_-]*$/.test(x.contentId)||ids.has(x.contentId)||!x.title||!x.seriesName||!link(x.videoUrl)||!link(x.thumbnailUrl))return false;
     ids.add(x.contentId);return true;
   });
   if(!entries.length)throw Error('empty');
   $('state').hidden=true;
   for(const id of ['watch','controls','all']) $(id).hidden=false;
   const sets=new Map(entries.map(x=>[x.seriesId,x.seriesName]));
   function tab(parent,k,title,fn){
     const btn=node('button',title);btn.dataset.id=k;btn.onclick=fn;parent.append(btn);
   }
   tab($('filters'),'','전체',()=>filter(''));
   for(const [id,title] of sets){
     tab($('series'),id,title,()=>{
       const item=entries.find(x=>x.seriesId===id && x.episode===selected.episode)||entries.find(x=>x.seriesId===id);
       $('q').value='';filter(id);navigate(item,false);
     });
     tab($('filters'),id,title,()=>filter(id));
   }
   $('q').oninput=()=>filter(topic);
   $('sort').onchange=()=>filter(topic);
   $('more').onclick=()=>{limit+=10;grid()};
   filter('');route();
   addEventListener('hashchange',route);
   // Fetch text tracks for searching only. Video files are loaded on a play or seek gesture.
   const pendingRows=entries.filter(x=>!x.cues&&link(x.captionsUrl));
   async function lyrics(){
     while(pendingRows.length){
       const item=pendingRows.shift();
       try{const r=await fetch(link(item.captionsUrl));if(r.ok)item.cues=parseVtt(await r.text());}catch{}
       if(selected===item)transcript();
     }
   }
   await Promise.all(Array.from({length:3},lyrics));
   if($('q').value)filter(topic);
 }
 function filter(k){
   topic=k;limit=10;
   for(const b of $('filters').children)b.setAttribute('aria-pressed',String(b.dataset.id===topic));
   grid();
 }
 function grid(){
   const term=norm($('q').value);
   visible=entries.filter(x=>(!topic||x.seriesId===topic)&&norm([x.title,x.episode,x.seriesName,x.country,x.subtitle,...(x.cues||[]).map(c=>c.text)].join(' ')).includes(term));
   if($('sort').value!=='default') visible.sort((a,b)=>($('sort').value==='asc'?1:-1)*(Number(a.episode)-Number(b.episode)));
   $('count').textContent=visible.length+'편';$('empty').hidden=!!visible.length;
   $('tiles').replaceChildren(...visible.slice(0,limit).map(x=>{
     const li=node('li'),a=node('a'),poster=node('span'),img=node('img');
     a.href='#'+x.contentId;
     a.addEventListener('click',e=>{
       if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
       e.preventDefault();navigate(x,true);
     });
     poster.className='cover';img.alt='';img.loading='lazy';img.width=432;img.height=768;img.src=link(x.thumbnailUrl);
     poster.append(img,node('time',clock(Math.round(x.duration))));
     a.append(poster,node('small',x.seriesName+' · '+x.episode),node('b',x.title));
     li.append(a);return li;
   }));
   $('more').hidden=visible.length<=limit;
   indicator();
 }
 function route(){
   if(location.hash==='#all'||location.hash==='#top'){
     if(!selected)show(entries[0]);
     if(location.hash==='#all')$('all').scrollIntoView();
     return;
   }
   const item=entries.find(x=>x.contentId===location.hash.slice(1))||entries[0];
   if(selected!==item)show(item);
   if(location.hash) $('watch').scrollIntoView();
 }
 function navigate(item,scroll){
   if(!item)return;
   if(location.hash!=='#'+item.contentId)history.pushState({},'', '#'+item.contentId);
   if(selected!==item)show(item);
   if(scroll){$('watch').scrollIntoView();$('title').focus({preventScroll:true})}
 }
 function subset(){return visible.includes(selected)?visible:entries}
 function indicator(){
   if(!selected)return;
   const rows=subset(),i=rows.indexOf(selected);
   $('position').textContent=pad(i+1)+' / '+pad(rows.length);
   $('previous').disabled=i===0;$('next').disabled=i>=rows.length-1;
   for(const a of $('tiles').querySelectorAll('a'))a.setAttribute('aria-current',String(a.hash==='#'+selected.contentId));
 }
 for(const [id,delta] of [['previous',-1],['next',1]])$(id).onclick=()=>{
   const rows=subset();navigate(rows[rows.indexOf(selected)+delta],true);
 };
 function transcript(){
   script.replaceChildren();subtitleIndex=-1;manualUntil=0;
   const cues=selected.cues||[];
   $('hint').hidden=!cues.length;
   if(!cues.length){script.textContent=selected.subtitle||'';return}
   for(const cue of cues){
     const b=node('button');b.className='cue';b.append(node('span',clock(cue.start)),node('span',cue.text));
     b.onclick=()=>{
       manualUntil=0;play(cue.start);
       if(matchMedia('(max-width:720px)').matches && video.getBoundingClientRect().top<0)
         $('watch').scrollIntoView({block:'start'});
     };script.append(b);
   }
   script.scrollTop=0;follow();
 }
 function follow(){
   if(!selected?.cues)return;
   const i=selected.cues.findIndex(c=>c.start<=video.currentTime&&video.currentTime<c.end);
   if(i===subtitleIndex)return;
   if(subtitleIndex>=0)script.children[subtitleIndex]?.removeAttribute('aria-current');
   subtitleIndex=i;
   if(i<0)return;
   const b=script.children[i];if(!b)return;
   b.setAttribute('aria-current','true');
   if(Date.now()<manualUntil||script.scrollHeight<=script.clientHeight)return;
   const rect=b.getBoundingClientRect(),holder=script.getBoundingClientRect();
   if(rect.top<holder.top||rect.bottom>holder.bottom)script.scrollTop+=rect.top-holder.top-54;
 }
 for(const ev of ['wheel','touchmove'])script.addEventListener(ev,()=>manualUntil=Date.now()+4000,{passive:true});
 function show(item){
   selected=item;generation++;pending=null;
   video.pause();video.controls=false;video.removeAttribute('src');video.replaceChildren();
   if(localTrack){
     localTrack.mode='hidden';
     for(const c of Array.from(localTrack.cues||[]))localTrack.removeCue(c);
   }
   video.poster=link(item.thumbnailUrl);video.load();video.setAttribute('aria-label',item.title);
   $('play').hidden=false;$('state').hidden=true;
   $('watch').dataset.series=item.seriesId;
   $('title').textContent=item.title;$('show').textContent=item.seriesName;
   $('num').textContent=item.episode+'편';$('date').textContent=item.publishedAt?.replaceAll('-','.')||'';
   $('country').textContent=item.country||'';
   document.title=item.title+' | VIDEOS · databrew';
   const dest=link(item.relatedUrl),visit=$('visit');visit.hidden=!dest;visit.href=dest;
   visit.textContent=(item.relatedLabel||item.seriesName+' 바로가기')+' ↗';
   visit.onclick=()=>{video.pause();window.__databrewAnalytics?.track?.('internal_project_click',{feature_id:'video_related',content_id:item.contentId,target_project_id:item.relatedProjectId})};
   const target=new URL(link(item.videoUrl));
   const remote=target.origin!==location.origin;
   $('save').hidden=!item.allowDownload||(remote&&target.origin!==assets.origin);
   $('save').href=link(item.videoUrl);
   $('save').textContent='MP4 저장 ↓';
   $('save').onclick=remote ? async e=>{
     e.preventDefault();
     const button=$('save');
     if(button.hasAttribute('aria-busy'))return;
     button.setAttribute('aria-busy','true');button.textContent='저장 중…';
     try{
       const response=await fetch(target.href);
       if(!response.ok)throw Error('download');
       const href=URL.createObjectURL(await response.blob()),a=node('a');
       a.href=href;a.download=item.contentId+'.mp4';a.click();
       setTimeout(()=>URL.revokeObjectURL(href),30000);
     }catch{
       if(selected===item){$('state').textContent='저장하지 못했습니다. 다시 시도해 주세요.';$('state').hidden=false}
     }finally{button.removeAttribute('aria-busy');button.textContent='MP4 저장 ↓'}
   }:null;
   for(const b of $('series').children)b.setAttribute('aria-pressed',String(b.dataset.id===item.seriesId));
   transcript();indicator();
 }
 function play(at){
   $('play').hidden=true;video.controls=true;
   if(!video.hasAttribute('src')){
     const item=selected,n=generation;
     if(!local && new URL(link(item.videoUrl)).origin!==location.origin)video.crossOrigin='anonymous';
     else video.removeAttribute('crossorigin');
     if(!local&&link(item.captionsUrl)){
       const track=node('track');track.kind='captions';track.srclang='ko';track.label='한국어';track.src=link(item.captionsUrl);video.append(track);
     }
     video.src=link(item.videoUrl);
     if(local && typeof VTTCue==='function'){
       const tr=localTrack||(localTrack=video.addTextTrack('captions','한국어','ko'));
       tr.mode='hidden';for(const c of item.cues||[])tr.addCue(new VTTCue(c.start,c.end,c.text));
     }
     video.onplaying=()=>{if(n===generation)window.__databrewAnalytics?.track?.('feature_use',{feature_id:'video_play',content_id:item.contentId});video.onplaying=null};
   }
   if(at!=null){if(video.readyState)video.currentTime=at;else pending=at}
   video.play().catch(()=>{if(video.paused)$('play').hidden=false});
 }
 video.onloadedmetadata=()=>{if(pending!==null){video.currentTime=pending;pending=null}};
 $('play').onclick=()=>play();
 video.ontimeupdate=video.onseeked=follow;
 video.onerror=()=>{if(video.hasAttribute('src')){$('state').textContent='영상을 재생할 수 없습니다.';$('state').hidden=false}};
 load().catch(()=>{$('state').textContent='영상 목록을 열 수 없습니다. 잠시 후 다시 시도해 주세요.';$('state').hidden=false});
})();
