---
name: resume-pdf
description: 승인된 기본 또는 회사별 이력서의 PDF 양식과 색상을 고르고 로컬에서 PDF와 첫 페이지 미리보기를 출력하거나 여러 디자인을 비교한다.
---

프로젝트 루트에서 승인본 JSON과 출력 디자인을 선택한다. 버전이 모호하면 private-data/resumes 안의 후보 중 어떤 버전인지 묻는다.

1. `npm run --silent resume -- pdf-options`로 현재 양식과 색상을 조회한다. 사용자가 지정한 디자인은 바로 적용하고, 선택이 필요하면 양식 이름·특징과 색상 후보를 간단히 보여준다. 기본 디자인을 요청하면 옵션을 생략한다.
2. `npm run --silent resume -- pdf "<승인본.json>" "output/pdf/<버전-디자인>.pdf" <templateId> <themeId>`로 출력한다. 직접 고른 색상은 테마를 custom으로 지정하고 마지막 인수로 따옴표로 감싼 "#RRGGBB" 값을 준다. 같은 이름의 PDF나 PNG가 있으면 새 이름을 사용한다.
3. 출력된 PDF의 절대 경로를 링크하고 첫 페이지 PNG를 대화에 표시한다. 비교 요청은 같은 승인본으로 각 조합을 출력하고 디자인 이름을 붙인다. PNG 생성 오류는 출력 메시지에 따라 알린다.
