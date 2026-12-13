# 허브 VIDEOS 운영

한국어와 영어 허브는 같은 `videos/feed.json`을 읽는다. 첫 화면에는 발행일이 가장 최근인 한 편만 표시한다. 첫 요청의 메타데이터는 최대 8건이다. 전체 영상 보기에서 이전 영상 더 보기를 누르면 다음 JSON 한 장을 불러온다. MP4는 재생을 누를 때만 연결한다.

## 등록

1. 승인한 MP4와 영상에서 추출한 9:16 썸네일, 선택 사항인 한국어 WebVTT를 `videos/media/`에 넣는다. 이미 호스팅된 HTTPS 파일도 쓸 수 있다.
2. `videos/feed.json`의 `items[0]`을 본떠 **영상 한 건의 JSON 객체**를 준비한다. ATLAS STUDIO가 만든 JSON은 초안이므로 검수한 뒤 발행일을 입력하고 상태를 `published`로 바꾼다.
3. 저장소 루트에서 아래 명령을 실행한다. 등록된 파일 경로는 `videos/`를 기준으로 해석한다.

```sh
node scripts/register-video.cjs path/to/episode.json
node --test tests/register-video.test.cjs
```

기존 `contentId`이면 갱신한다. 새 항목은 발행일 내림차순으로 들어가며 같은 날짜에는 나중에 등록한 항목이 먼저 온다. 변경된 `videos/feed*.json`과 미디어를 함께 배포한다. 이 명령은 외부 업로드나 예약 발행을 하지 않는다. 원고와 미발행 자료는 공개 피드 밖에서 관리한다.

| 필드 | 입력 기준 |
| --- | --- |
| `seriesId`, `seriesName` | 연재 ID와 표시할 연재명 |
| `contentId` | 전체 영상에서 유일한 ID. 소문자 영문 또는 숫자로 시작해 영문 소문자, 숫자, 밑줄, 붙임표를 최대 100자까지 사용 |
| `episode`, `title`, `subtitle` | 회차, 제목, 부제. 부제가 없으면 빈 문자열 |
| `countryCode`, `country` | ISO 두 자리 또는 세 자리 국가코드와 표시명. 국가와 무관하면 코드를 `null`로 두고 표시명 생략 |
| `publishedAt`, `duration`, `status` | 발행일 YYYY-MM-DD, 정수 초, `published` |
| `videoUrl`, `thumbnailUrl`, `captionsUrl` | MP4, 썸네일, 한국어 선택 자막(생략 가능) |
| `allowDownload` | 같은 출처에 있는 영상에 `true`를 지정하면 재생창 하단에 MP4 다운로드 링크가 표시된다. 기본값은 `false`다. |
| `relatedUrl`, `relatedLabel`, `relatedProjectId` | 원문·인터랙티브 주소, 선택 표시 문구와 분석용 프로젝트 ID. ID는 기존 분석 레지스트리와 일치시킨다 |
| `en` | 선택 번역 객체. 연재명, 제목, 부제, 국가명, 링크 문구 중 제공한 것만 영문에서 교체 |

## 측정과 재생

기존 동의 기반 SDK를 사용한다. 재생창마다 최초 `playing`에서 `feature_use`의 `feature_id=video_play`를 보낸다. 관련 프로젝트 링크는 `internal_project_click`에 `feature_id=video_related`와 `target_project_id`를 함께 보낸다. 프로젝트 ID가 없는 원문은 `feature_use`로 기록한다. 두 이벤트 모두 `content_id`로 회차를 구분한다.

검수할 때는 HTTP로 허브를 열어 첫 화면과 전체 목록에서 MP4 요청이 없는지 확인한다. 썸네일과 제목으로 재생하고, 일시 정지·탐색·전체 화면·자막·닫기를 확인한다. 다운로드를 허용한 회차는 저장한 MP4도 확인한다. 스위스 001편은 한국어 AI 합성 음성 F5와 화면 자막을 포함한다.
