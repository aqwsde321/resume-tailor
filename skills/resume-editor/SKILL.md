---
name: resume-editor
description: 기존 이력서를 질문으로 보완하거나 공고 URL·본문에 맞춰 회사별 이력서를 완성한다. 원본 근거와 수정 전후를 보여주고 사용자가 승인한 버전을 저장할 때 사용한다.
---

프로젝트 루트에서 실행한다. 웹 서버 없이 현재 대화에서 질문하고 답을 받는다.

1. 사용자가 준 텍스트를 그대로 읽거나 파일은 `npm run --silent resume -- extract <파일>`로 읽는다. 추출 경고가 있으면 해당 부분을 확인한다. 저장된 기본 버전은 `private-data/resumes/`에서 찾는다. 기존 웹 앱 자료를 지정하면 `private-data/workspace/workspace.json`의 `master.resume` 또는 선택한 `works[]`의 회사·공고·프로젝트만 필요한 만큼 읽는다. 동명 공고는 확정된 공고와 직무를 확인한다.
2. 기본 이력서 개선은 프로젝트 하나의 원본 문장을 짚고, 역할·결정·성과 중 글을 실제로 개선할 사실 하나만 묻는다. 답을 기다린다. 모르는 내용은 생략한다. 충분한 사실이 있으면 바로 수정안을 만든다.
3. 공고 본문은 바로 분석하고 URL은 `npm run --silent resume -- job <URL>`로 가져온다. 접근 실패 또는 본문 누락 시 공고 본문을 요청한다. 필수 자격·우대사항·주요 업무를 구분해 원문 표현과 대응하는 경험을 보여준다. 분석만 요청하면 여기서 끝낸다.
4. 맞춤 편집은 가장 중요한 요건과 원본 프로젝트의 연결부터 설명한다. 이번 대화의 답과 기존 버전 `evidence`의 질문·답변을 재사용하고 부족한 사실만 한 번에 하나씩 묻는다. 확인된 성과를 첫 문장에 배치한다. 모든 변경 문구를 기존 문장·수정안·원본 또는 사용자 답변 근거와 함께 나란히 보여준다. 승인 범위가 일부이면 해당 문구만 반영한다.
5. 기존 버전이 있으면 변경분만 `{"resume": {바꾼 최상위 필드}, "evidence": [...]}`로 `private-data/` 아래에 준비한다. 배열 필드는 전체 배열을 넣고, 회사 버전은 `company` 전체를 추가한다. `evidence`에는 이번에 승인한 수정안마다 `target`(예: `summary`, `projects[0].description`), `before`, `after`와 원본 문장 `source` 또는 사용자 질문·답변 `question`·`answer`, 관련 공고 요건 `requirement`를 넣는다. 필드 형식은 `src/shared/lib/schemas.ts`의 ResumeSchema와 CompanySchema를 따른다. `npm run --silent resume -- save --from <기존 버전.json> <변경분.json> private-data/resumes/<기본-또는-회사>-v<N>.json`으로 저장하면 연락처·프로젝트·사진과 기존 근거가 이어진다. 기존 버전이 없을 때만 전체 문서를 준비해 `npm run --silent resume -- save <초안.json> <새 버전.json>`을 사용한다. 이전 버전과 웹 앱 원본은 보존한다. 다음 대화에서 이어갈 수 있게 저장 경로를 알려준다.

PDF 출력 요청은 승인 버전 경로와 함께 resume-pdf 스킬로 이어간다.
