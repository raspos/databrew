# databrew SEO · GEO · AEO 공통 규격 v1.0
2026-12-22 · PROJECT DISCOVERY · 모든 공개 서비스 및 개발 작업에 적용

## 1. 목표와 범위
- SEO: 검색엔진이 공개 콘텐츠를 발견·수집·색인하도록 지원.
- GEO: 생성형 검색에서 독자 데이터와 분석이 정확히 출처 인용되도록 지원.
- AEO: 실제 질문에 유용하고 검증 가능한 답을 제공.
- 순위·색인·인용은 보장하지 않는다. 자체 점수를 실제 유입이나 AI 인용으로 표시하지 않는다.
- 브랜딩은 소문자 databrew. [DESIGN.md](DESIGN.md)와 함께 적용한다.
- 공개/비공개/검토 중을 서비스 등록부에 명시한다. 관리 화면, 사내 전용 자료, 비공개 연구·개인정보·비밀값은 접근 인증으로 보호하고 사이트맵에서 제외한다. robots.txt는 접근통제 수단이 아니다.
- 검색 목적 접근 허용과 AI 학습 허용은 별도 결정이다. 기존 GPTBot 학습 정책을 임의 변경하지 않는다. 공개 여부가 불명확한 기존 차단 설정은 담당자 확인 후 변경한다.

## 2. 필수 기술 규격 (공개 페이지)
- 최종 운영 HTTPS URL이 정상 200 응답; 리다이렉트 및 중복 호스트 점검. canonical은 실재하는 대표 URL을 가리키며 내용과 일치한다.
- 검색 대상에는 noindex, X-Robots-Tag 차단 등을 제거하고 robots.txt에 공개 페이지 접근 허용. Googlebot, Bingbot, Yeti, OAI-SearchBot의 실제 경로 허용 여부와 차단 응답을 확인한다.
- 각 운영 호스트에 유효한 sitemap.xml과 robots.txt의 Sitemap 경로. 공개 canonical URL만 넣고 실제 수정일만 lastmod에 사용.
- 제목·description·언어·대표 이미지·OG URL은 페이지 주제에 맞추고 중복을 최소화. 한/영 실재 번역만 상호 hreflang 지정.
- 핵심 콘텐츠, 최신 숫자, 단위, 기준일, 출처, 내부 링크는 초기 HTML 또는 안정적인 서버 렌더링에서 읽을 수 있어야 한다. 차트·JS 탭·이미지만으로 제공하지 않는다. 빈 로딩 화면·오류 상태에서 숫자를 만들어내지 않는다.
- 내부 탐색 링크는 의미 있는 anchor 링크로 제공하고 URL fragment만으로 독립 페이지를 대체하지 않는다. 필터 조합을 무분별하게 색인시키지 않는다.
- 구조화 데이터는 화면과 일치하는 사실에 한해 WebSite, Organization/Person, BreadcrumbList, Dataset, Article/NewsArticle 등 의미에 맞게 적용한다. FAQ나 llms.txt는 선택 사항이며 검색/인용 보장의 근거가 아니다.
- Google Search Console, Bing Webmaster Tools, 네이버 서치어드바이저의 등록·사이트맵 제출 상태를 실제 권한과 결과에 따라 기록한다.

## 3. 콘텐츠 및 데이터 규격
공개 주제별 페이지에는 (해당되는 경우) 다음을 제공한다.
1. 의미 있는 질문에 대한 짧고 구체적인 핵심 답변.
2. 값·단위·비교 기준·관측일·발행일·최종 성공 갱신일. 조회 시각과 관측 기준일을 구분.
3. 원자료 기관·원문 링크·시계열·분석 범위·누락·산식·가정·방법론. 모델 추정과 실측 분리.
4. 저자/편집·데이터 갱신 책임과 정정 정책 연결. AI 활용은 실제 사용 범위에 맞게 표시.
5. 재사용 가능한 표 또는 CSV/JSON 및 데이터 인용 방법(공개 가능한 범위).
6. 관련 프로젝트·심화 기사·기존 아카이브의 고유 URL 연결.
- 독립적인 목적과 정보 가치가 있는 페이지부터 만든다. 키워드 변형마다 자동 페이지를 생성하거나 외부 원문을 복제하지 않는다.
- 자동 수집 장애 시 마지막 검증된 값과 기준일을 유지하고 지연 상태를 명시. 가짜 갱신일·예측치 금지.

## 4. 우선순위/승인
P0: 공개 대상의 수집/색인 차단, 404/5xx, 잘못된 canonical, 민감 자료 색인. 공개 범위가 불명확하면 변경 보류.
P1: 사이트맵, 초기 HTML 핵심 콘텐츠, 고유 제목·설명, 데이터 정확도·최신성, 주요 내부 링크.
P2: 주제별 상세 콘텐츠, 영어 페이지, 구조화 데이터 보강, 외부 인용 및 유통.
- 파일 변경 → 테스트 → 운영 배포 → 실제 HTTP/최종 HTML과 검색 도구 확인. 배포 확인 전 완료라고 하지 않는다.
- 기존 URL·디자인·분석 SDK·데이터 자동화·공개 접근 정책 보존. 신규 유료 자원 또는 인증 범위 변경은 별도 승인.

## 5. ADMIN DISCOVERY 측정 계약
- 기술 감사: URL, 조사 시각(KST), 요청/최종 URL, HTTP, robots 지시, 메타/X-Robots-Tag, canonical, sitemap 응답·XML, title/description, 구조화 데이터 유무, 초기 HTML 추출 여부, 증거 및 판정(pass/warn/fail/unknown/not_applicable).
- 실제 색인: Search Console URL Inspection 등 확인된 결과만 사용. 미확인 URL과 조회 실패 분리. 기술적 색인 가능성을 실제 색인과 혼동하지 않는다.
- 검색 성과: 동일 기간·서비스·검색어별 클릭/노출/CTR/평균 순위. 7/28/90일 및 직전 비교; 지연·개인정보 보호 생략 처리.
- AI 노출: 고정 질문 세트, 서비스/모델/검색 모드/실행 날짜, 답변 링크의 실제 databrew 도메인 인용 유무, 인용 URL, 정확성. 실행 실패는 분모에서 분리. AI 유입은 GA4 referrer/UTM의 관측치로 기록하고 비유입 인용과 분리.
- 외부 언급/링크: 검증 가능한 출처와 확인일. 관측 불가 수치는 null. 목표와 실측치를 분리.
- 첫 단계는 공개 URL 기술 감사. 자동 게시·검색 제출·외부 AI 호출은 각각 별도 통합/검증.

## 6. 개발 프롬프트 공통 지시
> databrew DESIGN.md와 SEO_GEO.md를 먼저 읽고 준수한다. 공개 여부 및 기존 검색/학습 정책을 확인하고, 검색 가능성·질문에 대한 답변·독자 데이터의 인용 가능성을 함께 개선한다. 공개 대상은 운영 URL, robots, X-Robots-Tag, canonical, sitemap, HTML 핵심 데이터/출처, 고유 메타데이터와 적용 가능한 구조화 데이터를 검증한다. 기존 기능, 디자인, 데이터 수집, analytics와 비공개 보호를 유지한다. 실제 검색 색인·AI 인용을 확인하지 못하면 미확인으로 보고하며 수치나 상황을 꾸미지 않는다. 신규 프로젝트는 지정된 _project 아래 생성하고 기존 프로젝트는 실제 위치를 확인한다.

## 공식 참고
- Google Search Central: https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
- OpenAI crawler: https://developers.openai.com/api/docs/bots
- Naver Search Advisor: https://searchadvisor.naver.com/guide/seo-basic-create
