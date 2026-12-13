# databrew Stories 발행 점검

기존 [PR #20](https://github.com/raspos/databrew/pull/20)의 robots 처리를 공통 생성기에 유지한다. 최초 16건에 이후 발행된 12월 11일 글을 포함해 17건을 점검했다. 실제 발행일을 유지하며 콘텐츠 수정 기록이 없는 경우 구조화 데이터의 수정일은 발행일과 같다.

## 게시 전

1. CMS에서 제목·설명·바이라인·최초 발행일, 자료 출처와 관측일, AI 사용 범위와 검증 방법을 기입한다. 중앙일보를 출처로 밝힌 11월 23일 기사는 해당 글의 바이라인과 원문을 따르며 허브의 발행 주체는 databrew다. 이 글은 기존 방침대로 전문 RSS에서 제외한다.
2. 직접 제작했거나 사용 허가를 확인한 기사 관련 이미지를 선택한다. 본문에 업로드한 파일명 또는 저장소의 공개된 shots 파일 경로를 입력한다. 이미지 제작자, 출처 또는 사용 근거와 내용 설명을 기록한다. 미확보 시 발행을 보류한다. 자동 크롭이나 확대는 하지 않는다. 실제 너비 1200px 이상과 16:9 비율을 확인한다. 기본 도표는 1600×900이다.
3. 게시 전 본문과 대표 이미지의 기간·분모·부호·단위·시뮬레이션 여부를 대조한다. CMS에서는 검토 확인과 이미지 디코딩이 끝나야 기사 파일을 쓴다. 최초 발행일을 고정한다. 본문 원본이 없는 수동 제작 기사는 CMS 덮어쓰기를 차단하므로 기존 HTML을 직접 편집한다.
4. 직접 제작한 기사도 articles.json에 같은 메타데이터를 작성하고 `node scripts/build-search-discovery.cjs`를 실행한다. 수정 기사의 경우 실질적인 편집일만 updated에 넣는다. 생성 결과를 검토한 뒤 `node scripts/build-search-discovery.cjs --check`와 `node --test tests/search-discovery.test.cjs`를 통과해야 한다.
5. 배포 후 `node scripts/check-published-stories.cjs`로 운영 HTML 및 이미지 접근, 바이트 일치, HTTP 수집 제한을 확인한다. 이 검사는 공개 정적 파일만 읽고 클라이언트 스크립트를 실행하지 않는다. 별도로 Search Console URL 검사에서 대표 URL과 실제 색인을 확인한다. 기술 검증은 Discover 노출을 보장하지 않는다.

## 기존 대표 이미지

기존 본문 사진은 손대지 않았다. 사진을 공유용 대표 이미지로 재사용할 권리와 원본 크기를 일괄 입증할 수 없어 기사 수치와 목록을 자체 시각화했다. 구체적인 제목·기준·단위·표 값은 `scripts/story-charts.json`에 기사 ID별로, 출처·설명·제작자는 `articles.json`의 representative에 있다. 글 작성 단계의 AI 사용 여부가 불명확한 경우 별도로 표시한다. AI가 도표에 쓸 항목을 추출했고 기사 안의 표와 문장을 대조했다. 이 과정에서 외부 원자료를 새로 취재하거나 기존 통계를 소급 변경하지 않았다.

Windows PowerShell에서 `./scripts/generate-story-charts.ps1`을 실행하면 등록된 도표를 다시 그릴 수 있다. 실행 전에 수동 교체한 파일이 없는지 확인한다. 수치는 기사의 입력 단위를 유지한다. 4만5000달러는 4.5만 달러로 단위를 통일했다. 시공사 목록과 라면 출시 연도는 양적 비교 막대를 쓰지 않는다. 상·하락은 부호와 막대의 방향으로 구분한다. 기준값은 절댓값 0이고 예측값은 전망 또는 모형 추정으로 표시한다.

## 적용 범위

허브·Stories 목록·NOW는 기존 색인 지시와 canonical을 보존하고 큰 미리보기를 허용했다. NOW는 시계열을 담은 피드이며 각각의 원문으로 연결한다. WATCH 서비스의 프로젝트 소개 페이지와 실시간 대시보드는 기사별 저자·발행일이 없어 Article을 임의로 추가하지 않는다. WATCH 주제의 독립 Stories에는 같은 기사 기준이 적용된다. 향후 NOW에서 별도의 글을 발행할 때도 공개 고유 URL, 실제 작성자와 발행일, 원문, 관련 이미지 사용 권한부터 확보한다.

[Google Discover 문서](https://developers.google.com/search/docs/appearance/google-discover?hl=ko)와 [Article 구조화 데이터 문서](https://developers.google.com/search/docs/appearance/structured-data/article?hl=ko)를 참고한다.
