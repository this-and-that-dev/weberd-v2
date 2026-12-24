# AGENTS.md

## 문서 작성 언어

- AGENTS.md에 글을 작성할 때는 최대한 한국어로 작성한다.

## Git 커밋 전 확인

- 이 저장소에서 git 커밋을 만들기 전에는 반드시 [팀 협업 Git 커밋 전략](docs/process/git-collaboration-strategy.md)을 먼저 읽고 따른다.
- 커밋 메시지는 Conventional Commits의 `type(scope): summary` 형식을 유지하되, `summary`는 반드시 한글로 작성한다.
- 코딩 작업은 사용자가 직접 확인한 뒤 커밋을 요청한 경우에만 `main`에 커밋하고 push한다.

## 개발 착수 기준

- 사용자가 기능 아이디어, 흐름, 정책, 화면 방향을 논의하는 동안에는 코드와 문서를 수정하지 않고 검토와 제안만 한다.
- 코드, 문서, 설정 파일 수정은 사용자가 `개발해줘`, `구현해줘`, `반영해줘`, `수정해줘`, `작업해줘`처럼 명시적으로 작업 착수를 요청한 경우에만 진행한다.
- 사용자의 표현이 모호하면 바로 수정하지 않고, 먼저 개발 착수 여부를 확인한다.
- 단, 사용자가 `기획서에 정리해줘`, `작업 규칙에 추가해줘`처럼 문서 수정 대상을 명확히 말한 경우에는 해당 문서 수정 요청으로 본다.

## 피드백 검토 기준

- 피드백 검토, 수동 검토 요청, 자동 검토 요청, 피드백 기반 코드 수정 작업을 시작하기 전에는 반드시 [피드백 검토 운영 기준](docs/process/feedback-review-guidelines.md)을 먼저 읽고 따른다.
- 검토 기준 문서를 특정할 수 없으면 임의로 검토하거나 수정하지 않고, 기준 문서 지정이 필요하다는 내용을 검토 결과에 남긴다.

## 기획 우선 개발 사이클

- 사용자가 현재 기획서에 없는 기능 개발을 요청하면, 먼저 관련 기획 문서를 확인한다.
- 요청한 기능이 기획서에 없거나 요구사항이 부족하면, 개발 전에 기획 문서에 기능 목적, 화면 요구사항, 동작 요구사항, 테스트 기준을 먼저 추가하거나 수정한다.
- 개발을 시작하기 전에는 반드시 [웹 ERD 관리 사이트 디자인 스펙](docs/specs/design-spec.md)을 읽고, 화면과 상호작용 구현이 디자인 기준과 어긋나지 않게 한다.
- 기획 문서를 반영한 뒤 그 내용에 맞춰 개발을 진행한다.
- 개발이 끝나면 기획서의 테스트 기준 또는 새로 추가한 테스트 기준에 따라 검증한다.
- 개발이 끝나면 [개발 진행 체크리스트](docs/tracking/development-progress-checklist.md)를 확인하고, 완료된 항목만 체크박스에 체크한다.
- 구현 결과가 기획과 달라졌다면, 코드를 임의 기준으로 맞추기보다 기획 문서를 다시 보정한 뒤 구현과 테스트를 정합하게 맞춘다.

## 문서 목차

- [팀 협업 Git 커밋 전략](docs/process/git-collaboration-strategy.md)
- [피드백 검토 운영 기준](docs/process/feedback-review-guidelines.md)
- [피드백 리뷰 기능 기획](docs/planning/features/feedback-review.md)
- [QA 결과 조회 기능 기획](docs/planning/features/qa-results.md)
- [MCP 서버 및 API 키 관리 기능 기획](docs/planning/features/mcp-server.md)
- [웹 ERD 관리 사이트 기획서](docs/planning/web-erd-product-plan.md)
- [웹 ERD 관리 사이트 제품 개요](docs/planning/product-overview.md)
- [웹 ERD 관리 사이트 개발 스펙](docs/specs/development-spec.md)
- [개발 진행 체크리스트](docs/tracking/development-progress-checklist.md)
- [웹 ERD 관리 사이트 디자인 스펙](docs/specs/design-spec.md)
