# 웹 ERD 관리 사이트 기획서

이 문서는 웹 ERD 관리 사이트의 기능별 기획서를 관리하는 목차 문서다.

제품 전체 맥락은 [웹 ERD 관리 사이트 제품 개요](product-overview.md)를 기준으로 확인하고, 각 기능의 상세 요구사항은 아래 기능별 기획서를 따른다.

## 기능별 기획서

- [공통 기능 기획](features/common.md)
- [인증 기능 기획](features/auth.md)
- [프로젝트 관리 기능 기획](features/projects.md)
- [업무 폴더 및 ERD 작업 공간 기능 기획](features/folders-and-diagrams.md)
- [ERD 편집기 기능 기획](features/erd-editor.md)
- [테이블 관리 기능 기획](features/tables.md)
- [컬럼 관리 기능 기획](features/columns.md)
- [테이블 제약조건 및 네이밍 정책 기획](features/table-constraints.md)
- [관계 관리 기능 기획](features/relationships.md)
- [ERD 파일 가져오기/내보내기 기능 기획](features/erd-file-exchange.md)
- [권한 관리 기능 기획](features/permissions.md)
- [프로젝트 DBMS 설정 기능 기획](features/project-dbms-settings.md)
- [자동 저장 기능 기획](features/autosave.md)
- [프로젝트 변경 이력 기능 기획](features/project-change-history.md)
- [버그 및 신규 기능 제보 수집 기능 기획](features/feedback.md)
- [피드백 리뷰 기능 기획](features/feedback-review.md)
- [QA 결과 조회 기능 기획](features/qa-results.md)
- [릴리즈 노트 자동 생성 기능 기획](features/release-notes.md)
- [MCP 서버 및 API 키 관리 기능 기획](features/mcp-server.md)
- [헤더 영역 기획](features/header-area.md)

## 문서 관리 기준

- 기능별 상세 요구사항은 각 기능 기획서에 작성한다.
- 여러 기능에 걸친 제품 맥락은 [웹 ERD 관리 사이트 제품 개요](product-overview.md)에 작성한다.
- 구현 기술, 데이터 모델, 테스트 전략은 [웹 ERD 관리 사이트 개발 스펙](../specs/development-spec.md)에 작성한다.
- 화면 구조와 시각 기준은 [웹 ERD 관리 사이트 디자인 스펙](../specs/design-spec.md)에 작성한다.
- 날짜로 시작하는 `docs/superpowers/` 하위 작업 기록은 공식 기획서와 스펙에 반영 가능한 내용을 확인한 뒤 삭제한다.
- 기존 2026년 작업 기록은 정리했으며, 최신 기준은 [에이전트 작업 기록 정리](../superpowers/README.md)를 참고한다.
- 공식 기획서와 작업 기록이 충돌하면 공식 기획서, 개발 스펙, 디자인 스펙을 우선한다.
