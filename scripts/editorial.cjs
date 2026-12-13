'use strict';
const seo = require('./search-discovery');
const pages = {
  about: [
    'databrew는 공개 자료를 읽고, 계산하고, 직접 만져 보는 독립 데이터 저널리즘 실험입니다.',
    ['한 숫자에서 시작하는 질문', '택배 한 상자가 오가는 길을 나라별로 비교한다면 국토 면적과 인구 중 어떤 기준을 써야 할까요? <a href="/articles/20261208-parcel-nation/">택배 물동량 기사</a>처럼 같은 숫자도 분모를 바꿔 읽고 자료의 한계를 함께 밝힙니다.'],
    ['기사와 도구', '<a href="/stories/">Stories</a>는 취재와 분석을 글로 기록합니다. WATCH는 변하는 지표를 추적하고 CRAFT는 가정을 바꿔 결과를 실험합니다. <a href="/now/">NOW</a>에서는 프로젝트별 관측일과 업데이트를 확인할 수 있습니다.'],
    ['독립 운영', '프로딴짓러가 운영하는 개인 프로젝트입니다. 중앙일보를 비롯한 언론사의 공식 서비스가 아닙니다. 외부 보도에서 출발한 글에는 원문과 자체 분석을 구분해 적습니다.']
  ],
  author: [
    '프로딴짓러는 databrew에서 데이터 기사와 독자가 직접 확인할 수 있는 분석 도구를 만듭니다.',
    ['프로딴짓러', '<a href="https://www.facebook.com/rough1020" rel="me noreferrer">운영자 공개 프로필</a>에 연결된 이 사이트의 필명입니다. <a href="/articles/20261126-bokwatch/">기준금리 인상 확률</a>을 기록해 실제 결정과 비교하고, <a href="/articles/20261119-t0xh/">프로야구 선수의 성적</a>을 기대치와 대조하는 작업을 소개했습니다.'],
    ['기사별 저자 표기', '<a href="/articles/20261123-bokt/">이중 긴축을 다룬 2026년 11월 23일 글</a>은 김원 기자의 중앙일보 보도와 개인 프로젝트의 모형 결과를 구분해 싣고 있습니다. 해당 글의 바이라인과 원문 링크에서 출처를 확인할 수 있습니다.'],
    ['편집 책임', '이 사이트의 자체 분석과 정정은 databrew 운영자가 맡습니다. 기자 이름과 매체 표기는 해당 글의 출처를 설명하며, 이 사이트가 매체의 입장을 대변하지 않습니다.']
  ],
  'editorial-policy': [
    '발표된 사실, 계산한 수치, 모형의 추정과 필자의 해석을 구분합니다.',
    ['원자료 확인', '통계 생산기관과 발표 자료를 먼저 확인합니다. 수치를 인용할 때는 조사 대상, 단위, 관측 기간을 적고 자료가 잠정치라면 이를 밝힙니다. 다른 매체의 취재에는 해당 보도를 연결합니다.'],
    ['독자에게 보이는 기준', '제목·요약·대표 이미지가 본문에 없는 결론을 앞세우지 않도록 검토합니다. 외부 사진은 출처와 사용 범위를 확인한 경우에만 대표 이미지로 씁니다. 유료 협력이나 이해관계가 있는 경우 글에 표시합니다.'],
    ['발행과 변경', '최초 발행일을 보존합니다. 핵심 수치나 해석이 바뀌면 변경 근거와 수정일을 남깁니다. 검색 표시나 디자인을 고쳤다는 이유로 기사의 날짜를 바꾸지 않습니다.']
  ],
  'data-methodology': [
    '자료의 시점과 분모를 먼저 확인하면 같은 수치에서 다른 결론이 나오는 이유를 알 수 있습니다.',
    ['기준일과 갱신', '관측일은 수치가 가리키는 때, 발표일은 생산기관이 공개한 때입니다. 예를 들어 <a href="/articles/20261201-bokwatch/">12월 1일 금통위 전망</a>은 11월 30일 시장금리를 사용했습니다. 실시간 서비스가 갱신돼도 기사의 기준일은 유지합니다.'],
    ['단위와 분모', '택배 밀도는 연간 물량을 육지 면적과 그해 일수로 나눠 비교합니다. 1인당 이용량은 연간 물량을 인구로 나눈 값입니다. 국가에 따라 집계 대상이 다르면 비교 범위를 밝힙니다.'],
    ['결측과 추정', '수집 실패와 관측값 0을 구분합니다. 확률에는 대상 사건, 모형에 넣은 관측일과 한계를 표시합니다. 반올림으로 합계가 달라질 수 있습니다. 결과가 나온 뒤에는 사전 기록과 비교합니다.']
  ],
  'ai-policy': [
    'AI의 도움을 받은 범위와 결과를 확인한 방법을 독자에게 설명합니다.',
    ['사용 범위', '자료 정리, 코드 작성, 그래프 생성과 문장 점검에 AI를 사용할 수 있습니다. 예를 들어 <a href="/articles/20261121-atls/">사회과부도 제작기</a>는 AI와 함께 서비스를 만든 과정을 다룹니다. 기사와 소개된 도구의 제작 과정은 구분합니다.'],
    ['검증', 'AI가 제안한 수치와 인용문은 원문에서 다시 확인합니다. 그래프는 축과 단위, 비교 기간, 원자료 값을 대조합니다. 확인되지 않은 발언을 인용하거나 불명확한 통계를 채워 넣지 않습니다.'],
    ['공개 범위', '기사 하단의 출처와 제작 정보에서 AI가 도운 작업과 확인 방법을 알립니다. 과거 기록이 없을 때는 사용 여부를 단정하지 않습니다. 편집과 정정 책임은 운영자에게 있습니다.']
  ],
  corrections: [
    '기사의 숫자, 그래프나 표현에서 오류를 발견하면 해당 문장과 근거 자료를 보내 주세요.',
    ['접수', '<a href="/contact/">운영 문의</a>에 기사 주소와 문제가 된 대목, 원본 자료의 주소와 기준일을 남겨 주세요. 데이터 서비스라면 선택한 기간과 필터도 알려 주세요.'],
    ['대조와 정정', '원자료의 개정 여부와 계산 과정을 확인합니다. 핵심 내용이 바뀌면 해당 글에 바뀐 수치와 이유, 수정일을 표시합니다. 원자료가 나중에 개정된 경우에는 기존 보도의 오류와 구분합니다.'],
    ['수정 이력', '의미에 영향을 주지 않는 오탈자와 화면 표시 변경은 최초 발행일을 바꾸지 않습니다. 같은 오류가 여러 곳에 반영됐다면 연결된 표와 대표 이미지도 함께 점검합니다.']
  ],
  contact: [
    '기사 정정, 데이터 오류, 출처 문의와 프로젝트 제안을 받습니다.',
    ['공개 문의', '<a href="https://github.com/raspos/databrew/issues" rel="noreferrer">databrew GitHub Issues 열기</a>에서 기존 문의를 둘러보거나 로그인 후 New issue를 선택하세요. 운영자 공개 프로필은 <a href="/author/">저자 소개</a>에 있습니다.'],
    ['문의에 필요한 정보', '기사나 서비스 주소, 확인한 날짜와 시각, 문제가 발생한 조건을 적어 주세요. 정정 요청에는 원문이나 공식 통계를 함께 보내 주시면 수치를 대조할 수 있습니다.'],
    ['개인정보 보호', 'GitHub 문의는 공개됩니다. 연락처, 개인정보, 비밀번호, 비공개 취재 자료는 올리지 마세요. <a href="/privacy/">개인정보처리방침</a>에서 방문 데이터의 이용 범위를 확인할 수 있습니다.']
  ]
};
module.exports = function render(slug) {
  const [intro, ...sections] = pages[slug];
  const title = seo.policies[slug];
  return seo.footer(`<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} — databrew</title>
<meta name="description" content="${intro}">
<link rel="canonical" href="https://databrew.co.kr/${slug}/">
<link rel="stylesheet" href="/detail.css">
<style>
:root{--board:#faf9f6;--cell:#fff;--ink:#17242b;--rule:#dadfe0;--accent:#8a4b1c;--muted:#53626a}
@media(prefers-color-scheme:dark){:root:not([data-theme=light]){--board:#12191e;--cell:#19242a;--ink:#f1f3f3;--muted:#aab7be;--rule:#36464d;--accent:#f2c4a0}}
body{background:var(--board);color:var(--ink);font-family:var(--font-body);word-break:keep-all;overflow-wrap:anywhere}
main{max-width:720px;margin:32px auto;padding:0 20px}
h1{font-size:32px;margin:0 0 16px}
h2{font-size:18px;border-top:1px solid var(--rule);padding-top:20px;margin:24px 0 8px}
p{font-size:16px;line-height:1.8;margin:0}main a{color:var(--accent);text-decoration:underline;text-underline-offset:3px}
</style>
</head>
<body>
<nav class="topnav" aria-label="서비스 이동"><a class="brand" href="/">← databrew</a><a href="/stories/">STORIES</a></nav>
<main>
<h1>${title}</h1>
<p>${intro}</p>
${sections.map(([h,p])=>'<h2>'+h+'</h2>\n<p>'+p+'</p>').join('\n')}
</main>
<footer class="foot"><a href="/">databrew</a><a href="/privacy/">개인정보처리방침</a></footer>
<script src="/analytics.js" defer></script>
</body>
</html>
`);
};
