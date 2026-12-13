'use strict';
const seo = require('./search-discovery');
const pages = {
  "about": [
    "### databrew",
    "**데이터로 세상을 읽고, AI로 저널리즘의 가능성을 넓힙니다.**",
    "AI-native Newsroom Experiment",
    "### 기사의 다음을 실험합니다",
    "기사를 쓰다 보면 기사 한 편에 미처 담지 못한 질문들이 남습니다. 데이터는 있지만 충분히 보여주지 못한 이야기, 한 번의 보도로 끝내기에는 아쉬운 변화, 독자가 직접 숫자를 움직여 보면 더 잘 이해할 수 있는 문제들입니다.",
    "databrew는 그런 질문에서 출발했습니다.",
    "생성형 AI의 등장은 기자에게 새로운 도구를 쥐여줬습니다. 데이터를 수집하고 분석하는 것은 물론, 코드를 작성하고 시각화하며 직접 서비스를 만들 수 있게 됐습니다. 과거에는 여러 분야의 전문가가 모여야 가능했던 일들을 개인도 시도할 수 있게 된 것입니다.",
    "기자가 기사를 쓰는 사람을 넘어 데이터와 기술을 활용해 새로운 콘텐트와 서비스를 만드는 사람이 될 수 있을까. databrew는 그 가능성을 탐구하는 개인 프로젝트이자 AI 네이티브 뉴스룸 실험입니다.",
    "### 우리가 만드는 것",
    "**WATCH — 변화하는 세상을 관찰하다**",
    "뉴스는 매일 쏟아지지만 세상의 변화는 하루 만에 완성되지 않습니다. 기준금리, 환율, 부동산, 금융시장, 스포츠 등 움직이는 숫자를 지속적으로 추적합니다. 단편적인 사건을 넘어 변화의 흐름과 맥락을 이해하기 위한 데이터 저널리즘 실험입니다.",
    "**CRAFT — 독자가 직접 경험하는 저널리즘**",
    "설명하는 것보다 직접 경험하는 것이 더 효과적일 때가 있습니다. 독자가 스스로 조건을 바꾸고 결과를 확인할 수 있는 인터랙티브 콘텐트와 시뮬레이션, 데이터 탐색 도구를 만듭니다. 뉴스를 읽는 독자에서 뉴스를 탐구하는 독자로, 저널리즘의 경험을 확장합니다.",
    "**STORIES — 숫자에서 이야기를 발견하다**",
    "숫자는 이야기가 시작되는 지점입니다. 통계 속에 숨은 변화와 일상의 궁금증, 기존 기사에서 미처 다루지 못한 질문을 데이터 분석과 그래픽, 스토리텔링으로 풀어냅니다. 데이터 분석과 서비스 개발 과정에서 발견한 새로운 이야기도 기록합니다.",
    "**숫자로 보는 — 한 사람을 이해하는 또 다른 방법**",
    "한 사람의 인생을 숫자 몇 개로 설명할 수 있을까요.",
    "숫자가 한 사람의 모든 것을 말해주지는 않습니다. 하지만 그 사람이 걸어온 길과 이룬 성취, 시대적 의미를 이해하는 흥미로운 출발점이 될 수 있습니다.",
    "뉴스 속 인물을 선정해 그의 삶과 경력, 성취, 잘 알려지지 않은 이야기를 숫자와 인포그래픽으로 풀어냅니다. 매일 소비되고 잊히는 인물 뉴스를 시간이 지나도 다시 찾아볼 수 있는 지식 콘텐트로 축적합니다.",
    "인물 저널리즘과 데이터 시각화가 만나는 실험입니다.",
    "**VIDEOS — 지식을 영상의 언어로**",
    "어린 시절 사회과부도를 펼치며 세계 여러 나라의 지리와 산업, 경제를 탐구했던 경험에서 새로운 영상 콘텐트를 구상했습니다.",
    "짧은 영상이 일상적인 정보 소비 방식으로 자리 잡은 시대에 지식 콘텐트는 어떤 모습이어야 할까요.",
    "databrew는 데이터와 지도, 그래픽, 내레이션을 결합해 복잡한 지식과 정보를 영상의 언어로 전달하는 방법을 실험합니다. 짧지만 가볍지 않고, 재미있지만 정확성을 잃지 않는 콘텐트를 지향합니다.",
    "웹서비스와 데이터베이스, 기사, 인포그래픽에서 축적된 지식이 영상이라는 또 다른 형식으로 확장될 수 있는 가능성을 탐색합니다.",
    "**NOW — 살아 있는 데이터 뉴스룸**",
    "databrew가 관찰하는 세상의 변화를 한곳에서 확인합니다. 개별 프로젝트에서 축적되는 데이터와 업데이트를 연결합니다.",
    "기사가 발행되는 순간 완성되는 콘텐트라면, 데이터 서비스는 새로운 정보가 들어올 때마다 진화하는 콘텐트입니다.",
    "자동화와 데이터 갱신을 통해 지속적으로 움직이는 뉴스룸의 가능성을 실험합니다.",
    "### 완성된 뉴스룸이 아닌, 만들어가는 뉴스룸",
    "databrew의 모든 프로젝트가 성공적인 것은 아닙니다. 예측은 빗나갈 수 있고, 데이터 수집은 실패할 수 있으며, 처음 세운 가설이 틀릴 수도 있습니다.",
    "그 과정 역시 실험의 일부라고 생각합니다. 무엇이 가능했고 무엇이 어려웠는지 기록하면서 AI 시대의 저널리즘이 나아갈 방향을 탐색합니다.",
    "### 운영자",
    "databrew는 프로딴짓러라는 이름으로 활동하는 현직 기자가 운영하는 독립적인 개인 프로젝트입니다.",
    "소속 언론사의 공식 서비스가 아니며, 이곳의 분석과 실험은 운영자 개인의 작업입니다."
  ],
  "author": [
    "### 프로딴짓러",
    "**Journalist · Data Explorer · AI Builder**",
    "경제와 금융을 취재하는 기자입니다.",
    "숫자가 세상의 변화를 어떻게 설명하는지, 기술이 저널리즘의 표현 방식과 생산 과정을 어떻게 바꿀 수 있는지에 관심이 있습니다.",
    "기사 작성에 필요한 데이터를 직접 수집하고 분석하는 작업에서 출발해 경제지표 모니터링 서비스, 예측 모형, 인터랙티브 그래픽, 데이터 아카이브, 인포그래픽과 지식 영상 등 다양한 프로젝트를 만들고 있습니다.",
    "BOK워치, FX워치, DEBT WATCH, 사회과부도 등 databrew의 프로젝트는 취재 현장이나 일상에서 마주한 질문을 데이터와 기술로 풀어보려는 시도입니다.",
    "AI 시대에는 기자와 개발자, 데이터 분석가, 콘텐트 제작자의 경계가 지금보다 훨씬 유연해질 것이라고 생각합니다. 그 변화의 가능성을 직접 경험하고 기록하고 있습니다.",
    "databrew는 개인의 연구와 실험 공간입니다. 소속 기관이나 언론사의 공식 입장을 대변하지 않습니다."
  ],
  "editorial-policy": [
    "### 우리가 지키려는 원칙",
    "databrew는 새로운 형식의 저널리즘을 실험하지만, 새로운 기술이 저널리즘의 기본 원칙을 대체할 수 있다고 생각하지 않습니다.",
    "정확한 사실, 검증 가능한 근거, 독자에 대한 책임은 콘텐트의 형식이 달라져도 지켜야 할 기준입니다.",
    "**사실과 해석을 구분합니다.**",
    "공식 통계와 직접 계산한 수치, 전망과 모형의 추정값, 운영자의 해석을 구분합니다. 확인되지 않은 내용을 사실처럼 전달하지 않습니다.",
    "**숫자의 맥락을 살핍니다.**",
    "통계의 크기만큼 중요한 것은 그 숫자가 무엇을 의미하는가입니다. 비교 대상과 기간, 단위, 분모의 차이에서 발생할 수 있는 왜곡을 경계합니다.",
    "**원자료로 돌아갑니다.**",
    "가능한 한 통계를 생산한 기관의 자료와 원문을 확인합니다. 다른 언론의 취재나 외부 연구에 의존하는 경우 해당 출처를 밝힙니다.",
    "**불확실성을 숨기지 않습니다.**",
    "예측 모형과 시뮬레이션은 현실을 단순화한 결과입니다. 가정과 한계를 설명하고, 결과가 실제와 다를 가능성을 인정합니다.",
    "**독립성을 지향합니다.**",
    "분석의 결론을 미리 정해놓고 데이터를 끼워 맞추지 않습니다. 콘텐트에 영향을 미칠 수 있는 이해관계나 상업적 협력이 있는 경우 이를 공개합니다.",
    "**오류를 바로잡습니다.**",
    "잘못된 수치나 사실관계가 확인되면 수정합니다. 중요한 변경은 그 내용과 이유를 독자가 확인할 수 있도록 남기는 것을 원칙으로 합니다.",
    "이 원칙은 기사뿐 아니라 데이터 서비스, 인포그래픽, 영상 콘텐트에도 동일하게 적용합니다."
  ],
  "data-methodology": [
    "### 숫자를 다루는 방법",
    "데이터는 세상을 이해하는 강력한 도구지만, 숫자 자체가 언제나 정답을 말해주는 것은 아닙니다.",
    "같은 데이터라도 어떤 기간을 선택하고, 무엇과 비교하며, 어떤 방법으로 계산하느냐에 따라 전혀 다른 이야기가 만들어질 수 있습니다.",
    "databrew는 다음 기준에 따라 데이터를 분석합니다.",
    "**출처와 기준 시점**",
    "공공기관, 국제기구, 기업 공시, 거래소 등 확인 가능한 자료를 우선 활용합니다. 관측 시점과 발표 시점, 서비스 업데이트 시점을 구분합니다.",
    "**비교 가능한 숫자**",
    "국가 간 비교, 시계열 분석, 순위 산출 과정에서 통계의 정의와 단위, 조사 대상이 일치하는지 확인합니다. 서로 다른 기준의 자료를 비교할 때는 그 한계를 밝힙니다.",
    "**추정과 예측**",
    "databrew의 일부 프로젝트는 시장가격과 과거 데이터 등을 활용해 미래 사건의 발생 가능성을 추정합니다. 이는 공식 전망이나 확정된 결과가 아닙니다.",
    "모형의 정확도와 한계를 지속적으로 점검하고, 가능한 경우 과거 예측과 실제 결과를 비교합니다.",
    "**누락과 갱신**",
    "수집하지 못한 값과 실제로 0인 값을 구분합니다. 최신 자료를 확보하지 못했을 때는 확인 가능한 마지막 자료의 기준일을 표시하는 것을 원칙으로 합니다.",
    "**프로젝트별 방법론**",
    "데이터의 성격과 분석 목적이 서로 다르기 때문에 세부 산식과 자료 출처는 개별 프로젝트의 방법론을 따릅니다."
  ],
  "ai-policy": [
    "### AI와 함께 만드는 저널리즘",
    "databrew에서 AI는 단순히 글을 대신 써주는 도구가 아닙니다.",
    "새로운 질문을 발견하고, 자료를 분석하고, 코드를 작성하며, 기존에는 구현하기 어려웠던 콘텐트와 서비스를 만드는 데 활용하는 협업 도구입니다.",
    "AI가 저널리즘을 어떻게 바꿀 수 있는지를 탐색하는 것 자체가 databrew의 핵심 실험 중 하나입니다.",
    "**AI를 활용하는 영역**",
    "기획, 자료 조사, 데이터 처리, 통계 분석, 프로그래밍, 시각화, 원고 작성과 편집, 영상 제작, 서비스 운영 등 콘텐트 제작의 다양한 과정에서 AI를 활용합니다.",
    "**AI의 결과를 그대로 믿지 않습니다.**",
    "AI는 존재하지 않는 출처를 만들어내거나 숫자를 잘못 계산하고, 그럴듯하지만 근거 없는 결론을 제시할 수 있습니다.",
    "AI가 생성한 정보 자체를 사실의 근거로 삼지 않으며, 중요한 수치와 인용은 원자료와 대조하는 것을 원칙으로 합니다.",
    "**자동화와 판단의 구분**",
    "반복적인 데이터 수집과 갱신은 자동화할 수 있습니다. 그러나 콘텐트의 방향과 의미에 대한 편집 판단, 오류를 수정할 책임은 운영자에게 있습니다.",
    "자동으로 생성되거나 갱신되는 콘텐트는 그 성격을 독자가 이해할 수 있도록 표시합니다.",
    "**활용 과정의 투명성**",
    "AI가 콘텐트의 내용이나 제작 방식에 실질적으로 영향을 미친 경우 그 활용 범위를 가능한 한 설명합니다. 과거 작업의 AI 활용 기록이 남아 있지 않은 경우 이를 임의로 추정하지 않습니다.",
    "databrew는 AI를 사용하지 않는 저널리즘을 지향하지 않습니다. AI를 적극적으로 활용하면서도 정확성과 신뢰성을 유지할 수 있는 저널리즘을 실험합니다."
  ],
  "corrections": [
    "### 틀릴 수 있습니다. 틀렸다면 바로잡겠습니다.",
    "데이터 분석과 새로운 기술을 활용하는 과정에서는 오류가 발생할 수 있습니다. 중요한 것은 오류를 숨기지 않고 확인하며 수정하는 일입니다.",
    "독자가 숫자, 그래프, 기사 내용, 인포그래픽, 영상, 서비스 기능에서 오류를 발견했다면 알려주시기 바랍니다.",
    "사실관계와 분석 결과에 영향을 미치는 오류가 확인되면 해당 콘텐트를 수정하고, 중요한 변경 사항은 수정 내용과 이유를 남기는 것을 원칙으로 합니다.",
    "공식 통계의 사후 개정, 새로운 자료에 따른 전망 변경, 기존 분석의 오류는 서로 구분합니다. 예측이 실제 결과와 달랐다는 이유만으로 과거 예측 기록을 소급해 변경하지 않습니다.",
    "오류 제보는 문의 페이지를 이용해 주세요."
  ],
  "contact": [
    "### 함께 만드는 databrew",
    "databrew는 개인의 실험에서 출발했지만 혼자만의 공간에 머무르려는 것은 아닙니다.",
    "데이터로 풀어보고 싶은 질문, 새로운 콘텐트에 대한 아이디어, 분석 방법에 대한 의견, 기술적 협업 제안 등을 환영합니다.",
    "- 데이터 및 기사 오류 제보",
    "- 신규 프로젝트 및 콘텐트 제안",
    "- 데이터 저널리즘·AI 활용 관련 의견 교류",
    "- 연구 및 기술 협업",
    "- 콘텐트 활용 및 제작 문의"
  ]
};

const profile = 'https://www.facebook.com/rough1020';
const services = {
  'WATCH':'/#watch', 'CRAFT':'/#craft', 'STORIES':'/stories/',
  '숫자로 보는':'https://people.databrew.co.kr/', 'VIDEOS':'/#videos', 'NOW':'/now/'
};
const related = {
  about:[['운영자 소개','/author/'],['편집 원칙','/editorial-policy/'],['문의','/contact/']],
  author:[['프로딴짓러 공개 프로필',profile],['프로젝트 둘러보기','/#watch']],
  'editorial-policy':[['데이터 방법론','/data-methodology/'],['AI 활용 원칙','/ai-policy/'],['정정 및 오류 제보','/corrections/']],
  'data-methodology':[["PAY워치","https://pay.databrew.co.kr/methodology.html"],["개미 지수","https://gaemi.databrew.co.kr/method.html"],["이현중 WATCH","https://github.com/raspos/lee_watch/blob/main/docs/model-protocol.md"]],
  corrections:[['오류 제보 및 문의','/contact/']],
  contact:[['프로딴짓러 공개 프로필',profile],['운영자 소개','/author/']]
};
const esc = s => s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const link = ([label,url]) => '<a href="'+esc(url)+'"'+(url.startsWith('https:')?' rel="noreferrer"':'')+'>'+esc(label)+'</a>';

function copy(slug, lines) {
  const out=[], bullets=[];
  for(const line of lines){
    if(line.startsWith('- ')) { bullets.push('<li>'+esc(line.slice(2))+'</li>'); continue; }
    if(line.startsWith('### '))out.push('<h2>'+esc(line.slice(4))+'</h2>');
    else if(line.startsWith('**')){
      const t=line.slice(2,-2);
      const service=Object.keys(services).find(key=>t.startsWith(key+' — '));
      if(service)out.push('<h3>'+link([service,services[service]])+' — '+esc(t.slice(service.length+3))+'</h3>');
      else if(!out.length)out.push('<p class="statement"><strong>'+esc(t)+'</strong></p>');
      else out.push('<h2>'+esc(t)+'</h2>');
    }else if(line==='AI-native Newsroom Experiment')out.push('<p class="subtitle">'+line+'</p>');
    else out.push('<p>'+esc(line)+'</p>');
  }
  if(bullets.length)out.push('<ul>'+bullets.join('')+'</ul>');
  if(related[slug]?.length)out.push('<nav class="related" aria-label="관련 링크">'+related[slug].map(link).join('')+'</nav>');
  if(slug==='contact')out.push('<p class="technical">기술 오류는 '+link(['GitHub Issues','https://github.com/raspos/databrew/issues'])+'에서도 신고할 수 있습니다. 공개 이슈에 개인정보나 비공개 취재 자료를 올리지 마세요.</p>');
  return out.join('\n');
}
module.exports = function render(slug) {
  const [heading, ...lines]=pages[slug];
  const title=seo.policies[slug];
  const description=lines[0].replace(/\*\*/g,'');
  return seo.footer(`<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} — databrew</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="max-image-preview:large">
<link rel="canonical" href="https://databrew.co.kr/${slug}/">
<link rel="stylesheet" href="/detail.css">
<style>
:root{--board:#faf9f6;--cell:#fff;--ink:#17242b;--rule:#dadfe0;--accent:#8a4b1c;--muted:#53626a}
@media(prefers-color-scheme:dark){:root:not([data-theme=light]){--board:#12191e;--cell:#19242a;--ink:#f1f3f3;--muted:#aab7be;--rule:#36464d;--accent:#f2c4a0}}
body{background:var(--board);color:var(--ink);font-family:var(--font-body);word-break:keep-all;overflow-wrap:anywhere}
main,.foot{width:min(100% - 40px,680px);margin-inline:auto}
main{padding:clamp(32px,6vw,64px) 0 48px}
h1,h2,h3{line-height:1.4;letter-spacing:-.035em;text-wrap:balance}
h1{font-size:clamp(28px,4vw,36px);margin:0 0 24px}
h2{font-size:clamp(21px,3vw,25px);margin:40px 0 12px;padding-top:20px;border-top:1px solid var(--rule)}
h3{font-size:19px;margin:28px 0 8px}
p,li{font-size:16px;line-height:1.85}
p{margin:0 0 16px}
ul{padding-left:20px}
.statement{font-size:clamp(21px,3vw,28px);line-height:1.5;letter-spacing:-.035em;margin:0 0 8px;text-wrap:balance}
.subtitle{color:var(--muted);font-family:var(--font-mono);font-size:13px}
.related{display:flex;flex-wrap:wrap;gap:12px 24px;margin-top:32px}
.technical{margin:24px 0 0;color:var(--muted);font-size:14px}
body .foot{margin:0 auto;padding:20px 0 32px}
</style>
</head>
<body>
<nav class="topnav" aria-label="서비스 이동"><a class="brand" href="/">← databrew</a><a href="/stories/">STORIES</a></nav>
<main>
<h1>${esc(heading.slice(4))}</h1>
${copy(slug,lines)}
</main>
<footer class="foot"></footer>
<script src="/analytics.js" defer></script>
</body>
</html>
`);
};
