# 릴리즈 노트

- 마지막 업데이트: 2026-12-02
- 기준: 버전별 기능, 문서, 검증 기록

## Unreleased

### Docker 실행 제거와 CI 정리

- `Dockerfile`, `.dockerignore`, `docker-compose.yml`과 Docker Hub 이미지 배포를 제거하고 로컬 실행만 안내
- GitHub Actions를 검증 전용 CI(`ci.yml`)로 바꾸고 Typst 0.14.2와 Poppler를 설치해 PDF 출력 테스트까지 실행
- CI 실행 경로 필터를 현재 코드 위치인 `src/**` 기준으로 수정
- Docker 이미지 전용이던 Next.js `output: "standalone"` 설정 제거
- Typst 미설치 안내에서 Docker 이미지 사용 문구 제거

### 대화형 이력서 편집 (Codex·Claude Desktop)

- `resume-editor` 스킬로 웹 서버 없이 대화에서 질문·답변을 받아 기본 이력서와 회사별 이력서를 완성
- `npm run resume` CLI 추가: 이력서 파일 추출(`extract`), 공고 URL 읽기(`job`), 승인본 저장(`save`), PDF 양식 조회(`pdf-options`), PDF와 첫 페이지 PNG 출력(`pdf`)
- Claude Desktop용 로컬 MCP 서버(`scripts/resume-mcp.mjs`)로 버전·공고 조회, 승인본 저장, PDF 렌더링과 첫 페이지 이미지 표시
- PDF 양식·색상 선택을 `resume-pdf` 스킬로 분리
- 승인한 수정안마다 수정 전후 문구, 원본 문장 또는 질문·답변, 공고 요건을 `evidence`로 버전과 함께 저장
- `save --from <기존 버전|master>`로 바꾼 필드와 근거만 이어 저장하고, `"projects[1]": {...}`처럼 배열 항목 하나의 필드만 수정
- 프로젝트·경력 순서를 바꾸거나 식별 정보를 부분 수정해도 근거가 같은 항목을 따라가고, 위치를 확정할 수 없으면 `detached`로 표시
- 이후 버전에서 승인 문구가 바뀐 근거는 `replaced`로 표시하고 질문·답변만 재사용
- 같은 이름의 버전·PDF가 있으면 덮어쓰지 않고 다른 이름을 쓰라고 안내
- `npm run test:prompts`에 두 공고 기준 맞춤 요약 첫 문장과 프로젝트 문구 평가 추가(`PROMPT_EVAL_MODEL` 필요)

검증: `npm run test` 73개 파일/358개 테스트, `npm run lint`(경고 없음), `npm run typecheck` 통과. 실제 모델을 호출하는 `npm run test:prompts`, 개인 자료를 사용한 Claude Desktop 수동 확인은 이번 기록에서 수행하지 않음.

### 작업 공간 보완 (2026-11-15 ~ 2026-11-28)

- Claude Code 실행과 제공자별 모델 선택, 모델별 추론 단계 기본값 정리
- Codex 실행 격리, 외부 파일 읽기 권한 제한, 스킬 프롬프트 입력 경계 정리
- 이력서와 댓글을 보존하며 URL 공고 다시 불러오기, 원티드 상세 펼침 추출 보강
- 공고 요건별 충족 현황 표시, 경험 보완과 경험 없음 기록, 확인한 경험의 공통·회사별 재사용
- 맞춤 이력서 문구별 근거 연결과 근거 확인 경고, 경고 문구 수정 후 재검사
- 회사별 이력서 보관 버전 비교와 사유 기록, 중복 공고 알림
- 지원 기록에 실제 제출 PDF 고정, 최초 지원 메일 초안, 면접 차수별 일정과 준비·복기 관리
- PDF 폰트 내장, 미리보기 캐시 보완, 회사별 PDF 디자인 선택 저장

### 작업 공간 개편

- `/workspace/resume`, `/workspace/companies`, `/workspace/settings`의 세 메뉴와 새 루트 진입 추가
- PDF·이미지 OCR·URL·텍스트·Markdown 추출, 원본 파일과 페이지 미리보기 로컬 보관
- 드래그 문장 하이라이트·영역 OCR·댓글 일괄 수정·개별 변경 수락·되돌리기
- 공고 없이 시작하는 경험 보완 질문과 여러 초안의 선택 반영, 기존 경력·프로젝트 보완 위치 지정
- 공통 이력서와 공고별 편집본 분리, 새 원본 갱신 선택, 보관 버전 복원
- 소개글을 선택 기능으로 전환하고 별도 소개글 없이 PDF·Markdown 출력
- 모델 직접 지정·기본 모델 사용·생각 깊이 설정과 로컬 자동 저장·파일 포함 백업·복원
- 기존 브라우저 자료와 PDF 가져오기, Docker 빌드에서 개인 자료 제외 및 로컬 저장 볼륨 연결
- 학력·자격·연락처·프로젝트 소속과 기간을 구조화·맞춤 분석·출력에 보존

개편 검증: 단위·API 테스트 48개 파일/208개 테스트, E2E 26개 통과. 타입 검사·프로덕션 빌드 통과. 린트는 오류 없이 기존 경고 2건. 개인 자료를 사용한 실제 AI/OCR 품질 검증과 수동 시각 검증은 수행하지 않음.

### Changed

- `/jobs`에서 외부 채용 목록 검색과 사이트별 API 키 설정을 제거하고, 사용자가 제공한 공고 URL 분석과 이력서 비교만 제공
- 분석 결과에서 공고 요약과 이력서 매칭 근거를 보여주고 `/company` 맞춤 이력서 흐름으로 연결
- 맞춤 이력서 생성의 근거 ID 개수를 스킬 지침과 JSON 스키마에서 제한해 초과 응답 검증 오류를 줄임

### Verified

- `npm run test` (34 files, 175 tests passed)
- `npm run lint` (오류 없음, 기존 경고 2건)
- `npm run typecheck`
- `npm run build`
- `npm run test:e2e` (23 tests passed)

### Added

- `/pdf`에서 채용공고에 맞춰 요약·경력·프로젝트 순서를 조정하는 이력서 초안 생성 추가
- 맞춤 표현마다 원본 이력서 근거를 표시하고, 사용자 승인 후 PDF draft에 적용하도록 구성
- `tailor-resume` 스킬과 `/api/resume/tailor/stream`에 원본 항목·근거 ID 검증 추가

### Verified

- `npm run test` (147 tests)
- `npm run lint` (오류 없음, 기존 경고 2건)
- `npm run typecheck`
- `npm run build`
- `npm run test:e2e -- --grep "공고에 맞춘 이력서를 확인하고 적용한 버전으로 지원 기록을 저장한다"`

### Changed

- 소개글 근거 계산에서 복합 기술명 매칭을 강화해 일부 토큰만 겹쳐도 같은 기술로 보던 오탐을 줄임
- 소개글 gap 계산에서 기술 이름만 같을 때는 `운영 경험`, `성능 개선 경험` 같은 복합 요구사항을 충족으로 보지 않도록 조정
- 소개글 품질 평가의 요건 참조 판정을 강화해 `협업`, `대시보드` 같은 단일 표현만으로 긴 요구사항을 커버한 것으로 통과하지 않도록 조정
- 소개글 품질 가이드에 복합 기술명, 복합 요구사항 qualifier, 요건 직접 연결 기준을 문서화

### Verified

- `npm run test -- tests/lib/intro-insights.test.ts tests/lib/intro-quality.test.ts tests/api/intro-route.test.ts`
- `npm run typecheck`

## v0.10.0 (2026-03-17)

### Added

- step 4 `/pdf`에 `Typographic` Typst 템플릿 추가
- `tests/lib/pdf-visual.test.ts`에 `Typographic` 템플릿 baseline PNG 회귀 케이스 추가

### Changed

- PDF 소개 섹션 제목을 `Intro`에서 `About Me`로 정리
- PDF 헤더 메타에서 `Application` 라벨을 제거하고 회사명·포지션 값만 남기도록 단순화
- `Typographic` 템플릿 헤더 간격과 step 4 preview 캐시 버전을 조정해 템플릿 수정 시 새 SVG가 즉시 반영되도록 개선
- step 4 미리보기 상단에서 템플릿 선택 세그먼트를 4개 기준으로 재정렬하고, 색상 버튼과 페이지 수 메타의 높이/위치를 정리

### Verified

- `npm run test -- tests/api/pdf-preview-route.test.ts`
- `npm run test -- tests/lib/pdf-build.test.ts`
- `UPDATE_PDF_VISUAL_BASELINES=1 npm run test:pdf-visual`
- `npm run build`

### Tag

- Git tag: `v0.10.0`

## v0.9.0 (2026-03-16)

### Added

- step 4 `/pdf`에 `Classic`, `Sidebar`, `Modern`, `Typographic` Typst 템플릿 선택 추가
- step 4 `/pdf`에 `Onyx`, `Teal`, `Rose`, `Plum` 프리셋과 사용자 지정 HEX 색상 선택 추가
- step 4 `Header` 모달에 프로필 이미지 업로드/삭제와 `PDF에 표시` 토글 추가
- `tests/lib/pdf-build.test.ts` 실제 Typst SVG/PDF smoke test 추가
- `tests/lib/pdf-visual.test.ts` 템플릿 4종, 대표 색상 2종, 프로필 이미지 1종 기준 PNG baseline 시각 회귀 테스트 추가

### Changed

- step 4는 템플릿을 먼저 고른 뒤 같은 템플릿 기준으로 SVG 미리보기와 PDF export를 수행하도록 조정
- step 4 색상 선택 UI를 큰 카드에서 미리보기 헤더 내부의 세그먼트/팝오버 방식으로 단순화
- 사용자 지정 색상은 팝오버 안에서 draft로 고른 뒤 `선택 완료`를 눌렀을 때만 적용되도록 조정
- `Sidebar` 템플릿의 좌측 레일 가독성을 조정하고, `Modern` 템플릿의 Skills 영역 빈 공간을 줄이도록 재배치
- `Classic`, `Sidebar`, `Modern`, `Typographic` 템플릿의 프로필 이미지 헤더 배치와 이름 아래 메타 간격을 각각 다듬어 템플릿별 균형을 조정
- PDF 헤더 메타에서 `Application` 라벨을 제거하고, `About Me` 섹션 제목으로 정리
- PDF preview/export 요청에 `customAccentHex`를 추가해 사용자 지정 색상을 최종 출력까지 그대로 전달
- 프로필 이미지는 step 4 PDF draft에만 저장하고, export/preview 시 temp workdir의 실제 이미지 파일로 풀어 Typst에 전달하도록 조정
- step 4 Typst preview에 동일 입력 캐시와 in-flight 요청 병합을 추가해 연속 수정 시 불필요한 compile을 줄이도록 조정
- 소개글 후처리에 exact 중복 문장 제거와 `gapNotes` 공백 표현 필터를 추가
- 소개글 품질 평가기 `evaluateIntroQuality()`를 추가하고, `shortIntro` 요건 직접 언급/`longIntro` 앵커 커버리지/정보량 차이 규칙을 코드로 고정
- `fitReasons`, `gapNotes`, `missingButRelevant`가 공고 근거 범위를 벗어나지 않도록 정규화 규칙을 강화

### Verified

- `typst compile`로 4종 템플릿 실제 컴파일 확인
- `npm run typecheck`
- `npm run lint`
- `npm run test`
- `npm run build`
- `npm run test:e2e`
- `tests/lib/intro-quality.test.ts`로 frontend/backend/data/AI fixture 품질 회귀 검증
- `tests/api/intro-route.test.ts`로 반복 문장 제거와 보조 필드 범위 필터링 검증
- `tests/lib/pdf-build.test.ts`로 템플릿 4종의 실제 Typst SVG/PDF 생성 검증
- `tests/lib/pdf-visual.test.ts`로 baseline PNG 기준 첫 페이지 레이아웃 시각 회귀 검증

### Tag

- Git tag: `v0.9.0`

## v0.8.0 (2026-03-15)

### Changed

- 프론트엔드 구조를 `route-first feature modules` 기준으로 재편
  - `app`: 얇은 라우트 엔트리
  - `features`: step 전용 화면 기능
  - `entities`: pipeline, intro, resume, pdf 공통 모델
  - `shared`: 공통 UI, 훅, 유틸, 스타일
  - `server`: Codex 실행, URL fetch, OCR, PDF build
- `src/app` 구조에서 발생하는 Turbopack dev panic을 피하기 위해 기본 개발 서버를 `next dev --webpack`으로 전환하고, 필요할 때만 `npm run dev:turbopack`을 사용하도록 조정
- `/resume`, `/company`, `/pdf`의 기술 스택 입력이 쉼표 기반 raw text를 입력 중에도 유지하도록 수정
- step 4 PDF 기술 스택 자동 분류에 `Frontend` 그룹 추가
- step 4 PDF 기술 스택 분류에서 `TypeScript`, `JavaScript` 같은 공유 웹 스택을 주변 기술 맥락에 따라 `Frontend` 또는 `Backend`로 분류하도록 개선

### Verified

- `npm run typecheck`
- `npm run lint`
- `npm run test`
- `npm run build`
- `npm run test:e2e`

### Tag

- Git tag: `v0.8.0`

## v0.7.0 (2026-03-15)

### Added

- GitHub Actions Docker publish 워크플로 추가: `main` push 시 검증 후 Docker Hub에 이미지 업로드
- 이력서 URL 불러오기 지원: `/resume`에서 노션, GitHub Pages 같은 공개 이력서/포트폴리오 URL 본문을 읽어 textarea에 채우는 흐름 추가
- Typst 기반 PDF step 4 추가: `/pdf`에서 export 전용 draft를 수정하고 PDF를 생성하는 흐름 추가
- 실제 Typst SVG 미리보기 API 추가: `POST /api/pdf/preview`
- PDF 전용 필드와 override 추가: `headline`, `careerDurationText`, `contacts[]`, `projects[].subtitle/link/linkLabel/highlights[]`, `pdfHighlights[]`, `pdfStrengths[]`
- PDF export와 preview 관련 API/unit/E2E 테스트 추가
- step 4 모바일 4열 수정 칩, 섹션 모달 viewport, 수정값 유지/미리보기 반영 E2E 추가

### Changed

- `docker-compose.yml` 기본 실행 방식을 로컬 build에서 Docker Hub 공개 이미지 pull 기반으로 변경
- 결과 비교 UI를 문장 단위 하이라이트와 추가/삭제/유지 요약 배지 중심으로 재구성
- Docker 실행 안내를 `docker pull`/`docker run`, 저장소 clone 후 `docker compose`, 로컬 개발 실행 세 경로로 재정리
- `README`에 Docker 직접 실행과 `docker compose` 실행 각각의 종료 절차와 volume 정리 절차를 추가
- `README`의 Docker 직접 실행 예시에서 `종료(stop)`와 `삭제(rm)` 의미를 분리해 명령 설명을 더 정확하게 정리
- Docker/Linux 실행에도 `tesseract` 기반 OCR fallback을 추가하고, 이미지 기반 상세 공고는 더 구체적인 경고/실패 안내를 반환하도록 개선
- Docker Hub 기본 이미지 경로를 실제 공개 저장소 `qrqr/resume-tailor` 기준으로 정정하고, Docker publish 워크플로를 `linux/amd64`와 `linux/arm64` 멀티아키 이미지 빌드로 확장
- 프로젝트 표시 이름과 내부 식별자를 `ResumeTailor` / `resume-tailor` 기준으로 정리하고, 기존 localStorage 키를 자동 마이그레이션하도록 조정
- Docker 이미지 override 환경 변수를 `RESUME_TAILOR_IMAGE` 기준으로 정리하고, 기존 `RESUME_MAKE_IMAGE`는 fallback으로 유지
- `README`, 서비스 기획서, 운영 런북, 로드맵의 API/CI/로그인 명령 설명을 현재 코드와 CLI 기준으로 맞추고, 문서 인덱스 중복을 축소
- `/resume`에서 PDF 전용 입력을 제거하고, step 4 `/pdf`에서만 마감 편집하도록 역할 분리
- step 4 미리보기를 HTML 중심에서 실제 Typst SVG 렌더 중심으로 변경하고, 실패 시 HTML fallback 유지
- 작업 중 중앙 모달에 `작업 중지`를 추가하고 클라이언트/서버 AI 호출 abort를 연결
- 리팩터링으로 `app-frame`, `result`, `resume-editor`, `pdf-editor` 상태/섹션 분리와 전역 스타일 파일 분리 적용
- 미사용 `TagInput` 컴포넌트와 관련 죽은 스타일 제거

### Verified

- `npm run lint`
- `npm run typecheck`
- `npm run test`
- `npm run build`
- `npm run test:e2e`
- 실제 `POST /api/pdf/preview` 호출로 SVG 미리보기 생성 확인

### Tag

- Git tag: `v0.7.0`

## v0.6.0 (2026-03-07)

### Added

- 소개글 단계에 `톤` 선택 추가: `담백하게`, `자신감 있게`, `협업 중심`, `문제 해결 중심`
- 이력서, 공고, 소개글의 마지막 저장/생성 시각 표시 추가
- 스트림 클라이언트와 stream API의 빈 결과, 형식 오류, 본문 누락 대응 테스트 추가

### Changed

- `generate-intro` 스킬과 입력 프롬프트가 `[톤 가이드]`를 우선 반영하도록 조정
- 작업 중 중앙 모달에 스피너와 단계형 진행 상태를 추가하고, 사용자 용어로 `결과 준비` 문구를 사용하도록 정리
- stream API가 빈 결과와 형식 오류를 더 구체적인 사용자용 메시지로 반환하도록 개선

### Verified

- `npm run lint`
- `npm run typecheck`
- `npm run test`
- `npm run test:e2e -- tests/e2e/flow.spec.ts`

### Tag

- Git tag: `v0.6.0`

## v0.5.0 (2026-03-07)

### Added

- Docker 실행 환경 추가: `Dockerfile`, `docker-compose.yml`, `codex-home` volume 기반 공유 실행
- 프로젝트 구조 문서 추가: [PROJECT_STRUCTURE.md](./PROJECT_STRUCTURE.md)
- 채용공고 URL 불러오기 지원: `/company`에서 붙여넣기, `txt`, URL 입력을 같은 분석 흐름으로 연결
- 채용공고 불러오기 가이드 문서 추가: [COMPANY_FETCH_GUIDE.md](./COMPANY_FETCH_GUIDE.md)
- 상세 본문이 이미지인 공고를 위한 macOS Vision OCR fallback 추가
- 채용공고 정규화 회귀 테스트 11개와 소개글 stale 이유 헬퍼 테스트 추가
- 소개글 생성 전에 필수와 우대 요건, 이력서 근거를 묶는 내부 `작성 앵커` 계산과 결과 화면의 `공고와 연결한 내 경험` 섹션 추가
- 소개글에 아직 덜 반영된 연결 포인트를 위한 `missingButRelevant[]`와 결과 화면의 `더 살릴 수 있는 점` 섹션 추가
- Wanted 와 Jumpit URL 추출 결과를 반영한 company route golden case 추가
- stale 흐름 E2E 추가: 이력서 수정 시 회사와 결과 무효화, 공고 수정 시 소개글 재생성 필요
- 중앙 진행 모달과 하단 기록 패널의 SSE 로그 표시 스모크 테스트 추가

### Changed

- `README`와 `docs` 인덱스를 설치, 구조, 운영 기준으로 재정리
- 문서 링크를 저장소 상대경로 기준으로 통일
- 사람인 relay 공고는 `view -> view-ajax -> view-detail` 순서로 현재 공고 상세를 우선 추출하도록 개선
- 잡코리아 `GI_Read` 공고는 `GI_Read_Comt_Ifrm` 상세 iframe을 직접 읽도록 개선
- 잡코리아와 사람인 공고 추출 시 추천공고, 하단 안내, footer 문구가 본문에 섞이지 않도록 정제 규칙 강화
- 원티드와 점핏 공고는 정적 HTML만으로 본문이 안정적으로 잡히는지 회귀 테스트를 추가
- `company` API 응답 전에 `normalizeCompany()` 후처리를 적용해 복지, 추천공고, 중복 bullet 노이즈를 정리
- 결과 단계에서 `이력서 변경`, `공고 변경` 기준으로 다시 만들기 이유와 배지를 표시
- 소개글 기준 정보(`introSource`)를 유지해 수정 후에도 stale 이유가 계속 보이도록 조정
- `shortIntro`와 `longIntro`가 공고 요건과 프로젝트, 성과 근거를 더 직접 연결하도록 프롬프트와 후처리를 강화
- 소개글 후처리에서 공고 요건이 본문에 직접 드러났는지 기준으로 `missingButRelevant[]`를 계산하도록 조정
- `저장 전 확인`의 누락 항목을 누르면 해당 입력 위치로 스크롤 및 포커스 이동하도록 개선
- 작업 중 상태는 중앙 모달만 대표로 보이고, 스티키와 카드 내부의 중복 진행 알림은 제거하도록 정리

### Verified

- `docker compose config`
- `docker compose build app`
- 컨테이너 내부 `codex --version` 확인
- `npm run lint`
- `npm run typecheck`
- `npm run test`
- `npm run test:e2e -- tests/e2e/flow.spec.ts`
- 실제 사람인 URL 추출 확인
- 실제 잡코리아 URL 추출 확인

### Tag

- Git tag: `v0.5.0`

## v0.4.0 (2026-03-07)

### Added

- 소개글 결과 구조에 `longIntro`를 추가하고, 생성 가이드와 저장, 복원, 검증 로직을 3단계(`oneLineIntro`, `shortIntro`, `longIntro`)로 확장
- 작업 실행 중 상단을 가리지 않는 중앙 진행 모달과 하단 접이식 작업 기록 패널 추가
- 기본은 현재 값만 보이고 hover 또는 focus 때만 `생각 깊이` 힌트가 드러나는 미니멀 칩 UI 추가

### Changed

- 이력서, 공고, 소개글 단계 카드를 작업 중 상태가 드러나는 입력과 확인 흐름으로 재구성
- 단계 이동 스티키의 클릭 영역을 카드 전체로 확장하고, 소개글 단계의 중복 안내와 불필요한 버튼을 제거
- 이력서 정리 화면에서 이름 입력을 제거하고, 필수 항목 안내를 저장 영역의 강조 노트로 이동
- 작업 기록 문구를 사용자 중심 문장으로 정리하고, `더 보기`와 `비우기` 동작을 제거

### Verified

- `npm run lint`
- `npm run typecheck`
- `npm run test`
- `npm run test:e2e -- tests/e2e/flow.spec.ts`

### Tag

- Git tag: `v0.4.0`

## v0.3.0 (2026-03-07)

### Added

- 실행 설정 연동 추가: 이력서, 채용공고, 자기소개 생성 API와 SSE 경로에서 `modelReasoningEffort` 옵션을 받을 수 있도록 확장
- 실행 옵션 전달 검증 테스트 추가

### Changed

- 편집 UI를 한글 폼 중심으로 정리하고 반복 상태 카드와 배지를 제거해 화면 밀도를 단순화
- 상단 sticky 영역을 단계 이동 중심으로 축소하고, 태블릿 이하에서는 고정을 해제해 본문 가림 문제를 줄임
- 결과 화면을 세로 검토 흐름으로 재배치해 문장 확인과 복사 동선을 단순화
- 모델 ID 입력을 제거하고 이성 수준만 선택하도록 변경
- 이성 수준 기본값을 `Medium`으로 조정

### Verified

- `npm run lint`
- `npm run typecheck`
- `npm run test`

### Tag

- Git tag: `v0.3.0`

## v0.2.0 (2026-03-06)

### Added

- 페이지 분리 플로우 도입: `/resume`, `/company`, `/result`
- JSON 확정 상태 기반 파이프라인(`resumeConfirmedJson`, `companyConfirmedJson`)
- SSE 스트림 API 추가
  - `POST /api/resume/stream`
  - `POST /api/company/stream`
  - `POST /api/intro/stream`
- AI 분석 로그 실시간 표시(UI 로그 패널)
- 작업 중 상태 표시(스피너와 경과 시간)
- 파이프라인 전역 상태 관리(`PipelineProvider`)

### Changed

- 루트(`/`) 진입 시 `/resume`으로 리다이렉트
- 결과 최신성(stale) 규칙 추가
- `@openai/codex-sdk` 스트리밍 실행 경로(`runStreamed`) 지원
- 에러 정규화 처리 강화(`normalizeApiError`)

### Verified

- `npm run lint`
- `npm run typecheck`
- `npm run test`
- `npm run build`
- `/api/resume/stream` SSE 스모크 테스트

## v0.1.0 (2026-03-06)

### Added

- 로컬 MVP 기본 구조(Next.js + 3개 API + SKILL 연동)
- `txt` 업로드와 텍스트 입력, JSON 편집, 소개문 생성 기본 UI
- API 라우트 테스트(Vitest)
- 기본 개발 문서와 서비스 기획서

### Tag

- Git tag: `v0.1.0`
