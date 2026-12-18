/* WATCH. The last verified edition remains readable during a feed interruption. */
(() => {
'use strict';
const cG='#8ED7C2',cP='#F2C4A0';
const pages4=[
 {
  "topic": "스포츠",
  "items": [
   {
    "id": "son7",
    "brand": "손흥민 골 기념관",
    "label": "프로 데뷔 이후 클럽·대표팀 득점",
    "value": "304",
    "unit": "골",
    "note": "클럽 245골 · 국가대표 59골",
    "stamp": "11.29 기준",
    "kind": "columns",
    "desc": "2020년부터 2026년까지 연도별 득점",
    "series": [
     22,
     21,
     25,
     27,
     22,
     19,
     16
    ],
    "ticks": [
     "20",
     "21",
     "22",
     "23",
     "24",
     "25",
     "26"
    ],
    "suffix": "년"
   },
   {
    "id": "seyoung",
    "brand": "안세영 아카이브",
    "label": "2026년 아카이브 수록 경기 승률",
    "value": "98.6",
    "unit": "%",
    "note": "69경기 중 68승 1패",
    "stamp": "11.08까지",
    "kind": "line",
    "desc": "2020~2026년 연간 수록 경기 승률",
    "series": [
     63.6,
     82.9,
     78.7,
     89.6,
     88.6,
     95.7,
     98.6
    ],
    "ticks": [
     "2020년",
     "2026년"
    ]
   },
   {
    "id": "ewar",
    "brand": "E-WAR",
    "label": "기대 대비 WAR 1위, KT 최원준",
    "value": "+5.44",
    "unit": "승",
    "note": "기대 WAR 1.38 → 실제 6.82 · 근사치",
    "brief": "기대 1.38 → 실제 6.82 · 근사치",
    "stamp": "2026 시즌",
    "kind": "rank",
    "desc": "기대 대비 WAR 상위 3명",
    "ticks": [
     "최원준",
     "김도영",
     "힐리어드"
    ],
    "series": [
     5.44,
     4.87,
     4.34
    ],
    "precision": 2
   }
  ]
 },
 {
  "topic": "경제·기업",
  "items": [
   {
    "id": "gaemi",
    "brand": "개미 지수",
    "label": "개인 순매수 강도 상위 50종목",
    "value": "865.93",
    "unit": "pt",
    "note": "GAEMI 50 PURE · 전일 대비 +0.06%",
    "stamp": "12.15 잠정",
    "kind": "line",
    "desc": "11월 30일~12월 15일 개인 순매수 상위 50종목 지수",
    "ticks": [
     "11.30",
     "12.15"
    ],
    "series": [
     861.13,
     863.75,
     861.35,
     892.87,
     838.63,
     839.27,
     866.63,
     858.8,
     870.99,
     841.26,
     865.38,
     865.93
    ]
   },
   {
    "id": "debt",
    "brand": "DEBT워치",
    "label": "미 국채 10년물 차환 시 연 이자 증가",
    "value": "+1,385",
    "unit": "억 달러",
    "note": "1년 내 만기 국채 · 12월 16일 금리 유지 가정",
    "brief": "1년 내 만기 · 금리 유지 가정",
    "stamp": "12.16 금리",
    "kind": "rank",
    "desc": "금리별 연 이자 증가액 시뮬레이션, 억 달러",
    "ticks": [
     "−1%p",
     "유지",
     "+1%p"
    ],
    "series": [
     322,
     1385,
     2447
    ],
    "highlight": 1
   },
   {
    "id": "scorecard",
    "brand": "기업 모멘텀 랭킹",
    "label": "재무 개선도 잠정 1위 한화오션",
    "value": "90.8",
    "unit": "점",
    "note": "모멘텀 지수(CII) · OpenDART 재무제표 기준",
    "brief": "모멘텀 지수(CII) · OpenDART",
    "stamp": "2022–2025",
    "kind": "rank",
    "desc": "CII 상위 세 기업 점수",
    "ticks": [
     "한화오션",
     "HD현대일렉트릭",
     "HD현대마린엔진"
    ],
    "series": [
     90.8,
     90.4,
     89.9
    ],
    "precision": 1
   }
  ]
 },
 {
  "topic": "정치·사회",
  "items": [
   {
    "id": "leegpt",
    "brand": "이재명GPT",
    "label": "대통령 발언 중 외교·통상 비중",
    "value": "31.4",
    "unit": "%",
    "note": "주간 발언 271건 중 85건 · 전주 대비 +28.3%p",
    "brief": "271건 중 85건 · 전주 대비 +28.3%p",
    "stamp": "12.12–18",
    "kind": "rank",
    "desc": "직전 7일 3.1%, 최근 7일 31.4%",
    "ticks": [
     "직전 7일",
     "최근 7일"
    ],
    "series": [
     3.1,
     31.4
    ],
    "suffix": "%",
    "precision": 1,
    "highlight": 1
   },
   {
    "id": "politube",
    "brand": "폴리튜브100 WATCH",
    "label": "채널 언급 기사 중 직접 인용 비율",
    "value": "10.9",
    "unit": "%",
    "note": "최근 30일 · 47개 매체 표본 257건 중 28건",
    "brief": "30일간 47개 매체 · 257건 중 28건",
    "stamp": "12.18 기준",
    "kind": "ring",
    "desc": "원문 확인 기사 257건 중 직접 인용 28건",
    "ticks": [
     "직접 인용",
     "그 외"
    ],
    "series": [
     28,
     229
    ],
    "suffix": "건"
   },
   {
    "id": "hacking",
    "brand": "Hacking워치",
    "label": "올해 확인된 금융권 보안 사고",
    "value": "71",
    "unit": "건",
    "note": "공식 발표 또는 복수 출처로 확인",
    "stamp": "12.17 기준",
    "kind": "columns",
    "desc": "7~12월 월별 사고 건수",
    "series": [
     1,
     1,
     4,
     23,
     26,
     16
    ],
    "ticks": [
     "7",
     "8",
     "9",
     "10",
     "11",
     "12"
    ],
    "suffix": "월"
   }
  ]
 },
 {
  "topic": "생활",
  "items": [
   {
    "id": "records",
    "brand": "서울 아파트 신고가 트래커",
    "label": "최근 거래가가 고점에 도달한 비율",
    "value": "38.0",
    "unit": "%",
    "note": "최근 90일 · 단지와 전용면적별 4,473개 그룹",
    "brief": "최근 90일 · 1,698 / 4,473개 그룹",
    "stamp": "12.15 기준",
    "kind": "ring",
    "desc": "고점 도달 1,698개와 미달 2,775개 그룹",
    "ticks": [
     "고점 도달",
     "고점 미달"
    ],
    "series": [
     1698,
     2775
    ]
   },
   {
    "id": "bibigo",
    "brand": "비비고지수",
    "label": "스페인 비비고 만두 가격, 한국 대비",
    "value": "2.56",
    "unit": "배",
    "note": "100g당 한국 1,093원 · 스페인 2,804원",
    "brief": "100g당 1,093원 → 2,804원",
    "stamp": "10.17 조사",
    "kind": "rank",
    "desc": "비비고 만두 판매처 표본 100g 원화 환산 가격 비교",
    "ticks": [
     "한국",
     "스페인"
    ],
    "series": [
     1093,
     2804
    ],
    "suffix": "원",
    "highlight": 1
   },
   {
    "id": "parcel",
    "brand": "택배의 민족",
    "label": "한국의 1인당 연간 택배 물동량",
    "value": "124.2",
    "unit": "개",
    "note": "연간 64억 2천만 개 · 약 2.9일에 한 상자",
    "brief": "약 2.9일에 한 상자",
    "stamp": "2025년",
    "kind": "rank",
    "desc": "한국, 미국, 일본의 2025년 전후 1인당 연간 택배 물동량 비교",
    "ticks": [
     "한국",
     "미국",
     "일본"
    ],
    "series": [
     124.2,
     67.6,
     41.8
    ],
    "precision": 1,
    "suffix": "개"
   }
  ]
 }
];
const svg=(_,size,color)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="'+color+'" stroke-width="1.8"><path d="M7 17 17 7 M7 7h10v10"/></svg>';
function chart(i,w,h,small,source){
const {data,lower}=source[i],color=small?(i===1?cP:cG):[cG,cP,'#A4CBF7'][i], min=Math.min(...(lower||data)),max=Math.max(...data);
const p=small?3:6;
const points=arr=>arr.map((v,j)=>[(p+(w-p*2)*j/(arr.length-1)).toFixed(2),(h-p-(v-min)*(h-p*2)/(max-min||1)).toFixed(2)]);
const a=points(data),b=lower?points(lower):[[p,h],[w-p,h]];
let line=ps=>'<polyline points="'+ps.map(pair=>pair.join(',')).join(' ')+'" fill="none" stroke="'+color+'" stroke-linejoin="round" stroke-linecap="round" stroke-width="'+(small?1.8:2.4)+'"/>';
let dot=ps=>'<circle cx="'+ps.at(-1)[0]+'" cy="'+ps.at(-1)[1]+'" r="'+(small?2.6:4.5)+'" fill="'+color+'"/>';
let s='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">';
if(!small) for(let y of [p,h/2,h-p])s+='<path d="M0 '+y+' H'+w+'" stroke="#416370" stroke-width="1" stroke-dasharray="3 4"/>';
if(!small||lower)s+='<polygon points="'+[...a,...[...b].reverse()].map(pair=>pair.join(',')).join(' ')+'" fill="'+color+'" fill-opacity="'+(lower?.23:.09)+'"/>';
return s+line(a)+dot(a)+(lower?line(b)+dot(b):'')+'</svg>';
}


const colors4 = ['#8ED7C2','#F2C4A0','#A4CBF7'];
const num=(s,v)=>s.toLocaleString('en-US',{minimumFractionDigits:v.precision||0,maximumFractionDigits:v.precision||0})+(v.suffix||'');
function miniChart(v,i,m){
 const col=colors4[i],a=v.series,top=Math.max(...a);
 if(v.kind==='line'){
  let trend=chart(i,m?113:366,m?54:78,false,[0,1,2].map(()=>({data:a})));
  return '<div class="trend">'+trend+'<div class="ticks">'+v.ticks.map(t=>'<time>'+t+'</time>').join('')+'</div></div>';
 }
 if(v.kind==='columns'){
  return '<div class="plot"><div class="incident-chart">'+a.map((n,k)=>'<div class="incident-col"><div class="incident-top"><b>'+n+'</b><div class="inc-bar" style="background:'+col+';opacity:'+(k===a.length-1?'1':'.64')+';height:'+(n/(top||1)*(m?44:62)).toFixed(1)+'px"></div></div><span class="inc-mo">'+v.ticks[k]+(m?'':v.suffix)+'</span></div>').join('')+'</div>'+(m?'<div class="bar-caption">'+(v.id==='son7'?'연도별 득점':'월별 사고 건수')+'</div>':'')+'</div>';
 }
 if(v.kind==='ring'){
  let size=m?84:100;
  let donut='<svg width="'+size+'" height="'+size+'" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="42" fill="none" stroke="#375665" stroke-width="13"/><circle cx="50" cy="50" r="42" fill="none" stroke="'+col+'" stroke-width="13" stroke-dasharray="'+(Math.PI*84*a[0]/(a[0]+a[1]||1)).toFixed(3)+' 264" transform="rotate(-90 50 50)"/></svg>';
  let labels='<div class="legend-pairs">'+a.map((n,k)=>'<div><span class="lg-dot" style="background:'+(k?'#578093':col)+'"></span>'+v.ticks[k]+'<b>'+num(n,v)+'</b></div>').join('')+'</div>';
  return '<div class="wheel">'+donut+(m?'':labels)+'</div>';
 }
 return '<div class="ranking">'+a.map((n,k)=>'<div class="rankpair"><div class="rank-cap"><span>'+v.ticks[k]+'</span><b>'+num(n,v)+'</b></div><div class="track"><i style="background:'+col+';opacity:'+(k===(v.highlight||0)?'1':'.62')+';width:'+(100*n/(top||1)).toFixed(2)+'%"></i></div></div>').join('')+'</div>';
}
function slide(m,j){
 return '<div class="watchlist" aria-label="'+pages4[j].topic+' 관측 지표">'+pages4[j].items.map((v,i)=>
   '<a href="https://'+v.id+'.databrew.co.kr/" class="watchrow w'+i+'" aria-label="'+v.brand+' · '+v.label+' '+v.value+v.unit+'">'+
   '<div class="winfo"><div class="watch-title"><div class="wt">'+v.brand+svg('arrow-up-right',m?14:16,'#A4B7BD')+'</div>'+(m?'':'<span class="stamp">'+v.stamp+'</span>')+'</div>'+
   '<p class="wl">'+v.label+'</p><div class="wval mono">'+v.value+'<span>'+v.unit+'</span></div><p class="wmeta">'+(m&&v.brief?v.brief:v.note)+'</p>'+(m?'<div class="stamp">'+v.stamp+'</div>':'')+'</div>'+
   '<div class="graph" aria-label="'+v.desc+'">'+miniChart(v,i,m)+'</div></a>').join('')+'</div>';
}


function rollDemo(){
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
document.querySelectorAll('main .watch').forEach(region=>{
 const mobile=region.closest('.mobile')!==null;
 const topics=Array.from(region.querySelectorAll('[data-index]')),slides=pages4.map((p,i)=>{const t=document.createElement('template');t.innerHTML=slide(mobile,i);return t;});
 const stage=region.querySelector('.wstage'),toggle=region.querySelector('[data-action=toggle]'),counter=region.querySelector('.idx strong');
 let current=0,delay=8000,paused=reduce.matches,visible=false,hover=false,timer=0,gesture=null,blockClick=false;
 stage.replaceChildren(slides[0].content.cloneNode(true));
 const initial=toggle.innerHTML,play=document.getElementById('playicon').innerHTML;
 function schedule(){
  clearTimeout(timer);
  if(!paused&&!document.hidden&&visible&&!hover&&!stage.contains(document.activeElement))timer=setTimeout(()=>change(current+1,false),delay);
 }
 function playback(){
   toggle.innerHTML=paused?play:initial;
   toggle.setAttribute('aria-label',paused?'자동 넘김 재생':'자동 넘김 일시정지');
   stage.setAttribute('aria-live',paused?'polite':'off');
   schedule();
 }
 function change(n,manual=true){
  let prev=current;
  current=(n+4)%4;
  if(manual)paused=true;
  if(prev!==current){
   stage.style.setProperty('--dir',n<prev?'-14px':'14px');
   stage.replaceChildren(slides[current].content.cloneNode(true));
   stage.firstElementChild.classList.add('newpage');
   topics.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===current)));
   counter.textContent='0'+(current+1);
   region.setAttribute('aria-label','WATCH 상시 관측망 · '+topics[current].textContent);
  }
  playback();
 }
 topics.forEach((b,i)=>b.onclick=()=>change(i));
 region.querySelector('[data-action=prev]').onclick=()=>change(current-1);
 region.querySelector('[data-action=next]').onclick=()=>change(current+1);
 toggle.onclick=()=>{paused=!paused;playback()};
 region.addEventListener('keydown',e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();change(current+(e.key==='ArrowRight'?1:-1));topics[current].focus({preventScroll:true});
  }
 });
 stage.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=true;schedule()}});
 stage.addEventListener('pointerleave',()=>{hover=false;schedule()});
 stage.addEventListener('focusin',schedule);
 stage.addEventListener('focusout',()=>queueMicrotask(schedule));
 stage.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||e.pointerType==='pen'){gesture=[e.clientX,e.clientY];blockClick=false;clearTimeout(timer)}});
 stage.addEventListener('pointercancel',()=>{gesture=null;schedule()});
 stage.addEventListener('pointerup',e=>{
   if(!gesture)return;
   const dx=e.clientX-gesture[0],dy=e.clientY-gesture[1];gesture=null;
   if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.6){blockClick=true;change(current+(dx<0?1:-1));setTimeout(()=>blockClick=false,400)}
   else schedule();
 });
 stage.addEventListener('click',e=>{if(blockClick)e.preventDefault()},true);
 new IntersectionObserver(([entry])=>{visible=entry.intersectionRatio>=.35;schedule()},{threshold:[0,.35]}).observe(region);
 document.addEventListener('visibilitychange',schedule);
 reduce.addEventListener('change',e=>{if(e.matches){paused=true;playback()}});
 region.addEventListener("edition",e=>{delay=e.detail.speed*1000||8000; paused=reduce.matches||e.detail.speed===0;change(e.detail.first,false);});
 playback();
});
}

const text=value=>String(value).replace(/[<>&"']/g, c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'})[c]);
const valid=a=>Array.isArray(a)&&a.length>=2&&a.length<=64&&a.every(Number.isFinite);
const delayed=(v,id)=>v.status==='stale'||v.status==='delayed'||(['bok','lee','fx','gaemi','hacking','records','politube','leegpt','debt'].includes(id)&&Date.now()-Date.parse(v.as_of)>7*86400000);
function merge(items){
 for(const group of pages4) for(const card of group.items){
  let item=items[card.id];
  if (!item || !item.value)continue;
  for(const k of ['value','label','unit','stamp','note','brief','desc','suffix']){
    if(typeof item[k]==='string') card[k]=text(item[k]);
  }
  if(valid(item.series)&&Array.isArray(item.ticks)){
    card.series=item.series;card.ticks=item.ticks.map(text);
  }
  if(delayed(item,card.id))card.stamp+=' · 지연';
 }
}
function mast(root,items){
 const mobile=root.classList.contains('mobile');
 for(const [i,id] of ['bok','lee','fx'].entries()){
  const v=items[id];if(!v?.value)continue;
  const item=root.querySelector('.met'+i);
  const status=delayed(v,id)?' · 지연':'';
  if(item){
    item.querySelector('.metric-label').textContent=v.label;
    const span=item.querySelector('.read span');
    const unit=document.createElement('b');unit.textContent=v.unit;
    span.replaceChildren(document.createTextNode(v.value),unit);
    const meta=mobile&&id==='lee'?v.meta.replace('전일 대비 ',''):v.meta;
    item.querySelector('.sub').textContent=meta+status;
    item.title=v.note+' · '+v.as_of;
    const sm=item.querySelector('.read svg');
    if(sm){if(valid(v.data))sm.outerHTML=chart(i,mobile?46:80,mobile?24:32,true,[v,v,v]);else sm.remove()}
  }else if(id==='fx'){
   const node=root.querySelector('.fx-detail');
   const unit=document.createElement('small');unit.textContent=v.unit;
   node.querySelector('b').replaceChildren(document.createTextNode(v.value),unit);
   node.querySelector('span').textContent=v.meta+status;
  }
 }
}
window.dbWatch=(items,edition)=>{
 merge(items);
 document.querySelectorAll('main.artboard').forEach(root=>mast(root,items));
 rollDemo();
 document.querySelectorAll('main.artboard .watch').forEach(node=>node.dispatchEvent(new CustomEvent('edition',{detail:edition})));
};
})();