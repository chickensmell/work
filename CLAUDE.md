# 작업 규칙

## 공통 규칙 (모든 채팅방)
1. 채팅방에서 나온 요청과 변경사항은 매번 해당 사이트의 요구사항 md 파일에 기록한다.
   - 코드 변경, 사용자 요청, 결정, 보류·취소된 요청 모두 포함
   - 그 작업을 커밋할 때 md 기록도 같은 커밋에 넣는다.
2. 기록은 덮어쓰지 않고 파일 맨 아래 **변경 이력**에 이어서 추가한다.
   - 기존 내용은 지우거나 고쳐 쓰지 않는다.
   - 이전 요구사항이 바뀌면 그 줄을 고치지 말고 새 줄로 "○○ 변경 (이전: …)"이라고 남긴다.
3. 형식: `| 날짜(YYYY-MM-DD) | 구분 | 내용 |`
   - 구분: 요청 / 변경 / 결정 / 규칙 / 작업
4. 요구사항 md가 아직 없는 사이트는 첫 작업 때 `docs/<사이트명>-요구사항.md`를 만들고, 아래 표에 경로를 적는다.
5. 모바일(휴대폰) 화면은 시안이든 개발이든 기본적으로 만들지 않는다. PC 화면만 만든다. 사용자가 따로 요청할 때만 만든다.

## 사이트별 브랜치
사이트마다 브랜치를 따로 두고, 사이트마다 별도의 Claude Code 채팅방에서 관리한다. 다른 사이트의 폴더는 건드리지 않는다.

| 사이트 | 브랜치 | 폴더 | 요구사항 문서 |
| --- | --- | --- | --- |
| 나의 업무 보드 | `work-board` | `board/` | `docs/업무보드-요구사항.md` |
| 자녀학비보조 관리 | `child-tuition` | `child-tuition/` | `docs/자녀학비보조-요구사항.md` |

## 나의 업무 보드 수정 순서
1. `board/index.html`을 고친다.
2. Artifact 도구로 같은 주소에 다시 게시한다: `url` = https://claude.ai/artifact/GuS4JDJZhQw2VzSLAK9aMu, `file_path` = `board/index.html`. `capabilities`는 생략해서 기존 db 설정(본인만 읽기·쓰기)을 유지한다.
   - 게시 전에 그 주소를 `read`로 먼저 읽고, 앱 쪽에서 바뀐 내용이 있으면 `board/index.html`에 합친다.
3. `docs/업무보드-요구사항.md`의 **6. 변경 이력** 표 맨 아래에 날짜·구분·내용을 한 줄 추가한다(공통 규칙 1~3).
4. 커밋하고 작업 브랜치에 푸시한다.

## 자녀학비보조 관리 수정 순서
원본은 이 저장소 하나로 통일했다(2026-11-16). 비공개 저장소 `child-tuition`은 더 이상 고치지 않는다.
1. `child-tuition/src/index.html`을 고친다.
2. `python child-tuition/build.py`로 `child-tuition/dist/자녀학비보조 관리 프로그램.html`을 만들고 시험을 돌린다.
   - `node child-tuition/tests/smoke.test.js` (브라우저 저장 모드), `node child-tuition/tests/db.test.js` (앱 저장소 모드), `node child-tuition/tests/scan-keep.test.js` (스캔 판독값이 기존 값을 덮지 않는지)
   - 새 규칙은 `child-tuition/samples/sample_scan.xlsx`와 `expected.json`에 시나리오를 추가한다.
3. Artifact 도구로 같은 주소에 다시 게시한다: `url` = https://claude.ai/artifact/CtYsPVEAFMizuiEnLcYQHm, `file_path` = `child-tuition/dist/자녀학비보조 관리 프로그램.html`. `capabilities`는 생략해서 기존 설정(db 본인만 읽기·쓰기, downloads, sample 그림 포함)을 유지한다.
4. 기능·규정·화면·파일 양식은 `docs/자녀학비보조-요구사항.md`를 따른다. 요청·변경·결정은 **15. 변경 이력** 표 맨 아래에 한 줄씩 추가한다(공통 규칙 1~3).
5. 커밋하고 `child-tuition` 브랜치에 푸시한다.

### 자녀학비보조 지킬 것
- Claude 앱(Artifact) 안의 단일 HTML이다. 자료는 Claude 앱 저장소(db, 본인만 읽기·쓰기)와 JSON 백업 파일에만 둔다. 그 밖의 외부 서버·CDN·데이터베이스로 자료를 보내는 코드를 넣지 않는다(교직원 개인정보·계좌).
  - 예외(2026-12-09 사용자 결정): 스캔 PDF 읽기는 앱 안의 Claude(`sample`)에게 쪽 그림을 보낸다. pdf.js는 `vendor/`에 넣어 빌드 때 합친다(CDN 안 씀).
  - 저장 구조: `meta/main`, `staff/교번`, `children/교번|자녀`, `quarters/분기`, `apps/분기_신청id` (문서 id는 영문·숫자 외 글자를 `~16진수.`로 바꿈, 본문 `j`에 JSON 문자열). 구조를 바꾸면 기존 자료 변환 방법을 함께 정한다.
  - 파일로 직접 열면(앱 밖) 예전처럼 브라우저(localStorage `child-tuition-v1`)에만 저장한다.
- 앱 안에서는 `confirm()`·`alert()`와 직접 내려받기가 막혀 있다. 확인은 `ask()`, 파일은 `offerFile()`/`saveWb()`를 쓴다.
- 시험 자료는 가짜 이름·가짜 계좌만 쓴다. 실제 신청서·지원내역·회신·계좌 파일은 커밋하지 않는다(이 저장소는 공개).
- 판단 원칙: 재직기간은 학교 전임·정규직 임용일 기준(병원 최초 임용일 아님), 누적 학기는 신청인 기준, 대학 한도는 신청인 총 학기(1명 8, 3명 24).

## 지킬 것 (나의 업무 보드)
- 데이터는 Claude 앱 저장소(db)에만 둔다. Supabase 등 외부 서비스·별도 서버를 쓰지 않는다.
- 업무 데이터, 직원 이름, 내보내기 JSON은 저장소에 커밋하지 않는다.
- 데이터 필드 이름(4장)을 바꾸면 기존 업무가 깨지므로, 바꿀 때는 기존 데이터 변환 방법을 함께 정한다.

## 문서 표기
- 사용자 문서 번호 체계: `1.` > `가.` > `1)` > `가)`
