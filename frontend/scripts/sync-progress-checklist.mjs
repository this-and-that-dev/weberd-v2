import fs from "node:fs";
import path from "node:path";

const FRONTEND_ROOT = process.cwd();
const REPO_ROOT = path.resolve(FRONTEND_ROOT, "..");
const DOCS_ROOT = path.join(REPO_ROOT, "docs");
const CHECKLIST_PATH = path.join(DOCS_ROOT, "tracking", "development-progress-checklist.md");

const CHECKS = {
  "소개 페이지 `/intro` 라우트 구현": all(
    exists("src/app/intro/page.tsx"),
    hasText("src/app/intro/page.tsx", "Web ERD"),
  ),
  "제품 로고, 파비콘, 앱 아이콘, 공유 미리보기용 브랜드 자산 구현": all(
    exists("public/favicon.svg"),
    exists("public/apple-icon.png"),
    exists("public/opengraph-image.png"),
    exists("src/components/ui/brand-logo.tsx"),
  ),
  "소개 페이지 핵심 가치 섹션과 로그인/프로젝트 진입 CTA 구현": all(
    hasText("src/app/intro/page.tsx", "productStorySections"),
    hasText("src/app/intro/page.tsx", 'href="/login"'),
    hasText("src/app/intro/page.tsx", 'href="/projects"'),
  ),
  "소개 페이지 실제 프로젝트 상세 기반 미리보기 구현": all(
    hasText("src/app/intro/page.tsx", "ProjectDetailPreview"),
    hasText("src/app/intro/page.tsx", "Commerce ERD"),
    hasText("src/app/intro/page.tsx", "테이블 검색"),
    hasText("src/app/intro/page.tsx", "미니맵"),
    hasText("src/app/intro/page.tsx", "테이블 상세 레이어"),
  ),

  "아이디, 비밀번호, 이름 기반 회원가입 구현(휴대폰번호/추가 이메일은 내정보에서 선택 입력)": all(
    exists("src/app/api/auth/register/route.ts"),
    hasText("src/features/auth/credentials-auth-form.tsx", "passwordConfirm"),
    hasText("src/features/auth/credentials-auth-form.tsx", "Field label=\"이름\""),
  ),
  "아이디와 추가 이메일 중복 검증 구현": all(
    hasText("src/app/api/auth/register/route.ts", "P2002"),
    hasText("src/app/api/auth/register/route.ts", "loginId"),
    hasText("src/server/actions/account.ts", "다른 계정에서 사용 중인 이메일입니다."),
  ),
  "비밀번호 해시 저장 구현": all(
    hasText("src/app/api/auth/register/route.ts", "hashPassword"),
    hasText("src/app/api/auth/register/route.ts", "passwordHash"),
  ),
  "아이디 로그인 식별자 저장과 정규화 이메일, 추가 이메일, 핸드폰번호 암호문 및 조회용 해시 저장 구현": all(
    hasText("prisma/schema.prisma", "loginId              String          @unique"),
    hasText("src/app/api/auth/register/route.ts", "encryptUserPii"),
    hasText("src/app/api/auth/register/route.ts", "emailHash"),
    hasText("src/server/actions/account.ts", "phoneNumberEncrypted"),
    hasText("src/server/actions/account.ts", "phoneNumberHash"),
  ),
  "추가 이메일 중복 검증, 아이디 찾기, 비밀번호 변경 본인 확인의 해시 기반 조회 전환": all(
    hasText("src/server/actions/account.ts", "emailHash"),
    hasText("src/app/api/auth/find-id/route.ts", "getUserPiiHash"),
    hasText("src/app/api/auth/change-password/route.ts", "getUserPiiHash"),
  ),
  "Auth.js 기반 로그인과 로그아웃 구현": all(
    exists("src/app/api/auth/[...nextauth]/route.ts"),
    hasText("src/components/layout/app-shell.tsx", "signOut"),
    hasText("src/features/auth/credentials-auth-form.tsx", "signIn"),
  ),
  "아이디 찾기 구현(이름(필수)+휴대폰번호 또는 이름(필수)+추가 이메일 조합 기반)": all(
    exists("src/app/api/auth/find-id/route.ts"),
    hasText("src/features/auth/account-recovery-form.tsx", "find-id"),
    hasText("src/app/api/auth/find-id/route.ts", "buildIdentityConditions"),
  ),
  "현재 사용자 세션 조회 구현": hasText("src/server/auth/session.ts", "getCurrentSession"),
  "보호된 화면 접근 제어 구현": hasText("src/server/auth/session.ts", "requireUser"),
  "비로그인 사용자 로그인 화면 리다이렉트 구현": hasText("src/server/auth/session.ts", "/login?callbackUrl="),
  "로그인 후 원래 접근 경로 복귀 처리": hasText("src/features/auth/credentials-auth-form.tsx", "callbackUrl"),
  "비로그인 계정 분실 대응 비밀번호 변경 구현(아이디 + 이름 + 휴대폰번호 또는 아이디 + 이름 + 추가 이메일 본인 확인 + 새 비밀번호 정책 검증)": all(
    exists("src/app/api/auth/change-password/route.ts"),
    hasText("src/features/auth/account-recovery-form.tsx", "newPasswordConfirm"),
    hasText("src/app/api/auth/change-password/route.ts", "passwordChangedAt"),
  ),
  "로그인 화면 자동 로그인 유지 체크박스 구현 및 세션 연장 정책 반영": all(
    hasText("src/features/auth/credentials-auth-form.tsx", "rememberMe"),
    hasText("src/lib/auth/options.ts", "maxAge: 7 * 24 * 60 * 60"),
  ),
  "자동 로그인 세션 최대 7일 유지 정책 적용": hasText("src/lib/auth/options.ts", "maxAge: 7 * 24 * 60 * 60"),
  "회원 프로필 아이콘 관리 구현(사진, 이모티콘, 이름 첫 글자 fallback)": all(
    hasText("src/components/ui/avatar.tsx", "parseUserAvatar"),
    hasText("src/components/ui/avatar.tsx", 'avatar.kind === "image"'),
    hasText("src/components/ui/avatar.tsx", 'avatar.kind === "emoji"'),
    hasText("src/components/ui/avatar.tsx", "avatar.initial"),
    hasText("src/app/profile/page.tsx", "ProfileAvatarField"),
  ),
  "내정보 화면 프로필 아이콘 오른쪽 위 액션 메뉴 구현": all(
    hasText("src/features/account/profile-avatar-field.tsx", "right-0 top-0"),
    hasText("src/features/account/profile-avatar-field.tsx", "Pencil"),
    hasText("src/features/account/profile-avatar-field.tsx", "사진 선택"),
    hasText("src/features/account/profile-avatar-field.tsx", "이모티콘 선택"),
    hasText("src/features/account/profile-avatar-field.tsx", "프로필 삭제"),
  ),
  "헤더 사용자 드롭다운 계정 요약과 프로젝트 멤버 표시의 공용 원형 Avatar 적용": all(
    hasText("src/components/layout/app-shell.tsx", "<UserAvatar"),
    hasText("src/features/projects/project-member-chip.tsx", "<UserAvatar"),
    hasText("src/features/projects/project-share-button.tsx", "<UserAvatar"),
  ),

  "프로젝트 생성 구현": hasText("src/server/actions/platform.ts", "createProjectAction"),
  "프로젝트 목록 조회 구현": hasText("src/server/projects/queries.ts", "listProjectsForUser"),
  "프로젝트 상세 조회 구현": hasText("src/server/projects/queries.ts", "getProjectOverviewForUser"),
  "프로젝트 이름과 설명 수정 구현": hasText("src/server/actions/platform.ts", "updateProjectAction"),
  "프로젝트 삭제 구현": hasText("src/server/actions/platform.ts", "deleteProjectAction"),
  "프로젝트 소프트 삭제와 대시보드 휴지통 복구/영구 삭제 구현": all(
    hasText("prisma/schema.prisma", "deletedAt   DateTime?"),
    exists("prisma/migrations/20260608020000_project_soft_delete/migration.sql"),
    hasText("src/server/actions/platform.ts", "restoreProjectAction"),
    hasText("src/server/actions/platform.ts", "permanentlyDeleteProjectAction"),
    hasText("src/server/projects/queries.ts", "listDeletedProjectsForUser"),
    exists("src/features/dashboard/dashboard-trash-section.tsx"),
  ),
  "프로젝트 생성 시 DBMS 필수 선택 구현": all(
    hasText("src/server/actions/platform.ts", "dbmsType"),
    hasText("src/features/projects/dbms-select-field.tsx", "dbmsType"),
  ),
  "프로젝트 설정 화면에서 DBMS 읽기 전용 표시 구현": all(
    hasText("src/features/projects/project-edit-form.tsx", "DBMS"),
    hasText("src/features/projects/project-edit-form.tsx", "dbmsType"),
  ),
  "프로젝트 설정 화면에서 PK/UK/INDEX 제약조건 기본 정책 요약과 수정 레이어 구현": all(
    hasText("src/features/projects/project-edit-form.tsx", "ProjectConstraintPolicyCard"),
    hasText("src/features/projects/project-constraint-policy-card.tsx", "PK"),
    hasText("src/features/projects/project-constraint-policy-card.tsx", "INDEX"),
  ),
  "제약조건 기본 정책 저장 시 페이지 리프레시 없는 반영과 기존 제약조건 이름 일괄 수정 구현": all(
    hasText("src/features/projects/project-constraint-policy-card.tsx", "updateConstraintNamingRulesAction"),
    hasText("src/server/actions/platform.ts", "buildConstraintBulkRenamePlan"),
    hasText("src/server/actions/platform.ts", "renamedConstraints"),
  ),
  "프로젝트 생성 직후 업무 폴더가 없을 때 좌측 탐색 패널은 안내만 표시하고 중앙 캔버스에 `첫 업무 폴더 만들기` 빈 상태 구현": all(
    hasText("src/features/projects/project-folder-tree.tsx", "첫 업무 폴더를 만들어 ERD 작업을 시작하세요."),
    hasText("src/features/projects/canvas-zoom-controller.tsx", "첫 업무 폴더 만들기"),
  ),

  "업무 폴더 생성 구현": hasText("src/server/actions/platform.ts", "createFolderAction"),
  "업무 폴더 목록 조회 구현": hasText("src/server/projects/queries.ts", "folders"),
  "업무 폴더 상세 조회 구현": hasText("src/server/projects/queries.ts", "getFolderForUser"),
  "업무 폴더 이름과 설명 수정 구현": hasText("src/server/actions/platform.ts", "updateFolderAction"),
  "업무 폴더 삭제 구현": hasText("src/server/actions/platform.ts", "deleteFolderAction"),
  "같은 프로젝트 안의 폴더명 대소문자 무시 중복 검증 구현": all(
    hasText("src/server/actions/platform.ts", "nameKey: normalizeNameKey"),
    hasText("src/server/actions/platform.ts", "같은 프로젝트에 이미 사용 중인 업무 폴더명입니다."),
  ),
  "폴더 삭제 후 프로젝트 화면의 업무 폴더 탭 이동 구현": hasText(
    "src/server/actions/platform.ts",
    "redirect(`/projects/${parsed.data.projectId}`)",
  ),

  "프로젝트 생성자를 소유자로 등록": all(
    hasText("src/server/actions/platform.ts", "ProjectRole.OWNER"),
    hasText("src/server/actions/platform.ts", "projectMember.create"),
  ),
  "가입된 회원 선택 기반 멤버 추가 구현": all(
    hasText("src/server/actions/platform.ts", "addMemberAction"),
    hasText("src/features/projects/new-project-member-setup-field.tsx", "members"),
    hasText("src/server/actions/platform.ts", "targetUsers"),
  ),
  "새 멤버 기본 역할 `편집자` 적용": hasText(
    "src/server/actions/platform.ts",
    "role: ProjectRole.EDITOR",
  ),
  "추가 가능한 멤버 역할을 `편집자`로 제한": all(
    hasText("src/server/actions/platform.ts", "editorMemberIds"),
    hasText("src/server/actions/platform.ts", "role: ProjectRole.EDITOR"),
  ),
  "추가 가능한 역할을 `편집자`, `조회자`로 제한": hasText(
    "src/server/actions/platform.ts",
    "z.enum([ProjectRole.EDITOR, ProjectRole.VIEWER])",
  ),
  "소유자 권한 추가와 소유권 이전 차단": hasText(
    "src/server/actions/platform.ts",
    "소유자는 멤버 목록에서 변경할 수 없습니다.",
  ),
  "편집자 멤버 추가/제거 기반 멤버 관리 구현": all(
    hasText("src/server/actions/platform.ts", "editorMembersToAdd"),
    hasText("src/server/actions/platform.ts", "editorMembersToRemove"),
    hasText("src/features/projects/new-project-member-setup-field.tsx", "initialEditorMemberIds"),
  ),
  "멤버 제거 구현": hasText("src/server/actions/platform.ts", "removeMemberAction"),
  "공유 링크 활성화 설정 구현": all(
    hasText("src/server/actions/platform.ts", "updateProjectShareLinkAction"),
    hasText("src/server/actions/platform.ts", "isShareEnabled: parsed.data.isShareEnabled"),
    hasText("src/features/projects/project-share-button.tsx", "isShareEnabled"),
  ),
  "공유 링크 활성화 프로젝트의 읽기 전용 접근 처리": all(
    hasText("src/server/projects/queries.ts", "getSharedProjectOverview"),
    hasText("src/server/projects/queries.ts", "isShareEnabled: true"),
    hasText("src/app/share/[shareToken]/page.tsx", "canEdit={false}"),
  ),
  "서버 액션별 프로젝트 권한 검사 구현": all(
    hasText("src/server/actions/platform.ts", "requireProjectOwner"),
    hasText("src/server/actions/platform.ts", "requireProjectEditor"),
  ),

  "업무 폴더 생성 시 단일 ERD 작업 공간 생성 구현": all(
    hasText("src/server/actions/platform.ts", "tx.diagram.create"),
    hasText("src/server/actions/platform.ts", "folderId: createdFolder.id"),
  ),
  "선택된 업무 폴더의 ERD 상세 조회 구현": all(
    hasText("src/server/projects/queries.ts", "diagrams"),
    hasText("src/features/projects/project-workspace-client.tsx", "activeDiagram"),
  ),
  "선택된 업무 ERD의 테이블 목록 조회 구현": all(
    hasText("src/server/projects/queries.ts", "tables"),
    hasText("src/features/projects/project-workspace-client.tsx", "activeDiagram"),
    hasText("src/features/projects/project-folder-tree.tsx", "folder.tables"),
  ),
  "업무 이름과 설명 수정 시 ERD 표시 정보 동기화 구현": hasText(
    "src/server/actions/platform.ts",
    "tx.diagram.updateMany",
  ),
  "업무 폴더 삭제 시 ERD 데이터 삭제 구현": hasText("src/server/actions/platform.ts", "tx.erdFolder.delete"),
  "업무 ERD별 테이블 수와 관계 수 표시 구현": all(
    hasText("src/features/projects/project-workspace-client.tsx", "tableCount"),
    hasText("src/features/projects/project-workspace-client.tsx", "relationshipCount"),
  ),
  "마지막 수정자와 마지막 수정 시간 표시 구현": all(
    hasText("src/server/projects/queries.ts", "getFolderActivity"),
    hasText("src/features/projects/project-workspace-client.tsx", "latestUpdatedAt"),
  ),
  "업무 폴더 선택 시 중앙 ERD 편집 캔버스 표시 구현": hasText(
    "src/features/projects/canvas-zoom-controller.tsx",
    "DiagramCanvas",
  ),
  "좌측 선택 폴더 아래 테이블 목록 표시 구현": hasText(
    "src/features/projects/project-folder-tree.tsx",
    "folder.tables",
  ),
  "캔버스 테이블 노드 크기 조절 구현": all(
    hasText("src/features/projects/diagram-canvas.tsx", "type ResizeState"),
    hasText("src/features/projects/diagram-canvas.tsx", "data-canvas-resize-handle"),
    hasText("src/server/actions/platform.ts", "getTablePlacementChangeActionType"),
  ),
  "테이블 생성 구현": hasText("src/server/actions/platform.ts", "createTableAction"),
  "테이블 이름, 표시명, 보조명, 설명 수정 구현": all(
    hasText("src/server/actions/platform.ts", "updateTableAction"),
    hasText("src/server/actions/platform.ts", "secondaryName"),
  ),
  "테이블 위치 좌표 저장 구현": hasText("src/server/actions/platform.ts", "updateTablePositionAction"),
  "테이블 삭제 구현": hasText("src/server/actions/platform.ts", "deleteTableAction"),
  "ClickHouse 전용 MergeTree `ORDER BY` 키 저장 모델 구현": all(
    hasText("prisma/schema.prisma", "model TableClickHouseOrderByKey"),
    hasText("prisma/schema.prisma", "clickhouseOrderByKeys"),
    exists("prisma/migrations/20260520010000_clickhouse_order_by_keys/migration.sql"),
  ),
  "같은 ERD 안의 테이블명 대소문자 무시 중복 검증 구현": hasText(
    "src/server/actions/platform.ts",
    "isTableNameDuplicated",
  ),
  "테이블 표시명과 보조명 중복 허용 처리": all(
    hasText("src/server/actions/platform.ts", "displayName: parsed.data.displayName"),
    hasText("src/server/actions/platform.ts", "secondaryName: parsed.data.secondaryName"),
  ),
  "테이블 삭제 시 컬럼 수와 연결 관계 수 표시 구현": hasText(
    "src/app/projects/[projectId]/page.tsx",
    "컬럼 {table._count.columns}개, 관계 {relationshipCount}개 삭제를 확인합니다.",
  ),
  "테이블 삭제 후 ERD 편집기 선택 해제 구현": hasText(
    "src/server/actions/platform.ts",
    "redirect(`/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`)",
  ),
  "컬럼 생성 구현": hasText("src/server/actions/platform.ts", "createColumnAction"),
  "컬럼명 수정 구현": hasText("src/server/actions/platform.ts", "updateColumnAction"),
  "컬럼 타입 모델 `type`, `length`, `precision`, `scale` 저장 구현": all(
    hasText("src/server/actions/platform.ts", "resolveColumnTypeMetrics"),
    hasText("prisma/schema.prisma", "precision"),
    hasText("prisma/schema.prisma", "scale"),
  ),
  "컬럼 타입 combobox 검색 입력과 후보 선택 구현": all(
    hasText("src/features/table-management/table-management-panel.tsx", 'role="combobox"'),
    hasText("src/features/table-management/table-management-panel.tsx", "filteredTypeOptions"),
    hasText("src/features/table-management/table-management-panel.tsx", "selectType(option.value)"),
  ),
  "Not Null, 기본값, 설명 저장 구현": all(
    hasText("src/server/actions/platform.ts", "notNull: parsed.data.notNull"),
    hasText("src/server/actions/platform.ts", "defaultValue: parsed.data.defaultValue"),
    hasText("src/server/actions/platform.ts", "description: parsed.data.description"),
  ),
  "제약조건 포함 여부를 기준으로 컬럼 그리드 `Key` 파생 표시 구현": all(
    hasText("src/features/projects/project-workspace-client.tsx", "column.isPrimaryKey"),
    hasText("src/features/table-management/table-management-panel.tsx", "KeyRound"),
    hasText("src/features/table-management/table-management-panel.tsx", 'column.key === "PK"'),
  ),
  "컬럼 그리드 `Key` 체크박스 변경 시 단일 컬럼 PK 제약조건 동기화 구현": all(
    hasText("src/features/table-management/table-management-panel.tsx", "setIsPrimaryKey"),
    hasText("src/features/table-management/table-management-panel.tsx", "name={`isPrimaryKey:${column.id}`}"),
    hasText("src/server/actions/platform.ts", "isPrimaryKey: parsed.data.isPrimaryKey"),
  ),
  "컬럼 그리드 `Key` 체크박스 변경 시 PK 포함 컬럼 동기화와 복합 PK 구성 구현": all(
    hasText("src/features/table-management/table-management-panel.tsx", "isPrimaryKey"),
    hasText("src/server/actions/platform.ts", "saveColumnGridAction"),
    hasText("src/server/actions/platform.ts", "TableConstraintType.PRIMARY_KEY"),
  ),
  "ClickHouse 프로젝트의 컬럼 상세 `Order By 포함` 토글 구현": all(
    hasText("src/features/table-management/table-management-panel.tsx", 'table.dbmsType === "CLICKHOUSE"'),
    hasText("src/features/table-management/table-management-panel.tsx", "Order By 포함"),
    hasText("src/features/table-management/table-management-panel.tsx", 'name="clickhouseOrderByColumnId"'),
  ),
  "ClickHouse 프로젝트의 `Order By` 요약 영역과 정렬 키 순서 변경 구현": all(
    hasText("src/features/table-management/table-management-panel.tsx", "selectedOrderByColumns"),
    hasText("src/features/table-management/table-management-panel.tsx", "clickhouseOrderByColumnIds"),
    hasText("src/features/table-management/table-management-panel.tsx", "setClickhouseOrderByColumnIds"),
  ),
  "DDL 생성 시 ClickHouse MergeTree `ORDER BY` 선택 컬럼 순서 반영 구현": all(
    hasText("src/features/ddl-export/ddl-generator.ts", "clickhouseOrderByKeys"),
    hasText("src/features/ddl-export/ddl-generator.ts", "sortOrder"),
    hasText("src/features/ddl-export/ddl-generator.ts", "ORDER BY"),
  ),
  "DDL 생성 시 ClickHouse `PRIMARY KEY` 선택 컬럼 반영 구현": hasText(
    "src/features/ddl-export/ddl-generator.ts",
    "PRIMARY KEY",
  ),
  "ClickHouse 컬럼 추가 속성 `MATERIALIZED`, `ALIAS`, `EPHEMERAL`, `CODEC`, `TTL` 저장과 DDL 생성 반영 구현": all(
    hasText("prisma/schema.prisma", "model ColumnDbmsAttribute"),
    hasText("src/server/actions/platform.ts", "validateClickHouseColumnAttributes"),
    hasText("src/features/table-management/table-management-panel.tsx", "ClickHouseColumnAttributeFields"),
    hasText("src/features/ddl-export/ddl-generator.ts", "clickhouseColumnAttributes"),
  ),
  "컬럼 정렬 순서 저장 구현": hasText("src/server/actions/platform.ts", "reorderColumnAction"),
  "같은 테이블 안의 컬럼명 대소문자 무시 중복 검증 구현": hasText("src/server/actions/platform.ts", "isColumnNameDuplicated"),
  "컬럼 삭제 시 연결 관계 함께 삭제 처리": all(
    hasText("prisma/schema.prisma", "foreignKeyEdges"),
    hasText("prisma/schema.prisma", "onDelete: Cascade"),
  ),
  "컬럼 삭제 시 포함 제약조건 영향 경고와 확인/취소 분기 구현": all(
    hasText("src/server/actions/platform.ts", "affectedConstraintIds"),
    hasText("src/features/table-management/table-management-panel.tsx", "deletedColumnIds"),
  ),
  "컬럼 삭제 후 해당 테이블 선택 상태 이동 구현": hasText("src/server/actions/platform.ts", "deleteColumnAction"),
  "`TableConstraint`, `TableConstraintColumn`, `TableConstraintType` Prisma 모델과 마이그레이션 구현": all(
    hasText("prisma/schema.prisma", "model TableConstraint"),
    hasText("prisma/schema.prisma", "model TableConstraintColumn"),
    hasText("prisma/schema.prisma", "enum TableConstraintType"),
    exists("prisma/migrations/20260516000000_constraints_and_positions/migration.sql"),
  ),
  "`ProjectConstraintNamingRule`, `ConstraintNameSource` Prisma 모델과 마이그레이션 구현": all(
    hasText("prisma/schema.prisma", "model ProjectConstraintNamingRule"),
    hasText("prisma/schema.prisma", "enum ConstraintNameSource"),
    exists("prisma/migrations/20260516000000_constraints_and_positions/migration.sql"),
  ),
  "프로젝트 생성 시 PK/UK/INDEX 네이밍 규칙 초기값 생성 구현": hasText("src/server/actions/platform.ts", "projectConstraintNamingRule.createMany"),
  "제약조건 목록 조회 구현": hasText("src/server/projects/queries.ts", "constraints"),
  "우측 플로팅 패널의 `제약조건` 탭 UI 구현": all(
    hasText("src/features/projects/table-management-layer.tsx", "TableManagementPanel"),
    hasText("src/features/table-management/table-management-panel.tsx", "constraints"),
  ),
  "제약조건 탭의 PK/UK 식별자 영역과 INDEX 영역 분리 표시 구현": all(
    hasText("src/features/table-management/table-management-panel.tsx", "PRIMARY_KEY"),
    hasText("src/features/table-management/table-management-panel.tsx", "UNIQUE"),
    hasText("src/features/table-management/table-management-panel.tsx", 'constraint.type === "INDEX"'),
  ),
  "제약조건 탭의 항목별 삭제 버튼과 PK 삭제 불가 안내 구현": all(
    hasText("src/features/table-management/table-management-panel.tsx", "onDeleteConstraint={deleteConstraint}"),
    hasText("src/features/table-management/table-management-panel.tsx", 'constraint.type === "PRIMARY_KEY"'),
  ),
  "제약조건 포함 컬럼 순서 드래그 변경 구현": all(
    hasText("src/features/table-management/table-management-panel.tsx", "handleConstraintColumnDragOver"),
    hasText("src/features/table-management/table-management-panel.tsx", "nextColumnIds.splice(insertionIndex"),
  ),
  "제약조건 포함 컬럼 드래그 시 삽입 위치 표시 구현": all(
    hasText("src/features/table-management/table-management-panel.tsx", 'dropSide === "after"'),
    hasText("src/features/table-management/table-management-panel.tsx", "handleConstraintColumnDragOver"),
  ),
  "프로젝트 네이밍 규칙 기반 제약조건 이름 자동 생성 구현": hasText("src/server/actions/platform.ts", "buildConstraintName"),
  "제약조건 이름 수동 수정 시 `MANUAL` 상태 저장 구현": hasText("src/server/actions/platform.ts", "ConstraintNameSource.MANUAL"),
  "제약조건 생성, 이름 수정, 타입 변경, 삭제 구현": all(
    hasText("src/server/actions/platform.ts", "saveConstraintAction"),
    hasText("src/server/actions/platform.ts", "deleteConstraintAction"),
  ),
  "제약조건 포함 컬럼 선택과 포함 컬럼 순서 저장 구현": hasText("src/server/actions/platform.ts", "tableConstraintColumn.createMany"),
  "테이블당 PK 1개 제한 검증 구현": hasText("src/server/actions/platform.ts", "테이블에는 PK 제약조건을 하나만 만들 수 있습니다."),
  "PK, UK, INDEX별 필수 컬럼과 중복 컬럼 검증 구현": all(
    hasText("src/server/actions/platform.ts", "columnIds.length === 0"),
    hasText("src/server/actions/platform.ts", "new Set(columnIds).size"),
  ),
  "같은 테이블 안의 제약조건 이름 대소문자 무시 중복 검증 구현": hasText("src/server/actions/platform.ts", "이미 사용 중인 제약조건 이름"),
  "제약조건 변경 저장 시 프로젝트 편집 권한 검사 구현": all(
    hasText("src/server/actions/platform.ts", "saveConstraintAction"),
    hasText("src/server/actions/platform.ts", "requireProjectEditor"),
  ),
  "컬럼 삭제 확인 시 해당 컬럼을 포함한 제약조건 함께 삭제 트랜잭션 구현": all(
    hasText("prisma/schema.prisma", "constraintColumns"),
    hasText("prisma/schema.prisma", "onDelete: Cascade"),
  ),
  "컬럼 삭제 취소 시 컬럼과 제약조건 모두 유지 처리 구현": hasText("src/features/table-management/table-management-panel.tsx", "deletedColumnId"),
  "관계 생성 구현": hasText("src/server/actions/platform.ts", "createRelationshipAction"),
  "관계 조회 구현": hasText("src/server/projects/queries.ts", "relationships"),
  "관계 삭제 구현": hasText("src/server/actions/platform.ts", "deleteRelationshipAction"),
  "관계 유형 `1:1`, `1:N`, `N:M` 저장 구현": all(
    hasText("prisma/schema.prisma", "enum RelationshipType"),
    hasText("src/server/actions/platform/schemas.ts", "relationshipType: z.nativeEnum(RelationshipType)"),
    hasText("src/server/actions/platform.ts", "relationshipType: parsed.data.relationshipType"),
  ),
  "`foreignKeyTable`, `foreignKeyColumn`, `referencedTable`, `referencedColumn` 기준 저장 구현": all(
    hasText("prisma/schema.prisma", "foreignKeyTable"),
    hasText("prisma/schema.prisma", "foreignKeyColumn"),
    hasText("prisma/schema.prisma", "referencedTable"),
    hasText("prisma/schema.prisma", "referencedColumn"),
  ),
  "관계선 직각 꺾은선 렌더링 구현": all(
    hasText("src/features/projects/diagram-canvas-view.test.mjs", "builds relationship routes as orthogonal segments"),
    hasText("src/features/projects/diagram-canvas.tsx", "getOrthogonalRelationshipRoute"),
    hasText("src/features/projects/diagram-canvas.tsx", "routeSegments"),
  ),
  "관계선 세그먼트 드래그 기반 꺾임 오프셋 저장과 새로고침 복원 구현": all(
    hasText("prisma/schema.prisma", "routeBendOffsetX"),
    hasText("src/server/actions/platform.ts", "updateRelationshipRouteAction"),
    hasText("src/server/projects/queries.ts", "routeBendOffsetX"),
    hasText("src/features/projects/diagram-canvas.tsx", "data-canvas-relationship-route-segment-id"),
  ),
  "관계선 꺾임 위치 오프셋 저장과 새로고침 복원 구현": all(
    hasText("prisma/schema.prisma", "routeBendOffsetX"),
    hasText("src/server/actions/platform.ts", "updateRelationshipRouteAction"),
    hasText("src/server/projects/queries.ts", "routeBendOffsetX"),
    hasText("src/features/projects/diagram-canvas.tsx", "getRelationshipBendOffset"),
  ),
  "`1:N` 관계 생성 시 부모 테이블, 자식 테이블, 부모 PK, 자식 FK 컬럼 선택/제안 검증 구현": all(
    hasText("src/features/projects/relationship-cardinality.test.mjs", "builds a 1:N draft from parent and child table selections"),
    hasText("src/features/projects/diagram-canvas.tsx", "RelationshipConfirmDialog"),
    hasText("src/features/projects/diagram-canvas.tsx", "suggestedForeignKeyName"),
  ),
  "자식 FK 컬럼이 없을 때 FK 컬럼 자동 생성 구현": all(
    hasText("src/features/projects/relationship-cardinality.test.mjs", "suggests a child FK column when no matching 1:N FK exists"),
    hasText("src/server/actions/platform.ts", "shouldCreateForeignKey"),
    hasText("src/server/actions/platform.ts", "newForeignKeyColumnName"),
  ),
  "`N:M` 조인 테이블 자동 생성 트랜잭션 구현": all(
    hasText("src/server/actions/platform.ts", "RelationshipType.MANY_TO_MANY"),
    hasText("src/server/actions/platform.ts", "tx.tableNode.create"),
    hasText("src/features/projects/diagram-canvas.tsx", "createManyToManyRelationship"),
  ),
  "`N:M` 조인 테이블의 FK 컬럼 2개와 복합 PK 제약조건 자동 생성 구현": all(
    hasText("src/server/actions/platform.ts", "sourceJoinColumn"),
    hasText("src/server/actions/platform.ts", "targetJoinColumn"),
    hasText("src/server/actions/platform.ts", "TableConstraintType.PRIMARY_KEY"),
  ),
  "`N:M` 원본 의도와 자동 생성된 조인 테이블/관계 묶음 추적 구현": all(
    hasText("prisma/schema.prisma", "manyToManyGroupId"),
    hasText("src/server/actions/platform.ts", "const manyToManyGroupId = randomUUID()"),
    hasText("src/server/projects/detail-page-data.ts", "manyToManyGroupId"),
  ),
  "같은 컬럼 조합의 중복 관계 검증 구현": hasText("src/server/actions/platform.ts", "이미 같은 컬럼 조합의 관계가 있습니다."),
  "`N:M` 조인 테이블명과 FK 컬럼명 중복 검증 구현": all(
    hasText("src/server/actions/platform.ts", "existingTableNameKeys"),
    hasText("src/server/actions/platform.ts", "while (existingTableNameKeys.has"),
    hasText("src/server/actions/platform.ts", "joinTableName"),
  ),
  "다른 ERD의 컬럼과 관계 생성 차단": hasText("src/server/actions/platform.ts", "같은 ERD의 컬럼끼리만 관계를 만들 수 있습니다."),
  "관계 삭제 후 ERD 편집기 선택 해제 구현": hasText("src/server/actions/platform.ts", "deleteRelationshipAction"),
  "전역 프로젝트 헤더 연동 및 중앙 캔버스 상단 중복 바 제거": all(
    hasText("src/features/projects/project-header.tsx", "ProjectHeader"),
    hasText("src/features/projects/canvas-toolbar-consolidation.test.mjs", "ProjectSaveStatusIndicator"),
  ),
  "좌측 테이블 탐색 패널 구현": hasText("src/features/projects/project-workspace-client.tsx", "테이블 검색"),
  "좌측 업무 폴더 패널 접기/펼치기 구현": all(
    hasText("src/features/projects/project-sidebar-collapse.mjs", "projectSidebarCollapsedStorageKey"),
    hasText("src/features/projects/project-editor-workspace.tsx", "getProjectWorkspaceGridColumns"),
    hasText("src/features/projects/project-sidebar-toggle-button.tsx", "writeProjectSidebarCollapsed"),
  ),
  "좌측 탐색 패널과 중앙 캔버스 사이의 고정 도구 모드 툴킷 영역 제거": hasText(
    "src/features/projects/canvas-toolbar-consolidation.test.mjs",
    "duplicate floating or zoom toolbars",
  ),
  "좌측 캔버스 조작 툴바 구현": hasText("src/features/projects/canvas-zoom-controller.tsx", "ToolButton"),
  "좌측 툴바에 선택, 이동, 관계 도구 메뉴, 확대, 축소, 전체 화면, 자동 정렬 통합": all(
    hasText("src/features/projects/canvas-zoom-controller.tsx", "MousePointer2"),
    hasText("src/features/projects/canvas-zoom-controller.tsx", "Move"),
    hasText("src/features/projects/canvas-zoom-controller.tsx", "arrangeDiagramAction"),
  ),
  "테이블 노드 렌더링 구현": hasText("src/features/projects/diagram-canvas.tsx", "data-canvas-table-node"),
  "테이블 노드 드래그 이동 구현": hasText("src/features/projects/diagram-canvas.tsx", "onPointerMove"),
  "캔버스 확대, 축소, 이동 구현": all(
    hasText("src/features/projects/canvas-zoom-controller.tsx", "setScale"),
    hasText("src/features/projects/canvas-zoom-controller.tsx", "canvasPanActive"),
    hasText("src/features/projects/canvas-zoom-controller.tsx", "syncScrollMetrics"),
  ),
  "캔버스 스크롤과 확대/축소에 영향받지 않고 접기 가능한 오른쪽 하단 미니맵 구현": all(
    hasText("src/features/projects/canvas-zoom-controller.tsx", "<DiagramMiniMap"),
    hasText("src/features/projects/diagram-canvas.tsx", "export function DiagramMiniMap"),
    hasText("src/features/projects/canvas-zoom-controller.tsx", "isMiniMapCollapsed"),
  ),
  "미니맵 헤더의 현재 확대 배율 표시와 고정 배율 선택 메뉴 구현": all(
    hasText("src/features/projects/canvas-zoom-controller.tsx", "miniMapSize"),
    hasText("src/features/projects/diagram-canvas.tsx", "handleResizePointerDown"),
  ),
  "좌측 툴바 단일 관계 도구 버튼과 `1:1`, `1:N`, `N:M` 관계 유형 메뉴 구현": all(
    hasText("src/features/projects/canvas-zoom-controller.tsx", "relationshipOptions"),
    hasText("src/features/projects/canvas-zoom-controller.tsx", "RelationshipCardinalityIcon"),
  ),
  "관계 유형 버튼 선택 후 테이블 2개 순차 선택 상태 구현": all(
    hasText("src/features/projects/canvas-zoom-controller.tsx", "activeRelationshipType"),
    hasText("src/features/projects/canvas-zoom-controller.tsx", "pendingRelationshipStart"),
  ),
  "좌측 툴바 하단에 물리/논리 표시 전환 단일 아이콘 버튼, 펼침 메뉴, 툴팁 추가": all(
    hasText("src/features/projects/canvas-zoom-controller.tsx", 'type CanvasDisplayMode = "logical" | "physical" | "both"'),
    hasText("src/features/projects/canvas-zoom-controller.tsx", 'aria-label="테이블 표시 방식"'),
    hasText("src/features/projects/canvas-zoom-controller.tsx", "description={option.description}"),
  ),
  "캔버스 내부 플로팅 툴바와 별도 zoom controls 제거": hasText(
    "src/features/projects/canvas-toolbar-consolidation.test.mjs",
    "duplicate floating or zoom toolbars",
  ),
  "중앙 ERD 캔버스 구현": hasText("src/features/projects/canvas-zoom-controller.tsx", "DiagramCanvas"),
  "프로젝트 상세 첫 진입 스켈레톤 UI 구현": all(
    exists("src/app/projects/[projectId]/loading.tsx"),
    hasText("src/app/projects/[projectId]/loading.tsx", "lg:grid"),
    hasText("src/features/projects/project-detail-layout.test.mjs", "projectDetailLoadingSource"),
  ),
  "테이블 노드 물리/논리/물리+논리 표시 모드 렌더링 구현": all(
    hasText("src/features/projects/canvas/diagram-canvas-format.ts", "getDiagramTableNameParts"),
    hasText("src/features/projects/canvas/diagram-canvas-format.ts", "getDiagramColumnNameParts"),
    hasText("src/features/projects/diagram-canvas.tsx", "displayMode"),
  ),
  "업무 폴더 선택 시 ERD 캔버스 데이터 지연 조회 구현": all(
    hasText("src/features/projects/project-workspace-client.tsx", "fetchFolderErd"),
    hasText("src/features/projects/project-workspace-client.tsx", "folderErdApiPath"),
    hasText("src/app/api/projects/[projectId]/folders/[folderId]/erd/route.ts", "getFolderErdForUser"),
  ),
  "이미 로드한 업무 폴더 재선택 시 ERD 버전 조건부 재조회 구현": all(
    hasText("src/features/projects/project-workspace-client.tsx", "If-None-Match"),
    hasText("src/app/api/projects/[projectId]/folders/[folderId]/erd/route.ts", "ETag"),
    hasText("src/server/projects/queries.ts", "getFolderErdVersionForUser"),
  ),
  "업무 ERD 지연 조회 실패와 재시도 액션 구현": all(
    hasText("src/features/projects/project-workspace-client.tsx", "folderLoadError"),
    hasText("src/features/projects/project-workspace-client.tsx", "retrySelectedFolderLoad"),
    hasText("src/features/projects/canvas-zoom-controller.tsx", "onRetryCanvasLoad"),
  ),
  "업무 ERD 미로드 상태의 304 응답과 빈 응답 로딩 종료 처리 구현": all(
    hasText("src/features/projects/project-workspace-client.tsx", "selectedFolder.isErdLoaded !== false"),
    hasText("src/features/projects/project-workspace-client.tsx", "finishCanvasLoading();\n          return;"),
    hasText("src/features/projects/project-workspace-client.tsx", "        );\n        finishCanvasLoading();"),
  ),
  "작은 선택 업무 ERD는 프로젝트 상세 첫 응답에 포함하는 하이브리드 로딩 구현": all(
    hasText("src/server/projects/detail-page-data.ts", "SMALL_FOLDER_EAGER_TABLE_LIMIT"),
    hasText("src/server/projects/detail-page-data.ts", "preloadSmallSelectedFolderErd"),
  ),
  "프로젝트 상세 초기 진입 시 전체 컬럼 행을 제외한 업무/테이블 셸 조회 최적화 구현": all(
    hasText("src/server/projects/queries.ts", "getProjectOverviewForUser"),
    hasText("src/features/projects/project-detail-performance.test.mjs", "project overview shell does not preload column rows"),
  ),
  "테이블/컬럼 검색 전용 API 구현": all(
    exists("src/app/api/projects/[projectId]/search/route.ts"),
    exists("src/app/api/share/[shareToken]/search/route.ts"),
  ),
  "업무 ERD 응답에서 관계 라벨 중복 제거와 클라이언트 보강 구현": all(
    hasText("src/features/projects/project-workspace-client.tsx", "function normalizeLoadedDiagram"),
    hasText("src/features/projects/project-workspace-client.tsx", "const tablesById = new Map"),
  ),
  "업무 ERD 응답에서 테이블별 관계 수 파생, 비ClickHouse 정렬키 제외, 기본 관계선 경로 오프셋 생략으로 서버 조회 범위 축소 구현": all(
    hasText("src/server/projects/queries.ts", "withDerivedTableRelationshipCounts"),
    hasText("src/server/projects/queries.ts", "withCustomizedRelationshipRouteOffsets"),
  ),
  "업무 ERD 초기 응답에서 컬럼 설명, 기본값, 테이블 설명, 제약조건 상세, ClickHouse 정렬키 제외 구현": all(
    hasText("src/features/projects/project-workspace-client.tsx", "fetchTableDetail("),
    hasText("src/server/projects/queries.ts", "getProjectTableDetailForUser"),
  ),
  "업무 ERD 로딩 직후 테이블 우선 표시와 관계선 렌더링/경로 범위 계산 다음 프레임 지연 구현": all(
    hasText("src/features/projects/diagram-canvas.tsx", "relationshipRenderDiagramId"),
    hasText("src/features/projects/diagram-canvas.tsx", "window.requestAnimationFrame(() => {"),
  ),
  "테이블 상세 관계 탭에 선택 테이블과 연결된 관계만 전달하도록 매핑 범위 축소 구현": all(
    hasText("src/features/projects/project-workspace-client.tsx", "const connectedRelationships = diagram.relationships.filter"),
    hasText("src/features/projects/project-workspace-client.tsx", "relationships: connectedRelationships.map"),
  ),
  "테이블 편집 레이어 구현": hasText("src/features/projects/table-management-layer.tsx", "TableManagementLayer"),
  "테이블 편집 레이어 준비 중 스켈레톤 UI 구현": hasText("src/features/projects/project-loading-states.tsx", "TableManagementLayerSkeleton"),
  "읽기 전용 배지와 편집 비활성화 상태 구현": all(
    hasText("src/app/share/[shareToken]/page.tsx", "roleLabel=\"읽기 전용\""),
    hasText("src/features/projects/project-workspace-client.tsx", "effectiveCanEdit"),
  ),
  "헤더 우측 프로젝트 접속자 프로필 아이콘 그룹 구현": all(
    hasText("src/components/layout/app-shell.tsx", "ProjectPresenceSummary"),
    hasText("src/features/projects/project-presence.tsx", "현재 프로젝트 접속자"),
    hasText("src/features/projects/project-presence.tsx", "visibleParticipants = participants.slice(0, 3)"),
  ),
  "캔버스 우측 상단 현재 업무 접속자와 편집 중 상태 플로팅 패널 구현": all(
    hasText("src/features/projects/canvas-zoom-controller.tsx", "CurrentFolderPresencePanel"),
    hasText("src/features/projects/project-presence.tsx", "현재 업무"),
    hasText("src/features/projects/project-presence.tsx", "visibleEditing"),
  ),
  "테이블 검색 후 포커스 이동 구현": all(
    hasText("src/features/projects/project-workspace-client.tsx", "searchResultGroups"),
    hasText("src/features/projects/project-workspace-client.tsx", "onSelectTable"),
  ),
  "좌측 툴바에 텍스트 오브젝트 생성 도구 추가": all(
    hasText("src/features/projects/canvas-zoom-controller.tsx", "\"text\""),
    hasText("src/features/projects/canvas-zoom-controller.tsx", "TypeIcon"),
    hasText("src/features/projects/canvas-zoom-controller.tsx", "textToolActive"),
  ),
  "텍스트 오브젝트 렌더링, 생성, 드래그 이동 구현": all(
    hasText("prisma/schema.prisma", "model DiagramTextNote"),
    hasText("src/features/projects/diagram-canvas.tsx", "data-canvas-text-note"),
    hasText("src/features/projects/diagram-canvas.tsx", "createTextNoteAction"),
    hasText("src/features/projects/diagram-canvas.tsx", "saveTextNotePosition"),
  ),
  "텍스트 오브젝트 우측 하단 크기 조절 구현": all(
    hasText("src/features/projects/diagram-canvas.tsx", "TextNoteResizeState"),
    hasText("src/features/projects/diagram-canvas.tsx", "data-canvas-text-note-resize-handle"),
    hasText("src/features/projects/diagram-canvas.tsx", "saveTextNoteSize"),
  ),
  "텍스트 오브젝트 내용 수정과 폰트 크기 변경 구현": all(
    hasText("src/features/projects/diagram-canvas.tsx", "TextNoteEditor"),
    hasText("src/features/projects/diagram-canvas.tsx", "fontSize"),
    hasText("src/features/projects/diagram-canvas.tsx", "saveTextNoteContent"),
  ),
  "텍스트 오브젝트 삭제와 저장 후 재진입 유지 구현": all(
    hasText("src/server/actions/platform.ts", "deleteTextNoteAction"),
    hasText("src/server/projects/queries.ts", "textNotes"),
    hasText("src/features/projects/diagram-canvas.tsx", "deleteTextNote"),
  ),
  "텍스트 오브젝트를 관계 생성 대상에서 제외": all(
    hasText("src/features/projects/diagram-canvas.tsx", "[data-canvas-table-node], [data-canvas-text-note]"),
    hasText("src/features/projects/diagram-canvas.tsx", "textToolActive"),
  ),
  "관계선 세그먼트 드래그 우회 의도 저장과 자동 보정 경로 복원 구현": all(
    hasText("src/features/projects/diagram-canvas.tsx", "data-canvas-relationship-route-segment-id"),
    hasText("src/features/projects/diagram-canvas.tsx", "onStageRelationshipRouteChange"),
    hasText("src/features/projects/project-workspace-client.tsx", "formData.set(\"bendOffsetX\""),
    hasText("src/features/projects/project-workspace-client.tsx", "updateRelationshipRouteAction(formData)"),
  ),
  "자동 정렬 구현": hasText("src/server/actions/platform.ts", "arrangeDiagramAction"),
  "테이블 선택과 편집 레이어 연동 구현": all(
    hasText("src/features/projects/project-workspace-client.tsx", "selectedTableManagementData"),
    hasText("src/features/projects/canvas-zoom-controller.tsx", "TableManagementLayer"),
  ),
  "컬럼 선택과 편집 레이어 연동 구현": all(
    hasText("src/features/projects/project-workspace-client.tsx", "selectedColumnId"),
    hasText("src/features/projects/project-workspace-client.tsx", "tableManagementInitialColumnId"),
  ),
  "관계선 선택과 캔버스 강조 연동 구현": all(
    hasText("src/features/projects/project-workspace-client.tsx", "selectedRelationship"),
    hasText("src/features/projects/diagram-canvas.tsx", "selectedRelationshipId"),
  ),
  "관계선 양끝 카디널리티 표기로 `1:1`, `1:N`, `N:M` 구분 표시 구현": all(
    hasText("src/features/projects/relationship-cardinality.test.mjs", 'getRelationshipCardinalityLabel("MANY_TO_ONE"), "1:N"'),
    hasText("src/features/projects/diagram-canvas.tsx", "getRelationshipLineMarkers"),
  ),
  "`1:N` 관계 생성 확인 다이얼로그 구현": hasText("src/features/projects/diagram-canvas.tsx", "RelationshipConfirmDialog"),
  "`N:M` 조인 테이블 생성 확인 다이얼로그 구현": hasText("src/features/projects/diagram-canvas.tsx", "onCreateManyToMany"),
  "`N:M` 조인 테이블 생성 후 두 원본 테이블 사이 하단 자동 배치 구현": all(
    hasText("src/server/actions/platform.ts", "buildJoinTablePlan"),
    hasText("src/server/actions/platform.ts", "sourceTablePosition"),
    hasText("src/server/actions/platform.ts", "targetTablePosition"),
  ),
  "캔버스 빈 공간 클릭 시 선택 해제 구현": hasText("src/features/projects/diagram-canvas.tsx", "event.target === event.currentTarget"),
  "캔버스 다중 선택 테이블 삭제 구현": all(
    hasText("src/features/projects/diagram-canvas.tsx", "focusedTableIds"),
    hasText("src/features/projects/table-delete-shortcut.mjs", "getSelectedTableIdsForKeyboardDelete"),
  ),
  "텍스트 오브젝트 선택 표시와 영역 선택 포함 처리": all(
    hasText("src/features/projects/diagram-canvas.tsx", "selectedTextNoteId"),
    hasText("src/features/projects/diagram-canvas.tsx", "data-canvas-text-note"),
  ),
  "링크로 접근한 외부 조회 사용자의 입력 필드 읽기 전용 처리": all(
    hasText("src/app/share/[shareToken]/page.tsx", "canEdit={false}"),
    hasText("src/app/share/[shareToken]/page.tsx", "unavailableSharedProjectMutationAction"),
    hasText("src/app/share/[shareToken]/page.tsx", "읽기 전용"),
  ),
  "사용자 액션 완료 시 자동 저장 구현": hasText("src/server/actions/platform.ts", "revalidatePath(`/projects/${parsed.data.projectId}`)"),
  "입력 완료 시 필드 저장 구현": all(
    hasText("src/features/table-management/table-management-panel.tsx", "onBlur"),
    hasText("src/features/projects/project-save-status.tsx", "runProjectSave"),
  ),
  "텍스트 오브젝트 변경 자동 저장 구현": all(
    hasText("src/features/projects/diagram-canvas.tsx", "saveTextNoteContent"),
    hasText("src/features/projects/diagram-canvas.tsx", "onStageTextNoteContentChange"),
    hasText("src/features/projects/project-workspace-client.tsx", "await updateTextNoteAction(formData)"),
  ),
  "저장 중, 저장됨, 저장 실패, 오프라인 상태 표시 구현": all(
    hasText("src/features/projects/project-save-status.tsx", "저장됨 · 방금"),
    hasText("src/features/projects/project-save-status.tsx", "저장 실패"),
    hasText("src/features/projects/project-save-status.tsx", "offline"),
  ),
  "저장 성공 후 `저장됨 · 방금` 단기 표시와 클라이언트 마지막 저장 시각 갱신 구현": all(
    hasText("src/features/projects/project-save-status.tsx", "저장됨 · 방금"),
    hasText("src/features/projects/project-save-status.tsx", "lastSavedAt"),
  ),
  "마지막 저장 시간 표시 구현": hasText("src/features/projects/project-save-status.tsx", "마지막 수정"),
  "저장 실패 시 3초, 5초, 10초 자동 재시도와 최종 실패 후 수동 재시도 버튼 구현": all(
    hasText("src/features/projects/project-save-status.tsx", "retryDelayMsList = [3000, 5000, 10000]"),
    hasText("src/features/projects/project-save-status.tsx", "저장 실패 · 다시 시도 필요"),
    hasText("src/features/projects/project-save-status.tsx", "재시도"),
  ),
  "드래그 종료 시 최종 좌표 저장 구현": hasText("src/features/projects/diagram-canvas.tsx", "updateTablePositionAction"),
  "ERD 내부 변경 시 `Diagram.updatedAt` 갱신 구현": hasText("src/server/actions/platform.ts", "updatedById: user.id"),
  "자동 저장 시 `Project.updatedAt`, `ErdFolder.updatedAt` 직접 갱신 방지": all(
    hasText("src/server/actions/platform.ts", "tx.diagram.update"),
    hasText("src/server/actions/platform.ts", "updateTablePositionAction"),
  ),
  "`ProjectPresence` Prisma 모델과 마이그레이션 구현": all(
    hasText("prisma/schema.prisma", "model ProjectPresence"),
    exists("prisma/migrations/20260524010000_project_presence/migration.sql"),
  ),
  "프로젝트 접속 상태 heartbeat 갱신 API 구현": all(
    hasText("src/app/api/projects/[projectId]/presence/route.ts", "updateMemberProjectPresence"),
    hasText("src/app/api/share/[shareToken]/presence/route.ts", "updateSharedProjectPresence"),
  ),
  "프로젝트 접속자 조회 API 구현": all(
    hasText("src/app/api/projects/[projectId]/presence/route.ts", "getMemberProjectPresence"),
    hasText("src/server/projects/presence.ts", "participants"),
  ),
  "현재 업무 접속자와 편집 중 상태 조회 API 구현": all(
    hasText("src/app/api/projects/[projectId]/presence/route.ts", "folderId"),
    hasText("src/server/projects/presence.ts", "currentFolder"),
  ),
  "프로젝트 화면과 ERD 편집기에서 1분 간격 heartbeat 전송 구현": all(
    hasText("src/features/projects/project-presence.tsx", "heartbeatIntervalMs = 60_000"),
    hasText("src/features/projects/project-workspace-client.tsx", "useProjectPresenceHeartbeat"),
  ),
  "화면 이동, 업무 폴더 변경, 편집 레이어 열림/닫힘 시 즉시 heartbeat 갱신 구현": all(
    hasText("src/features/projects/project-workspace-client.tsx", "presenceHeartbeat"),
    hasText("src/features/projects/project-workspace-client.tsx", "useProjectPresenceHeartbeat"),
  ),
  "페이지 종료 시 현재 사용자 접속 상태 즉시 정리 요청 구현": all(
    hasText("src/features/projects/project-presence.tsx", "sendPresenceLeave"),
    hasText("src/features/projects/project-presence.tsx", "navigator.sendBeacon"),
    hasText("src/features/projects/project-presence.tsx", "\"pagehide\""),
    hasText("src/app/api/projects/[projectId]/presence/route.ts", "deleteMemberProjectPresence"),
    hasText("src/app/api/share/[shareToken]/presence/route.ts", "deleteSharedProjectPresence"),
  ),
  "마지막 heartbeat가 10분을 초과한 접속 상태 제외 구현": all(
    hasText("src/server/projects/presence.ts", "presenceTtlMs = 10 * 60_000"),
    hasText("src/server/projects/presence.ts", "lastSeenAt: { gte: cutoff }"),
  ),
  "로그인 사용자의 이름과 프로필 아이콘 표시 구현": all(
    hasText("src/server/projects/presence.ts", "displayName"),
    hasText("src/features/projects/project-presence.tsx", "<UserAvatar"),
  ),
  "공유 링크 비로그인 사용자의 익명 뷰어 라벨 표시 구현": all(
    hasText("src/server/projects/presence.ts", "게스트"),
    hasText("src/app/api/share/[shareToken]/presence/route.ts", "updateSharedProjectPresence"),
  ),
  "헤더 우측 프로젝트 접속자 최대 3명과 `+N` 배지 표시 구현": all(
    hasText("src/features/projects/project-presence.tsx", "visibleParticipants = participants.slice(0, 3)"),
    hasText("src/features/projects/project-presence.tsx", "+{remainingCount}"),
  ),
  "프로젝트 접속자 전체 목록 팝오버 구현": all(
    hasText("src/features/projects/project-presence.tsx", "PresencePopover"),
    hasText("src/features/projects/project-presence.tsx", "현재 프로젝트 접속자"),
  ),
  "캔버스 우측 상단 현재 업무 접속자 최대 3명과 `+N` 배지 표시 구현": all(
    hasText("src/features/projects/project-presence.tsx", "CurrentFolderPresencePanel"),
    hasText("src/features/projects/project-presence.tsx", "visibleParticipants = participants.slice(0, 3)"),
  ),
  "현재 업무 편집 중 상태 최대 2줄과 `외 N건` 요약 표시 구현": all(
    hasText("src/features/projects/project-presence.tsx", "visibleEditing = editingParticipants.slice(0, 2)"),
    hasText("src/features/projects/project-presence.tsx", "remainingEditingCount"),
  ),
  "현재 업무 접속자와 편집 중 상태 전체 목록 팝오버 구현": all(
    hasText("src/features/projects/project-presence.tsx", "현재 업무 접속자"),
    hasText("src/features/projects/project-presence.tsx", "PresencePopover"),
  ),
  "테이블 편집 레이어, 컬럼 상세 수정, 관계 생성/수정 흐름의 편집 중 상태 갱신 구현": all(
    hasText("src/features/projects/project-workspace-client.tsx", "getEditingPresence"),
    hasText("src/features/projects/project-workspace-client.tsx", "editingTargetType"),
  ),
  "같은 테이블 또는 컬럼을 다른 사용자가 편집 중일 때 편집 레이어 상단 보조 안내 표시 구현": hasText(
    "src/features/projects/canvas-zoom-controller.tsx",
    "님도 이 대상을 편집 중입니다.",
  ),
  "현재 업무 편집 잠금 상태 조회와 편집 비활성화 구현": all(
    hasText("src/server/projects/presence.ts", "folderEditLock"),
    hasText("src/features/projects/project-workspace-client.tsx", "isCurrentFolderLockedByOther"),
    hasText("src/features/projects/project-workspace-client.tsx", "effectiveCanEdit"),
  ),
  "현재 업무 접속자 표시 옆 잠금 해제 액션 구현": hasText(
    "src/features/projects/project-presence.test.mjs",
    "self release action only",
  ),
  "현재 사용자 업무 편집 잠금 표시와 본인 잠금 해제 액션 구현": all(
    hasText("src/server/projects/presence.ts", "isCurrentViewer"),
    hasText("src/features/projects/project-presence.tsx", "LockKeyhole"),
    hasText("src/features/projects/project-presence.tsx", "내 업무 편집 모드를 종료합니다."),
    hasText("src/features/projects/project-workspace-client.tsx", "!presenceSnapshot.folderEditLock.isCurrentViewer"),
  ),
  "접속 상태 응답에서 이메일, 휴대폰번호, 세션 토큰 제외 검증 구현": all(
    hasText("src/features/projects/project-presence.test.mjs", "email"),
    hasText("src/features/projects/project-presence.test.mjs", "phone"),
    hasText("src/features/projects/project-presence.test.mjs", "sessionToken"),
  ),
  "업무 폴더 전환 시 현재 업무 접속자 heartbeat와 snapshot 중복 호출 제거 구현": all(
    hasText("src/features/projects/project-presence.tsx", "latestHeartbeatRef"),
    hasText("src/features/projects/project-presence.tsx", "useProjectPresenceSnapshot"),
  ),
  "편집권 토큰 발급과 저장 시점 유효성 검증 구현": all(
    hasText("src/server/projects/presence.ts", "editLockToken"),
    hasText("src/server/projects/presence.ts", "validateMemberFolderEditLockToken"),
    hasText("src/server/actions/platform.ts", "assertCurrentFolderEditLockToken"),
  ),
  "탭 종료와 편집 레이어 닫힘 시 10분 편집권 유지 구현": all(
    hasText("src/server/projects/presence.ts", "editLockExpiresAt"),
    hasText("src/server/projects/presence.ts", "isSameEditLockTarget"),
  ),
  "개인정보를 제외한 프로젝트 진단 로그 모델과 저장 실패 수집 API 구현": all(
    hasText("prisma/schema.prisma", "model ProjectDiagnosticLog"),
    exists("src/app/api/projects/[projectId]/diagnostics/route.ts"),
    hasText("src/server/projects/diagnostics.ts", "recordProjectDiagnosticLog"),
  ),
  "저장 서버 액션에서 Next.js가 클라이언트 오류 메시지를 가리기 전에 안전한 진단 실패 코드 기록 구현": all(
    hasText("src/server/actions/platform.ts", "recordProjectDiagnosticLog"),
    hasText("src/server/projects/diagnostics.ts", "errorCode"),
  ),

  "업무 폴더 안에서 테이블별 컬럼 리스트 조회 구현": hasText("src/features/table-management/table-management-panel.tsx", "visibleColumns"),
  "같은 테이블 안의 여러 컬럼 다중 선택 구현": hasText("src/features/table-management/table-management-panel.tsx", "name=\"columnIds\""),
  "`Not Null`, 기본값, 설명 일괄 변경 구현": all(
    hasText("src/server/actions/platform.ts", "bulkUpdateColumnsAction"),
    hasText("src/server/actions/platform.ts", "applyNotNull"),
    hasText("src/server/actions/platform.ts", "applyDefaultValue"),
    hasText("src/server/actions/platform.ts", "applyDescription"),
  ),
  "기본키와 외래키 상태 읽기 전용 표시 구현": all(
    hasText("src/server/actions/platform.ts", "기본키 컬럼은 일괄 변경 대상에 포함할 수 없습니다."),
    hasText("src/server/actions/platform.ts", "isPrimaryKey: false"),
  ),
  "기본키 컬럼 선택/변경 요청 차단 구현": all(
    hasText("src/server/actions/platform.ts", "columns.some((column) => column.isPrimaryKey)"),
    hasText("src/server/actions/platform.ts", "기본키 컬럼은 일괄 변경 대상에 포함할 수 없습니다."),
  ),
  "기본키가 아닌 외래키 컬럼의 `Not Null`, 기본값, 설명 변경 허용 구현": all(
    hasText("src/server/actions/platform.ts", "isPrimaryKey: false"),
    hasText("src/server/actions/platform.ts", "isPrimaryKey: false"),
  ),
  "일괄 변경 API 구현(`Not Null`, 기본값, 설명만 다중 업데이트)": hasText("src/server/actions/platform.ts", "bulkUpdateColumnsAction"),
  "일괄 변경 유효성 검사(권한, 테이블 소속, 수정 가능 속성, 기본키 대상 포함 여부)": all(
    hasText("src/server/actions/platform.ts", "requireProjectEditor"),
    hasText("src/server/actions/platform.ts", "같은 테이블의 컬럼만 일괄 변경할 수 있습니다."),
    hasText("src/server/actions/platform.ts", "일괄 변경할 속성을 선택하세요."),
  ),
  "일괄 변경 트랜잭션 처리(부분 실패 롤백)": all(
    hasText("src/server/actions/platform.ts", "bulkUpdateColumnsAction"),
    hasText("src/server/actions/platform.ts", "prisma.$transaction"),
  ),
  "일괄 변경 변경 전후 요약/적용 결과 피드백 구현": all(
    hasText("src/server/actions/platform.ts", "bulkUpdated"),
    hasText("src/server/actions/platform.ts", "columnIds.length"),
  ),

  "`ERwin XML`, `CWM XMI`, `JSON` 파일 업로드 구현": all(
    hasText("src/features/projects/project-edit-form.tsx", 'accept=".xmi,.xml,.json,.sql,.ddl,.txt"'),
    exists("src/app/api/projects/[projectId]/erd-import/route.ts"),
  ),
  "SQL DDL 파일 업로드와 `.txt` DDL 자동 판별 구현": all(
    hasText("src/features/projects/project-edit-form.tsx", 'accept=".xmi,.xml,.json,.sql,.ddl,.txt"'),
    hasText("src/lib/erd-exchange/ddl.ts", "parseDdlExchangeDocuments"),
  ),
  "DDL 직접 입력 기반 가져오기 구현": all(
    hasText("src/features/projects/project-edit-form.tsx", 'name="ddlText"'),
    hasText("src/app/api/projects/[projectId]/erd-import-preview/route.ts", 'formData.get("ddlText")'),
  ),
  "관계 수가 많은 가져오기 파일을 대량 가져오기로 판정하는 기준 구현": all(
    hasText("src/features/projects/erd-import-progress.ts", "isLargeImportPreview"),
    hasText("src/features/projects/project-edit-form.tsx", "isLargeImportPreview(preview)"),
  ),
  "파일 형식 자동 판별과 수동 선택 구현": all(
    hasText("src/lib/erd-exchange/detect.ts", "normalizeExchangeFormat"),
    hasText("src/features/projects/project-edit-form.tsx", "자동 판별 실패"),
  ),
  "ERwin XML 파서와 내부 임시 모델 변환 구현": all(
    hasText("src/lib/erd-exchange/erwin-xml.ts", "parseErwinXmlDocuments"),
    hasText("src/lib/erd-exchange/index.ts", "parseErdExchangeDocument"),
  ),
  "Dataware Modeler 5 / CWMRDB 기준 CWM XMI 파서와 내부 임시 모델 변환 구현": all(
    hasText("src/lib/erd-exchange/cwm-xmi.ts", "CWMRDB:Table"),
    hasText("src/lib/erd-exchange/cwm-xmi.test.mjs", "maps known CWM XMI business abbreviations"),
  ),
  "DA# 기준 CWM XMI 확장 태그 매핑 검토": hasText(
    "../docs/planning/features/erd-file-exchange.md",
    "DA# 확장 태그",
  ),
  "가져오기 JSON 스키마 검증 구현": hasText("src/lib/erd-exchange/schema.ts", "erdExchangeSchema"),
  "가져오기 미리보기 구현(테이블 수, 컬럼 수, 제약조건 수, 관계 수, 경고 목록)": all(
    hasText("src/app/api/projects/[projectId]/erd-import-preview/route.ts", "buildErdImportPreview"),
    hasText("src/features/projects/project-edit-form.tsx", "ImportPreviewPanel"),
  ),
  "가져오기 실행 중 단계별 진행 상태 표시와 중복 제출 차단 구현": all(
    hasText("src/features/projects/project-edit-form.tsx", "ImportProgressPanel"),
    hasText("src/features/projects/project-edit-form.tsx", "isImportSubmitting"),
  ),
  "새 업무 폴더와 ERD 작업 공간 생성 기반 가져오기 구현": all(
    hasText("src/server/actions/platform.ts", "tx.erdFolder.create"),
    hasText("src/server/actions/platform.ts", "tx.diagram.create"),
  ),
  "현재 프로젝트 DB에 업무, ERD 작업 공간, 테이블, 컬럼, 제약조건, 관계 insert 구현": all(
    hasText("src/server/actions/platform.ts", "tx.tableNode.create"),
    hasText("src/server/actions/platform.ts", "tx.columnDefinition.create"),
    hasText("src/server/actions/platform.ts", "tx.relationship.create"),
  ),
  "업무, ERD 작업 공간, 테이블, 컬럼, 제약조건, 제약조건 포함 컬럼, 관계 순서의 트랜잭션 저장 구현": all(
    hasText("src/server/actions/platform.ts", "tx.tableConstraint.create"),
    hasText("src/server/actions/platform.ts", "tx.tableConstraintColumn.createMany"),
    hasText("src/server/actions/platform.ts", "prisma.$transaction"),
  ),
  "가져오기 완료 후 생성된 업무 ERD 즉시 조회와 편집기 이동 구현": hasText("src/server/actions/platform.ts", "folderId=${imported.folderId}"),
  "원본 좌표가 없는 테이블 자동 배치 구현": hasText("src/server/actions/platform.ts", "72 + (tableIndex % 3) * 320"),
  "프로젝트 DBMS와 원본 DBMS 불일치 경고 구현": hasText("src/server/actions/platform.ts", "파일 DBMS"),
  "가져오기 실패 시 전체 롤백과 오류 표시 구현": all(
    hasText("src/server/actions/platform.ts", "fail(fallbackPath"),
    hasText("src/server/actions/platform.ts", "prisma.$transaction"),
  ),
  "가져오기와 내보내기가 공유하는 파일 교환 매핑 규칙 정리": hasText("src/lib/erd-exchange/schema.ts", "ErdExchangeDocument"),
  "Dataware Modeler 5 / CWMRDB 기준 CWM XMI 내보내기 구조 구현": hasText("src/lib/erd-exchange/cwm-xmi.ts", "serializeCwmXmi"),
  "프로젝트 전체 ERwin XML 내보내기 구현": hasText("src/app/api/projects/[projectId]/erd-export/route.ts", "serializeErdExchangeDocument"),
  "프로젝트 전체 CWM XMI 내보내기 구현": hasText("src/app/api/projects/[projectId]/erd-export/route.ts", "serializeErdExchangeDocument"),
  "프로젝트 전체 JSON 내보내기 구현": hasText("src/app/api/projects/[projectId]/erd-export/route.ts", "serializeErdExchangeDocument"),
  "내보내기 파일에 프로젝트의 업무, ERD 작업 공간, 테이블, 컬럼, 제약조건, 관계 포함 구현": all(
    hasText("src/server/projects/erd-export.ts", "buildProjectExchangeDocument"),
    hasText("src/server/projects/erd-export.ts", "relationships"),
  ),
  "내보낸 ERwin XML, CWM XMI, JSON 파일 재가져오기 round-trip 검증 구현": all(
    hasText("src/lib/erd-exchange/index.ts", "serializeErdExchangeDocument"),
    hasText("src/lib/erd-exchange/index.ts", "parseErdExchangeDocument"),
  ),

  "`QaRun`, `QaIssue`, `QaArtifact` Prisma 모델과 마이그레이션 구현": all(
    hasText("prisma/schema.prisma", "model QaRun"),
    hasText("prisma/schema.prisma", "model QaIssue"),
    hasText("prisma/schema.prisma", "model QaArtifact"),
    exists("prisma/migrations/20260608010000_qa_results/migration.sql"),
  ),
  "내부 전용 QA 결과 저장 API(`POST /api/internal/qa-runs`)와 토큰/채널 검증 구현": all(
    exists("src/app/api/internal/qa-runs/route.ts"),
    hasText("src/server/qa-results/auth.ts", "authenticateInternalQaIngestRequest"),
    hasText("src/server/qa-results/ingest.ts", "createQaRunFromInternalApi"),
  ),
  "QA 입력값 정합성, 기준 문서 부재 시 `NEEDS_SCOPE_DOCUMENT` 저장, 민감정보 마스킹 구현": all(
    hasText("src/features/qa-results/qa-results-policy.mjs", "validateQaRunPayload"),
    hasText("src/features/qa-results/qa-results-policy.mjs", "NEEDS_SCOPE_DOCUMENT"),
    hasText("src/features/qa-results/qa-results-policy.mjs", "maskQaSensitiveText"),
  ),
  "권한자(`FeedbackReviewerPermission.canViewReview`) 전용 `/qa-results` 목록과 `/qa-results/[qaRunId]` 상세 화면 구현": all(
    exists("src/app/qa-results/page.tsx"),
    exists("src/app/qa-results/[qaRunId]/page.tsx"),
    hasText("src/server/qa-results/auth.ts", "canUserViewQaResults"),
  ),
  "심각도순 오류 목록, 판단 근거 부족 안내, 콘솔/네트워크 로그 요약·펼쳐보기 구현": all(
    hasText("src/features/qa-results/qa-results-policy.mjs", "sortQaIssues"),
    hasText("src/features/qa-results/qa-run-detail.tsx", "최종 QA 판단 근거로 충분하지 않습니다"),
    hasText("src/features/qa-results/qa-run-detail.tsx", "로그 전문 펼쳐보기"),
  ),
  "비공개 증거 자료 권한 API와 만료(30일) 증거 자료 자동 정리 및 삭제 상태 표시 구현": all(
    exists("src/app/api/qa-results/[qaRunId]/artifacts/[artifactId]/route.ts"),
    exists("scripts/cleanup-expired-qa-artifacts.mjs"),
    hasText("src/features/qa-results/qa-run-detail.tsx", "보관 기간 만료로 삭제됨"),
  ),
  "QA 결과 조회 기능 단위 테스트 구현": exists("src/features/qa-results/qa-results.test.mjs"),

  "`McpApiKey` Prisma 모델과 마이그레이션 구현": all(
    hasText("prisma/schema.prisma", "model McpApiKey"),
    hasText("prisma/schema.prisma", "enum McpApiKeyScope"),
    exists("prisma/migrations/20260609010000_mcp_api_keys/migration.sql"),
  ),
  "계정별 다중 MCP API 키 발급·조회·폐기·삭제 서버 로직과 REST API(`/api/mcp-keys`) 구현": all(
    exists("src/server/mcp/api-keys.ts"),
    exists("src/app/api/mcp-keys/route.ts"),
    exists("src/app/api/mcp-keys/[keyId]/route.ts"),
    hasText("src/server/mcp/api-keys.ts", "createUserMcpApiKey"),
    hasText("src/server/mcp/api-keys.ts", "revokeUserMcpApiKey"),
    hasText("src/server/mcp/api-keys.ts", "deleteUserMcpApiKey"),
  ),
  "키 원문 1회 노출, SHA-256 해시 저장, 권한(`READ_ONLY`/`READ_WRITE`) 및 만료 검증 구현": all(
    exists("src/lib/mcp/api-key.ts"),
    hasText("src/lib/mcp/api-key.ts", "hashMcpApiKey"),
    hasText("src/lib/mcp/api-key.ts", "verifyMcpApiKeyHash"),
    hasText("src/lib/mcp/api-key.ts", "resolveMcpApiKeyStatus"),
    hasText("src/lib/mcp/api-key.ts", "canMcpScopeWrite"),
  ),
  "`/mcp-keys` 키 발급·관리 화면, Claude/Gemini 연결 설정 스니펫, 헤더 사용자 메뉴 진입점 구현": all(
    exists("src/app/mcp-keys/page.tsx"),
    exists("src/features/mcp-keys/mcp-keys-manager.tsx"),
    exists("src/lib/mcp/client-config.ts"),
    hasText("src/components/layout/app-shell.tsx", 'href="/mcp-keys"'),
  ),
  "Streamable HTTP MCP 서버 엔드포인트(`/api/mcp`)와 필수 Bearer API 키 인증(`401` 차단) 구현": all(
    exists("src/app/api/mcp/route.ts"),
    hasText("src/app/api/mcp/route.ts", "WebStandardStreamableHTTPServerTransport"),
    hasText("src/app/api/mcp/route.ts", "authenticateMcpApiKey"),
    hasText("src/app/api/mcp/route.ts", "status: 401"),
  ),
  "프로젝트/업무 폴더/ERD/테이블/컬럼/제약조건/관계 조회·편집 및 SQL DDL 가져오기 MCP 도구 구현(프로젝트·폴더 삭제 제외)": all(
    exists("src/server/mcp/server.ts"),
    exists("src/server/mcp/erd-read-service.ts"),
    exists("src/server/mcp/erd-write-service.ts"),
    hasText("src/server/mcp/server.ts", '"list_projects"'),
    hasText("src/server/mcp/server.ts", '"create_table"'),
    hasText("src/server/mcp/server.ts", '"create_relationship"'),
    hasText("src/server/mcp/server.ts", '"import_ddl"'),
  ),
  "다른 사용자 활성 업무 편집 잠금 차단, 본인 허용, `[MCP]` 변경 이력 기록 연동 구현": all(
    exists("src/server/mcp/guards.ts"),
    hasText("src/server/mcp/guards.ts", "assertNoOtherUserFolderEditLock"),
    hasText("src/server/mcp/guards.ts", "formatMcpChangeSummary"),
    hasText("src/server/mcp/guards.ts", "[MCP]"),
  ),
  "MCP 서버 및 API 키 단위 테스트 구현": all(
    exists("src/features/mcp-keys/mcp-server.test.mjs"),
    hasText("src/features/mcp-keys/mcp-server.test.mjs", "generateMcpApiKey"),
  ),
};

function exists(relativePath) {
  return () => fs.existsSync(path.join(FRONTEND_ROOT, relativePath));
}

function hasText(relativePath, text) {
  return () => {
    try {
      return fs.readFileSync(path.join(FRONTEND_ROOT, relativePath), "utf8").includes(text);
    } catch {
      return false;
    }
  };
}

function all(...checks) {
  return () => checks.every((check) => check());
}

function normalizeItem(line) {
  return line.replace(/^- \[[ xX]\] /, "").replace(/^- /, "");
}

function isTrackedSection(section) {
  return section && /^(0\.1|1\.[1-4]|2\.[1-5]|3\.[1-5]|5\.[1-2]|5\.5|5\.6)$/.test(section);
}

function syncChecklist() {
  const checklist = fs.readFileSync(CHECKLIST_PATH, "utf8").split(/\r?\n/);
  const sourceStartIndex = checklist.findIndex((line) => line === "<!-- checklist-source:start -->");
  if (sourceStartIndex < 0) {
    throw new Error("체크리스트 기준 마커가 없습니다: <!-- checklist-source:start -->");
  }
  const source = checklist.slice(sourceStartIndex);
  const result = [];
  let activeSection = null;
  let doneCount = 0;
  let totalCount = 0;

  result.push("# 개발 체크리스트 (기획 기반 자동 동기화)");
  result.push("");
  result.push(
    `- 마지막 동기화: ${new Date().toLocaleString("ko-KR", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })}`,
  );
  result.push("- 동기화: `node scripts/sync-progress-checklist.mjs` 실행 시 갱신됩니다.");
  result.push("- 기준: 각 기획 항목별 코드 근거가 확인된 경우에만 `[x]`로 표시합니다.");
  result.push("");

  for (const line of source) {
    if (line === "<!-- checklist-source:start -->") {
      result.push(line);
      continue;
    }

    const sectionMatch = line.match(/^###\s+(\d+\.\d+)\s+/);
    if (sectionMatch) {
      activeSection = sectionMatch[1];
      result.push(line);
      continue;
    }

    if (/^##\s+/.test(line)) {
      activeSection = null;
    }

    if (isTrackedSection(activeSection) && /^- /.test(line) && !/^- \[[^\]]+\]\([^)]+\)/.test(line)) {
      const item = normalizeItem(line);
      const done = CHECKS[item]?.() ?? false;
      totalCount += 1;

      if (done) {
        doneCount += 1;
      }

      result.push(`- [${done ? "x" : " "}] ${item}`);
      continue;
    }

    result.push(line);
  }

  result.splice(3, 0, `- 완료율: ${doneCount}/${totalCount}`);
  while (result.at(-1) === "") {
    result.pop();
  }
  fs.writeFileSync(CHECKLIST_PATH, `${result.join("\n")}\n`, "utf8");

  console.log(`체크리스트 동기화 완료: ${CHECKLIST_PATH}`);
  console.log(`완료: ${doneCount}/${totalCount}개 항목`);
}

syncChecklist();
