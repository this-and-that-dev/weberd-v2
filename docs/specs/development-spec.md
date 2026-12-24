# 웹 ERD 관리 사이트 개발 스펙

## 1. 목적

이 문서는 웹 ERD 관리 사이트의 초기 개발 기술 스택과 아키텍처 기준을 정리한다. MVP는 빠르게 구현하되, 프로젝트 변경 이력 조회를 포함하고 SQL DDL 가져오기와 후속 내보내기, 실제 DB 스키마 비교 같은 확장을 막지 않는 구조를 목표로 한다.

## 2. 기본 기술 스택

| 영역 | 선택 기술 | 비고 |
| --- | --- | --- |
| 런타임 | Node.js LTS | Next.js와 ORM 생태계 호환성을 기준으로 LTS 버전을 사용한다. |
| 패키지 매니저 | pnpm | 빠른 설치와 엄격한 의존성 관리를 위해 기본값으로 사용한다. |
| 프레임워크 | Next.js App Router | 화면, 서버 렌더링, API Route, Server Action을 한 프로젝트에서 관리한다. |
| 언어 | TypeScript | 도메인 모델, API 입력값, 편집기 상태를 타입으로 관리한다. |
| 데이터베이스 | PostgreSQL | 프로젝트, ERD, 테이블, 컬럼, 관계 데이터를 구조화해 저장한다. |
| ORM | Prisma ORM | 마이그레이션과 타입 안전한 DB 접근을 위해 사용한다. |
| 인증 | Auth.js Credentials Provider | 아이디와 비밀번호 기반 로그인을 지원하고 Prisma 어댑터로 사용자 세션을 저장한다. |
| 스타일 | Tailwind CSS | 대시보드와 편집기 UI를 빠르게 일관성 있게 구현한다. |
| UI 컴포넌트 | shadcn/ui | 소스 코드 소유권을 유지하면서 기본 접근성 패턴을 갖춘 컴포넌트를 사용한다. |
| 아이콘 | lucide-react | 버튼과 도구 모음 아이콘을 일관되게 제공한다. |
| 입력 검증 | Zod | API, Server Action, 폼 입력값을 런타임에서 검증한다. |
| 단위 테스트 | Vitest | 도메인 로직, 권한 검사, 타입 변환 유틸리티를 테스트한다. |
| E2E 테스트 | Playwright | 로그인, 프로젝트 생성, ERD 편집기 핵심 플로를 브라우저 기준으로 검증한다. |

서버 프로세스의 기본 시간대는 `Asia/Seoul`로 실행한다. PostgreSQL/Prisma의 `DateTime` 값은 시간대가 포함된 절대 시각으로 저장하되, 화면 표시와 상대 날짜 계산은 서울 시간 기준으로 처리한다.

## 3. 추가 추천 스택

### 3.1 ERD 캔버스

- `@xyflow/react`를 기본 후보로 사용한다.
- 이유:
  - 노드, 엣지, 드래그, 확대와 축소, 선택, 미니맵, 컨트롤 같은 ERD 편집기 기본 요소를 제공한다.
  - 커스텀 노드와 커스텀 엣지를 지원하므로 테이블 박스, 컬럼 핸들, 관계선을 ERD 도메인에 맞게 확장할 수 있다.
  - TypeScript 타입을 제공해 테이블 노드와 관계 엣지 데이터를 명확하게 정의할 수 있다.
- 관계선은 앱의 커스텀 SVG 레이어에서 직각 꺾은선으로 계산하고, 선택된 관계선의 모든 세그먼트 드래그 결과를 `Relationship.routeSourceOffsetY`, `Relationship.routeBendOffsetX`, `Relationship.routeBendOffsetY`, `Relationship.routeTargetOffsetX` 값으로 저장한다.
- `routeSourceOffsetY`는 시작 가로 세그먼트 상하 이동량, `routeBendOffsetX`는 중간 세로 세그먼트 좌우 이동량, `routeBendOffsetY`는 중간 가로 세그먼트 상하 이동량, `routeTargetOffsetX`는 끝 세로 세그먼트 좌우 이동량으로 사용한다.

### 3.2 클라이언트 상태 관리

- `zustand`를 ERD 편집기 내부 상태 관리 후보로 사용한다.
- 사용 범위:
  - 선택된 테이블, 선택된 컬럼, 임시 편집 상태
  - 저장 중, 저장됨, 저장 실패, 자동 재시도 상태
  - 저장 성공 후 클라이언트에서 갱신한 마지막 저장 시각
  - 캔버스 뷰포트와 패널 열림 상태
- 서버 데이터 캐시는 Next.js Server Component와 서버 액션을 우선 사용하고, 클라이언트에서 장시간 상호작용하는 편집기 상태에만 별도 상태 관리를 둔다.

### 3.3 데이터 패칭 전략

- 목록과 상세 조회는 Server Component에서 DB에 직접 접근하는 방식을 우선한다.
- 편집기 내부의 즉시 반응이 필요한 변경은 Client Component에서 낙관적 업데이트를 적용한 뒤 서버에 저장한다.
- 서버 저장 API는 Server Action 또는 Route Handler 중 하나로 통일한다.
- MVP에서는 Server Action을 우선 검토하고, 외부 연동 API나 웹훅이 필요해지면 Route Handler를 추가한다.

### 3.4 자동 정렬

- MVP에서는 단순 계층 정렬 또는 그리드 정렬을 직접 구현한다.
- 그리드 정렬은 고정 셀 간격이 아니라 테이블의 현재 폭과 높이를 기준으로 열 폭과 행 높이를 계산하고, 가로 96px, 세로 80px 이상의 기본 여백을 둔다.
- 테이블 수가 많거나 관계가 복잡해지면 `dagre`, `elkjs` 같은 그래프 레이아웃 라이브러리를 도입한다.
- 자동 정렬 결과는 사용자가 수정할 수 있어야 하며, 최종 노드 좌표는 DB에 저장한다.

### 3.5 품질 도구

- ESLint와 Prettier를 기본으로 사용한다.
- `lint-staged`와 `husky`는 팀 작업이 본격화되는 시점에 도입한다.
- 커밋 전 자동 포맷보다 CI 검증을 우선한다. 자동 수정 도구는 불필요한 문서 변경을 만들 수 있으므로 범위를 좁혀 적용한다.

### 3.6 회원 개인정보 암호화

- 회원 이메일과 핸드폰번호 암호화에는 Node.js 내장 `node:crypto` 모듈을 사용한다.
- 복호화가 필요한 표시용 값은 `AES-256-GCM`으로 암호화한다.
- 검색, 중복 검증, 본인 확인 매칭에는 정규화된 입력값을 `HMAC-SHA256`으로 해시한 별도 컬럼을 사용한다.
- 암호화 키와 해시 키는 서로 다른 환경 변수로 분리한다.
- 외부 암호화 패키지는 서버와 브라우저 공용 암호화가 필요해질 때만 재검토한다.

## 4. 권장 프로젝트 구조

```text
src/
  app/
    (auth)/
    dashboard/
    projects/
    api/
  components/
    editor/
    layout/
    ui/
  features/
    auth/
    projects/
    folders/
    diagrams/
    editor/
  lib/
    auth/
    db/
    validation/
  server/
    actions/
    repositories/
    services/
  types/
prisma/
  schema.prisma
  migrations/
tests/
  unit/
  e2e/
docs/
```

구조 기준은 다음과 같다.

- `app`은 라우팅과 화면 조립을 담당한다.
- `features`는 기능 단위 UI, 훅, 클라이언트 상태를 담는다.
- `server`는 DB 접근, 권한 검사, 유스케이스 로직을 담는다.
- `components/editor`는 ERD 캔버스에 특화된 컴포넌트만 둔다.
- `components/ui`는 shadcn/ui 기반 공용 컴포넌트만 둔다.
- Prisma Client 접근은 `lib/db`에서만 생성하고 재사용한다.

## 5. 초기 데이터 모델 방향

MVP 데이터 모델은 기획서의 개념 모델을 기준으로 한다.

- `User`
- `Session`
- `Project`
- `ProjectMember`
- `ProjectConstraintNamingRule`
- `ErdFolder`
- `Diagram`
- `TableNode`
- `ColumnDefinition`
- `Relationship`
- `ProjectChangeLog`
- `ProjectPresence`
- `McpApiKey`

설계 원칙은 다음과 같다.

- 모든 주요 테이블은 `id`, `createdAt`, `updatedAt`을 가진다.
- `User`는 `loginId`, `passwordHash`, `name`, 암호화된 이메일, 이메일 해시를 기본 필드로 가지고, 선택 입력값인 핸드폰번호는 암호문과 해시를 nullable 필드로 가진다.
- `User.loginId`와 `User.emailHash`는 각각 고유해야 한다.
- `User.phoneNumberHash`는 아이디 찾기와 비밀번호 변경 본인 확인 조회를 위해 인덱스를 둔다.
- 이메일 원문은 소문자와 앞뒤 공백 제거 기준으로 정규화한 뒤 암호화와 해시를 수행한다.
- 핸드폰번호 원문은 값이 입력된 경우에만 서버에서 검증한 `###-####-####` 형식을 기준으로 암호화와 해시를 수행한다.
- 이메일과 핸드폰번호 평문 컬럼은 DB에 유지하지 않는다. 기존 평문 컬럼이 있는 경우 마이그레이션에서 암호문과 해시 컬럼으로 이전한 뒤 제거한다.
- 프로젝트 하위 데이터는 `projectId`를 통해 권한 검사 기준을 빠르게 찾을 수 있게 한다.
- `Project.dbmsType`은 프로젝트의 기준 DBMS를 저장하며, 지원 후보와 확장 기준은 [프로젝트 DBMS 설정 기능 기획](../planning/features/project-dbms-settings.md)의 DBMS 카탈로그를 따른다.
- 프로젝트 멤버 역할은 `OWNER`, `EDITOR`만 사용하고, 공유 링크 기반 읽기 전용 접근은 프로젝트 공유 설정으로 판단한다.
- 프로젝트에는 공유 링크 활성화 여부와 `shareToken`을 저장하는 공유 설정 필드를 둔다.
- `shareToken`은 프로젝트 ID와 분리된 추측하기 어려운 랜덤 식별자로 생성한다.
- MVP에서 공유 링크 비활성화는 공유 활성화 필드를 끄는 방식으로 처리하고, `shareToken`은 삭제하거나 재생성하지 않는다.
- 프로젝트 생성 시 `ProjectConstraintNamingRule`을 함께 생성해 PK, UK, INDEX 이름 자동 생성 규칙을 항상 보유한다.
- 제약조건 이름은 프로젝트 네이밍 규칙을 최우선으로 적용하며 별도의 시스템 기본 대체 규칙은 두지 않는다.
- 같은 프로젝트 안의 업무 폴더명, 같은 업무 폴더 안의 ERD 이름, 같은 ERD 안의 테이블명, 같은 테이블 안의 컬럼명은 대소문자를 구분하지 않고 중복을 금지한다.
- 테이블 표시명과 보조명처럼 사용자 표시 또는 보조 식별 목적의 이름은 중복을 허용한다.
- ERD 편집기 노드 위치와 크기는 `TableNode.positionX`, `TableNode.positionY`, `TableNode.width`, `TableNode.height`처럼 컬럼으로 분리한다.
- 컬럼 타입 모델은 `type`, `length`, `precision`, `scale`로 분리한다.
- `type`은 문자열로 저장하고, `length`, `precision`, `scale`은 null 허용 숫자 필드로 저장한다.
- 컬럼 타입과 수치 필드는 프로젝트의 `dbmsType`에 따라 검증한다.
- 기본키, 유니크, 인덱스는 장기적으로 `TableConstraint`, `TableConstraintColumn`으로 저장한다.
- `ColumnDefinition.isPrimaryKey`, `ColumnDefinition.isUnique`, `ColumnDefinition.isIndexed`는 제약조건 모델 도입 전 호환 필드로 유지한다.
- 외래키 여부는 별도 boolean이 아니라 `Relationship` 존재 여부로 판단한다.
- 복합 기본키, 복합 유니크, 복합 인덱스는 `TableConstraintColumn.sortOrder`로 포함 컬럼 순서를 저장한다.
- 외래키 관계는 `Relationship`에서 `foreignKeyTable`, `foreignKeyColumn`, `referencedTable`, `referencedColumn` 개념을 기준으로 명시한다.
- ClickHouse 컬럼 추가 속성은 `ColumnDefinition` 하위의 `ColumnDbmsAttribute` 반복 모델로 저장한다.
- `ColumnDbmsAttribute`는 `columnId`, `kind`, `expression`, `sortOrder`, `createdAt`, `updatedAt`을 기본 필드로 가진다.
- `ColumnDbmsAttribute.kind`는 `MATERIALIZED`, `ALIAS`, `EPHEMERAL`, `CODEC`, `TTL`을 기본 후보로 둔다.
- ClickHouse 컬럼 `DEFAULT` 값은 `ColumnDbmsAttribute`가 아니라 기존 `ColumnDefinition.defaultValue`로 저장한다.
- 같은 컬럼 안에서는 같은 `ColumnDbmsAttribute.kind`를 중복 저장할 수 없도록 `columnId`, `kind` 조합을 고유하게 관리한다.
- ClickHouse 컬럼의 `defaultValue`, `MATERIALIZED`, `ALIAS`, `EPHEMERAL`은 서로 배타적으로 검증하고, `CODEC`, `TTL`은 각각 1개씩 값 생성 방식과 함께 사용할 수 있게 한다.
- 프로젝트 변경 이력 조회를 위해 `ProjectChangeLog`를 추가한다.
- `ProjectChangeLog`는 `projectId`, `actorId`, `targetType`, `targetId`, `targetName`, `actionType`, `summary`, `before`, `after`, `createdAt`을 기본 필드로 가진다.
- `ProjectChangeLog.targetType`은 `PROJECT`, `FOLDER`, `DIAGRAM`, `TABLE`, `COLUMN`, `RELATIONSHIP`, `CONSTRAINT`를 기본 후보로 둔다.
- `ProjectChangeLog.actionType`은 `CREATE`, `UPDATE`, `DELETE`, `REORDER`를 기본 후보로 둔다.
- `ProjectChangeLog.before`와 `ProjectChangeLog.after`는 JSON으로 저장해 변경 전/후 값을 표시할 수 있게 한다.
- 삭제 대상은 하드 삭제 후에도 이력 목록을 표시할 수 있도록 삭제 당시 표시명을 `targetName`에 저장한다.
- 변경 이력 조회 성능을 위해 `projectId`, `createdAt`, `actorId`, `targetType`, `actionType` 기준 인덱스를 둔다.
- 접속자와 편집 중 상태 표시는 WebSocket이나 SSE 없이 PostgreSQL에 저장한 heartbeat를 기준으로 구현한다.
- `ProjectPresence`는 `projectId`, `userId`, 익명 방문자 식별자, `folderId`, `diagramId`, `route`, `viewLabel`, `editingTargetType`, `editingTargetId`, `editingTargetLabel`, `lastSeenAt`, `createdAt`, `updatedAt`을 기본 필드로 가진다.
- `ProjectPresence.userId`는 로그인 사용자만 연결하고, 공유 링크로 접근한 비로그인 사용자는 프로젝트별 익명 방문자 식별자와 `하늘 · 게스트` 같은 랜덤 이름 기반 표시명을 사용한다.
- 접속 상태 표시에는 사용자 이름, 프로필 이미지 또는 프로필 아이콘, 현재 화면 이름, 현재 업무, 편집 중 대상 표시명만 사용하고 이메일, 휴대폰번호, 세션 토큰은 저장하거나 클라이언트에 반환하지 않는다.
- 접속 상태 조회 성능을 위해 `projectId`, `folderId`, `diagramId`, `lastSeenAt` 기준 인덱스를 둔다.
- MCP 외부 LLM 연동을 위해 `McpApiKey` 모델을 추가한다.
- `McpApiKey`는 `userId`, `name`, `keyPrefix`, `keyHash`, `scope`(`READ_ONLY`, `READ_WRITE`), `expiresAt`, `lastUsedAt`, `revokedAt`, `createdAt`, `updatedAt`을 기본 필드로 가진다.
- `McpApiKey.keyHash`는 고유 인덱스를 두며, API 키 원문은 DB에 저장하지 않고 발급 응답에서만 1회 반환한다.
- MCP 서버는 Next.js App Router의 `/api/mcp` Route Handler에서 `@modelcontextprotocol/sdk` 기반 Streamable HTTP 전송으로 제공한다.
- MCP 요청은 `Authorization: Bearer <key>` 또는 `X-API-Key` 헤더의 유효한 API 키가 필수이며, 인증된 사용자의 프로젝트 멤버십(`OWNER`/`EDITOR`)과 다른 사용자의 활성 `ProjectPresence` 편집 잠금 상태를 검사한다.
- MCP를 통한 쓰기 변경 이력은 `ProjectChangeLog`에 키 소유자 `actorId`와 `[MCP]` 접두사 요약으로 기록한다.

## 6. DBMS 확장 구현 기준

새 DBMS를 추가할 때는 Prisma enum만 추가하지 않고, 화면과 서버가 함께 사용하는 DBMS 카탈로그를 갱신한다. 카탈로그는 DBMS별 표시명, 선택 가능 여부, 기본 문자열 타입, 타입 후보, 수치 필드 규칙, 템플릿 타입 규칙, 컬럼 추가 속성 규칙, 기능 플래그를 가진 단일 기준이어야 한다.

구현 원칙은 다음과 같다.

- 프로젝트 생성, 프로젝트 설정 표시, 프로젝트 스위처, 프로젝트 목록 배지는 같은 DBMS 표시명과 선택 가능 여부를 사용한다.
- 컬럼 타입 combobox와 서버 저장 검증은 같은 타입 후보와 같은 `length`, `precision`, `scale` 규칙을 사용한다.
- `ColumnDefinition.type`은 DBMS 타입 문자열로 저장하고, 타입 후보 변경이 기존 저장 데이터를 즉시 깨뜨리지 않도록 저장 시점 검증과 표시 시점 처리 정책을 분리한다.
- 파일 가져오기에서 현재 프로젝트 DBMS가 지원하지 않는 타입은 DBMS 카탈로그의 기본 문자열 타입으로 변환한다.
- 관계 생성 중 FK 컬럼 자동 생성, N:M 조인 테이블 자동 생성, 가져오기 타입 보정은 DBMS별 기본 문자열 타입을 사용한다.
- ClickHouse MergeTree `ORDER BY`처럼 DBMS 전용 기능은 기능 플래그로 판단한다. 특정 DBMS 문자열 비교는 카탈로그 내부 또는 해당 도메인 유틸리티에 좁게 둔다.
- ClickHouse `MATERIALIZED`, `ALIAS`, `EPHEMERAL`, `CODEC`, `TTL`처럼 컬럼 정의 뒤에 붙는 DBMS 전용 컬럼 속성은 `supportsColumnDbmsAttributes` 기능 플래그로 판단한다.
- 컬럼 추가 속성 저장 API와 UI는 `supportsColumnDbmsAttributes`가 켜진 DBMS에서만 허용하고, 꺼진 DBMS의 저장 요청은 서버에서 거부한다.
- 컬럼 추가 속성의 허용 종류, 중복 정책, 배타 정책, DDL 출력 정책은 DBMS 카탈로그 또는 DBMS별 어댑터에 좁게 둔다.
- DDL 가져오기는 DBMS별 파서와 타입 해석 규칙을 카탈로그 또는 DBMS별 어댑터 단위로 분리한다. 후속 DDL 내보내기는 타입 직렬화, comment 문법, 테이블 옵션을 같은 경계 안에서 확장한다.
- 제약조건명 길이, 허용 문자, 예약어처럼 DBMS별 검증이 필요한 규칙은 제약조건 도메인에서 카탈로그를 참조해 처리한다.
- DBMS 추가 PR은 타입 카탈로그 단위 테스트, 서버 저장 검증 테스트, 프로젝트 생성 또는 설정 표시 테스트, DBMS 전용 UI 노출 테스트를 함께 갱신한다.

DBMS 추가 시 최소 확인 대상은 다음과 같다.

| 영역 | 확인 대상 |
| --- | --- |
| 데이터 모델 | `Project.dbmsType` enum, seed 또는 fixture, 기존 데이터 마이그레이션 필요 여부 |
| 도메인 카탈로그 | 표시명, 선택 가능 여부, 기본 문자열 타입, 타입 후보, 컬럼 추가 속성 규칙, 기능 플래그 |
| 컬럼 저장 | combobox 후보, 직접 입력 검증, 서버 검증, 수치 필드 규칙, DBMS 전용 컬럼 추가 속성 |
| 관계/자동 생성 | FK 기본 타입, 조인 테이블 기본 타입, 타입 불일치 처리 |
| 파일 교환 | 원본 DBMS 식별자, 타입 매핑, 기본 문자열 타입 변환, 경고 메시지 |
| DDL | 파서, 생성기, comment 문법, DBMS별 테이블 옵션, 컬럼 추가 속성 출력 |
| UI | 프로젝트 목록, 프로젝트 헤더, 프로젝트 설정, 공유 링크 화면, DBMS 배지 |
| 테스트 | 단위, 통합, E2E, import/export round-trip |

## 7. API와 서버 로직 기준

- 프로젝트 멤버용 API는 인증된 사용자만 접근할 수 있다.
- 공유 링크 조회 API는 인증 예외로 두며, 활성화된 `shareToken`으로 접근한 비로그인 사용자에게 뷰어 모드 데이터를 반환할 수 있다.
- 모든 변경 작업은 프로젝트 멤버 권한을 검사한다.
- 프로젝트 조회 작업은 프로젝트 멤버 권한 또는 공유 링크 활성화 상태와 `shareToken`을 검사한다.
- 권한 검사는 화면에서 한 번, 서버에서 반드시 한 번 더 수행한다.
- Server Action 입력값은 Zod 스키마로 검증한다.
- 회원 이메일과 핸드폰번호를 저장하거나 조회 조건으로 사용하는 API, Route Handler, Server Action은 공용 개인정보 암호화 유틸리티를 통해서만 암호화, 복호화, 해시를 수행한다.
- 이메일 중복 검증, 멤버 후보 검색, 아이디 찾기, 비밀번호 변경 본인 확인은 이메일 또는 핸드폰번호 원문 비교가 아니라 해시 컬럼 비교로 처리한다.
- 화면 표시와 세션에 필요한 이메일은 서버에서 필요한 시점에만 복호화하고, 클라이언트에는 필요한 최소 값만 전달한다.
- 기존 사용자 평문 이메일과 핸드폰번호는 개인정보 암호화 컬럼 추가 후 `npm run user-pii:backfill`로 암호문과 해시를 채우고, 백필 완료 시 평문 컬럼을 제거한다.
- DB 트랜잭션은 테이블 생성과 컬럼 초기 생성처럼 여러 레코드가 함께 변경되는 작업에 사용한다.
- 삭제는 MVP에서 하드 삭제를 기본으로 하되, 변경 이력에는 삭제 당시 대상 종류와 표시명을 저장한다.
- 프로젝트, 업무 폴더, ERD, 테이블, 컬럼처럼 하위 데이터나 관계 데이터에 영향을 주는 삭제는 서버 트랜잭션으로 처리한다.
- 프로젝트 삭제는 프로젝트명 직접 입력 확인을 요구한다.
- 업무 폴더와 ERD 삭제는 삭제 영향 범위를 표시하고 확인 체크를 요구한다.
- 테이블과 컬럼 삭제는 연결된 컬럼 또는 관계 영향 범위를 표시하고 확인을 요구한다.
- 관계 삭제는 단순 확인 후 처리한다.
- 프로젝트 구조와 ERD 내부 변경 작업은 실제 변경과 같은 트랜잭션에서 `ProjectChangeLog`를 함께 기록하는 것을 원칙으로 한다.
- 변경 이력은 소유자와 편집자만 조회할 수 있으며, 링크로 접근한 외부 조회 사용자는 변경 이력 화면과 API에 접근할 수 없다.
- 변경 이력 대상에는 프로젝트, 업무 폴더, ERD 문서, 테이블, 컬럼, 관계, 제약조건의 생성, 수정, 삭제를 포함한다.
- 멤버 초대, 권한 변경, 멤버 제거 이력은 MVP 범위에서 제외한다.
- 접속 상태 갱신 API는 현재 사용자가 프로젝트를 조회할 수 있는지 검사한 뒤 `ProjectPresence`를 upsert한다.
- 접속 상태 조회 API는 현재 사용자가 프로젝트를 조회할 수 있는지 검사한 뒤 최근 60~90초 이내의 heartbeat만 반환한다.
- 접속 상태 조회 API는 현재 로그인 사용자 또는 현재 익명 뷰어 자신의 heartbeat를 응답에서 제외한다.
- 클라이언트는 프로젝트 화면 또는 ERD 편집기 진입 후 20~30초 간격으로 접속 상태를 갱신하고, 화면 이동, 업무 폴더 변경, 편집 레이어 열림/닫힘 시 가능하면 즉시 한 번 갱신한다.
- 편집 중 상태는 테이블 편집 레이어, 컬럼 상세 수정 흐름, 관계 생성 또는 수정 흐름 진입 시 표시한다.
- 현재 업무 편집권은 `ProjectPresence.editLockToken`, `editLockExpiresAt` 기준으로 10분 임대하며, 탭 종료나 편집 레이어 닫힘만으로 즉시 해제하지 않는다.
- 본인만 현재 업무 편집권을 명시적으로 해제할 수 있다.
- 테이블 상세, 컬럼, 제약조건처럼 기존 데이터를 덮어쓸 수 있는 저장 요청은 클라이언트가 받은 편집권 토큰을 함께 보내고, 서버가 현재 토큰과 만료 시간을 검증한 뒤 저장한다.

## 8. ERD 편집기 저장 전략

기획서의 저장 전략에 맞춰 명시적 저장 버튼은 두지 않는다.

- 테이블 생성, 이동 완료, 이름 변경, 컬럼 수정, 관계 연결, 관계선 세그먼트 드래그 완료처럼 사용자 액션이 끝난 시점에 저장한다.
- 테이블 위치 변경과 관계선 세그먼트 드래그 완료는 변경 이력의 동작 종류를 `이동`으로 기록한다.
- 드래그 중에는 서버 저장을 하지 않고, 드래그 종료 시 최종 좌표만 저장한다.
- 저장 요청은 엔티티 단위로 작게 보낸다.
- 저장 성공 시 편집기 상단에 `저장됨 · 방금`을 짧게 표시하고, 이후 클라이언트에서 갱신한 마지막 수정 문구로 되돌린다.
- 저장 실패 시 3초, 5초, 10초 간격으로 최대 3회 자동 재시도하고, 편집기 상단에 재시도 진행 상태를 표시한다.
- 자동 재시도가 모두 실패하면 편집기 상단에 실패 상태와 재시도 버튼을 표시한다.
- 편집권 토큰이 만료되었거나 현재 토큰과 일치하지 않는 저장 요청은 거부해 오래 열린 화면의 저장이 다른 사용자의 변경을 덮어쓰지 않게 한다. 단, MVP 운영 안정화 중에는 `EDIT_LOCK_ENFORCEMENT=true`일 때만 서버 저장 차단 검증을 적용한다.
- 프로젝트 상세의 저장 실패와 서버 저장 액션의 안전한 실패 원인은 `ProjectDiagnosticLog`에 개인정보, 원본 페이로드, stack trace 없이 `category`, `operation`, `errorCode`, 대상 ID, 짧은 메시지로 기록한다. 클라이언트 저장 실패는 오프라인, 네트워크 실패, Next.js 마스킹 오류, 일반 클라이언트 오류로 분류하고 같은 오류는 반복 횟수로 묶어 저장한다.
- 실시간 동시 편집을 도입하기 전까지는 현재 업무 단위 편집권으로 동시 저장 충돌을 줄인다.

## 9. 테스트 전략

### 9.1 단위 테스트

- 권한 계산
- 접속 상태 만료 기준과 프로젝트/업무별 필터링
- 편집 중 대상 라벨 생성과 개인정보 제외 규칙
- DBMS별 컬럼 타입 검증
- DBMS 카탈로그의 기본 문자열 타입과 기능 플래그
- 관계 생성 가능 여부 검증
- ERD 자동 정렬 유틸리티
- Server Action 입력값 스키마

### 9.2 통합 테스트

- 프로젝트 생성 후 기본 폴더 생성
- 멤버 권한별 편집 가능 여부
- 테이블, 컬럼, 관계 생성 트랜잭션
- 프로젝트 DBMS 기준 컬럼 타입 저장 검증
- 프로젝트 접속 상태 heartbeat upsert와 최근 접속자 조회
- 현재 업무 접속자 및 편집 중 상태 조회

### 9.3 E2E 테스트

- 회원 가입 또는 로그인
- 로그인 화면 아이디 찾기
- 비로그인 비밀번호 변경(계정 분실 대응)
- 회원 이메일과 핸드폰번호 암호문 저장 및 해시 조회
- 자동 로그인 유지 로그인 플로우(재방문 세션 유지)
- 자동 로그인 세션 7일 만료 경계 테스트
- 프로젝트 생성
- 업무 폴더 생성
- ERD 생성
- 테이블 생성과 이동
- 컬럼 추가
- 관계 연결
- 링크로 접근한 외부 조회 사용자의 편집 버튼 비활성화
- 소유자와 편집자의 프로젝트 변경 이력 조회
- 외부 조회 사용자의 프로젝트 변경 이력 접근 차단
- 헤더 최근 변경 이력 패널의 최근 10개 최신순 표시
- 변경 이력 항목 펼침 시 변경 전/후 값 표시
- 헤더 우측에 프로젝트 접속자 최대 3명과 `+N` 배지 표시
- 캔버스 우측 상단 플로팅 패널에 현재 업무 접속자와 편집 중 상태 표시
- 좌측 업무 폴더 패널을 접어도 현재 업무 플로팅 상태 패널 유지

## 10. 로컬 개발 환경

초기 로컬 개발은 Docker Compose 기반 PostgreSQL을 권장한다.

```text
PostgreSQL
  database: weberd
  user: weberd
  port: 5432
```

필수 환경 변수 예시는 다음과 같다.

```text
DATABASE_URL=postgresql://weberd:weberd@localhost:5432/weberd
USER_PII_ENCRYPTION_KEY=
USER_PII_HASH_KEY=
```

## 11. 배포 방향

- 초기 배포는 Vercel과 관리형 PostgreSQL 조합을 우선 검토한다.
- DB 연결 수 제한을 고려해 Prisma의 배포 환경 권장 설정을 따른다.
- ERD 파일과 SQL DDL 파일 가져오기는 서버에서 파싱한 뒤 장기 보관하지 않으므로 MVP에서는 별도 파일 스토리지를 도입하지 않는다.
- 배포 전 검증 명령은 `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm e2e`를 목표로 한다.

## 12. 초기 도입 순서

1. Next.js, TypeScript, Tailwind CSS 프로젝트 생성
2. Prisma와 PostgreSQL 연결
3. Auth.js 인증 모델 연결
4. 프로젝트, 멤버, 업무 폴더, ERD 기본 CRUD 구현
5. React Flow 기반 ERD 편집기 골격 구현
6. 테이블, 컬럼, 관계 편집 기능 구현
7. 링크 기반 읽기 전용 화면과 E2E 테스트 추가

## 13. 보류 결정

- 실시간 동시 편집: MVP 제외
- 실시간 커서, 셀/테이블 단위 잠금, 동시 편집 충돌 해결: MVP 제외
- 실행 취소와 다시 실행: MVP 제외
- DB 직접 연결: MVP 제외
- SQL DDL 내보내기와 자동 생성: MVP 제외, DDL 가져오기 모델을 기반으로 후속 확장 가능하게 설계
- 멤버와 권한 변경 감사 로그: MVP 제외
- 삭제 대상 상세 스냅샷과 변경 이력 기반 되돌리기: MVP 제외
- 링크 만료, 비밀번호 보호, 도메인 제한 같은 고급 공유 제어: MVP 제외

## 14. 참고 문서

- [Next.js App Router](https://nextjs.org/docs)
- [Next.js Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [Prisma ORM with Next.js](https://www.prisma.io/docs/guides/nextjs)
- [Auth.js with Prisma and Next.js](https://docs.prisma.io/docs/guides/authentication/authjs/nextjs)
- [React Flow](https://reactflow.dev/)
- [React Flow TypeScript](https://reactflow.dev/learn/advanced-use/typescript)
- [React Flow Built-In Components](https://reactflow.dev/learn/concepts/built-in-components)
- [Zod](https://zod.dev/)
- [Vitest](https://main.vitest.dev/guide/learn/writing-tests)
- [Next.js Playwright Testing](https://nextjs.org/docs/app/guides/testing/playwright)
- [shadcn/ui Next.js](https://ui.shadcn.com/docs/installation/next)
