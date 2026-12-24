import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { RelationshipType, TableConstraintType } from "@prisma/client";
import { z } from "zod";
import type { AuthenticatedMcpPrincipal } from "@/server/mcp/api-keys";
import {
  mcpExportFolderDdl,
  mcpGetFolderErd,
  mcpGetProject,
  mcpListProjects,
  mcpSearchErd,
} from "@/server/mcp/erd-read-service";
import {
  mcpArrangeDiagram,
  mcpCreateFolder,
  mcpCreateRelationship,
  mcpCreateTable,
  mcpDeleteColumn,
  mcpDeleteConstraint,
  mcpDeleteRelationship,
  mcpDeleteTable,
  mcpImportDdl,
  mcpSaveConstraint,
  mcpUpdateFolder,
  mcpUpdateTable,
  mcpUpsertColumns,
} from "@/server/mcp/erd-write-service";
import { McpToolError } from "@/server/mcp/guards";
import { PermissionError } from "@/server/projects/permissions";

const columnInputSchema = z.object({
  columnId: z.string().min(1).optional().describe("기존 컬럼 수정 시 컬럼 ID (생략 시 이름으로 매칭하거나 신규 생성)"),
  name: z.string().trim().min(1).max(80).describe("물리 컬럼명 (예: user_id)"),
  displayName: z.string().trim().max(80).nullable().optional().describe("논리 컬럼 표시명 (예: 사용자 ID)"),
  type: z.string().trim().min(1).max(80).describe("프로젝트 DBMS가 허용하는 컬럼 타입 (예: bigint, varchar, VARCHAR2)"),
  length: z.number().int().min(0).nullable().optional().describe("문자열/고정길이 컬럼 길이"),
  precision: z.number().int().min(0).nullable().optional().describe("DECIMAL/NUMERIC 전체 자릿수"),
  scale: z.number().int().min(0).nullable().optional().describe("DECIMAL/NUMERIC 소수 자릿수"),
  notNull: z.boolean().optional().describe("NOT NULL 여부 (PK는 자동 true)"),
  defaultValue: z.string().max(200).nullable().optional().describe("기본값 표현식"),
  description: z.string().max(500).nullable().optional().describe("컬럼 설명"),
  isPrimaryKey: z.boolean().optional().describe("기본키(PK) 포함 여부"),
});

function toToolSuccess(payload: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(payload, null, 2),
      },
    ],
  };
}

function toToolError(error: unknown) {
  const message =
    error instanceof McpToolError || error instanceof PermissionError
      ? error.message
      : error instanceof Error
        ? error.message
        : "MCP 도구 실행 중 예기치 않은 오류가 발생했습니다.";

  const code = error instanceof McpToolError ? error.code : "INTERNAL_ERROR";

  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: JSON.stringify({ error: code, message }, null, 2),
      },
    ],
  };
}

async function runTool<T>(handler: () => Promise<T>) {
  try {
    const result = await handler();
    return toToolSuccess(result);
  } catch (error) {
    return toToolError(error);
  }
}

/**
 * 인증된 MCP 키 소유자 컨텍스트를 바인딩한 Web ERD MCP 서버 인스턴스를 생성한다.
 * 요청 단위로 생성·종료되는 stateless 구성을 사용해 사용자 간 상태 누수를 원천 차단한다.
 */
export function createWebErdMcpServer(principal: AuthenticatedMcpPrincipal): McpServer {
  const server = new McpServer(
    {
      name: "weberd-mcp",
      version: "1.0.0",
    },
    {
      instructions:
        "Web ERD 관리 서버입니다. 먼저 list_projects와 get_project로 프로젝트 ID, DBMS 타입, 업무 폴더 ID를 확인한 뒤 get_folder_erd로 스키마를 조회하거나 수정 도구를 호출하세요. 프로젝트 삭제 및 업무 폴더 삭제는 지원하지 않으며, 다른 사용자가 해당 업무 폴더를 편집 중인 경우 수정이 차단됩니다.",
    },
  );

  // =========================================================================
  // 조회 도구 (READ_ONLY / READ_WRITE 모두 허용)
  // =========================================================================

  server.registerTool(
    "list_projects",
    {
      title: "프로젝트 목록 조회",
      description: "현재 MCP API 키 소유 계정이 OWNER 또는 EDITOR 권한으로 접근 가능한 모든 활성 Web ERD 프로젝트 목록을 조회합니다.",
      annotations: { readOnlyHint: true },
    },
    async () => runTool(() => mcpListProjects(principal)),
  );

  server.registerTool(
    "get_project",
    {
      title: "프로젝트 상세 및 업무 폴더 목록 조회",
      description: "프로젝트의 DBMS 타입, 지원 컬럼 타입 목록, 제약조건 네이밍 규칙, 업무 폴더 목록을 조회합니다.",
      inputSchema: {
        projectId: z.string().min(1).describe("조회할 프로젝트 ID"),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => runTool(() => mcpGetProject(principal, args)),
  );

  server.registerTool(
    "get_folder_erd",
    {
      title: "업무 폴더 ERD 전체 구조 조회",
      description: "특정 업무 폴더의 전체 테이블, 컬럼, 제약조건(PK/UK/INDEX), 관계, 그리고 다른 사용자의 현재 편집 잠금 상태를 조회합니다.",
      inputSchema: {
        projectId: z.string().min(1).describe("프로젝트 ID"),
        folderId: z.string().min(1).describe("업무 폴더 ID"),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => runTool(() => mcpGetFolderErd(principal, args)),
  );

  server.registerTool(
    "search_erd",
    {
      title: "프로젝트 ERD 테이블·컬럼 검색",
      description: "프로젝트 전체 업무 폴더에서 키워드로 테이블명, 표시명, 컬럼명, 설명을 검색합니다.",
      inputSchema: {
        projectId: z.string().min(1).describe("프로젝트 ID"),
        query: z.string().trim().min(1).max(100).describe("검색어"),
        limit: z.number().int().min(1).max(100).optional().describe("항목당 최대 반환 건수 (기본 30)"),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => runTool(() => mcpSearchErd(principal, args)),
  );

  server.registerTool(
    "export_folder_ddl",
    {
      title: "업무 폴더 ERD DDL/JSON 내보내기",
      description: "특정 업무 폴더의 ERD를 CREATE TABLE SQL 요약 또는 Web ERD JSON 교환 구조로 내보냅니다.",
      inputSchema: {
        projectId: z.string().min(1).describe("프로젝트 ID"),
        folderId: z.string().min(1).describe("업무 폴더 ID"),
        format: z.enum(["sql", "json"]).optional().describe("출력 형식 (기본 sql)"),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => runTool(() => mcpExportFolderDdl(principal, args)),
  );

  // =========================================================================
  // 쓰기 도구 (READ_WRITE 키 전용, 프로젝트/폴더 삭제 제외)
  // =========================================================================

  server.registerTool(
    "create_folder",
    {
      title: "업무 폴더 생성",
      description: "프로젝트에 새 업무 폴더와 기본 ERD 작업 공간을 생성합니다.",
      inputSchema: {
        projectId: z.string().min(1).describe("프로젝트 ID"),
        name: z.string().trim().min(1).max(80).describe("새 업무 폴더명"),
        description: z.string().max(500).nullable().optional().describe("업무 폴더 설명"),
      },
    },
    async (args) => runTool(() => mcpCreateFolder(principal, args)),
  );

  server.registerTool(
    "update_folder",
    {
      title: "업무 폴더 정보 수정",
      description: "업무 폴더의 이름이나 설명을 수정합니다. (업무 폴더 삭제는 MCP에서 지원하지 않습니다.)",
      inputSchema: {
        projectId: z.string().min(1).describe("프로젝트 ID"),
        folderId: z.string().min(1).describe("업무 폴더 ID"),
        name: z.string().trim().min(1).max(80).optional().describe("변경할 업무 폴더명"),
        description: z.string().max(500).nullable().optional().describe("변경할 업무 폴더 설명"),
      },
    },
    async (args) => runTool(() => mcpUpdateFolder(principal, args)),
  );

  server.registerTool(
    "create_table",
    {
      title: "테이블 생성",
      description: "업무 폴더 ERD에 새 테이블을 생성합니다. 초기 컬럼 배열을 함께 전달하면 컬럼과 PK 제약조건까지 한 번에 생성합니다.",
      inputSchema: {
        projectId: z.string().min(1).describe("프로젝트 ID"),
        folderId: z.string().min(1).describe("업무 폴더 ID"),
        name: z.string().trim().min(1).max(80).describe("물리 테이블명 (예: orders)"),
        displayName: z.string().trim().max(80).nullable().optional().describe("논리 테이블 표시명 (예: 주문)"),
        secondaryName: z.string().trim().max(80).nullable().optional().describe("보조명"),
        description: z.string().max(1000).nullable().optional().describe("테이블 설명"),
        positionX: z.number().finite().optional().describe("캔버스 X 좌표 (생략 시 자동 배치)"),
        positionY: z.number().finite().optional().describe("캔버스 Y 좌표 (생략 시 자동 배치)"),
        columns: z.array(columnInputSchema).optional().describe("함께 생성할 초기 컬럼 목록"),
      },
    },
    async (args) => runTool(() => mcpCreateTable(principal, args)),
  );

  server.registerTool(
    "update_table",
    {
      title: "테이블 기본 정보 수정",
      description: "테이블의 물리명, 논리 표시명, 보조명, 설명을 수정합니다.",
      inputSchema: {
        projectId: z.string().min(1).describe("프로젝트 ID"),
        tableId: z.string().min(1).describe("테이블 ID"),
        name: z.string().trim().min(1).max(80).optional().describe("변경할 물리 테이블명"),
        displayName: z.string().trim().max(80).nullable().optional().describe("변경할 논리 표시명"),
        secondaryName: z.string().trim().max(80).nullable().optional().describe("변경할 보조명"),
        description: z.string().max(1000).nullable().optional().describe("변경할 테이블 설명"),
      },
    },
    async (args) => runTool(() => mcpUpdateTable(principal, args)),
  );

  server.registerTool(
    "delete_table",
    {
      title: "테이블 삭제",
      description: "테이블과 하위 컬럼·제약조건·연결된 관계를 삭제합니다.",
      inputSchema: {
        projectId: z.string().min(1).describe("프로젝트 ID"),
        tableId: z.string().min(1).describe("삭제할 테이블 ID"),
      },
      annotations: { destructiveHint: true },
    },
    async (args) => runTool(() => mcpDeleteTable(principal, args)),
  );

  server.registerTool(
    "upsert_columns",
    {
      title: "컬럼 추가 및 수정",
      description: "테이블에 컬럼을 추가하거나 기존 컬럼(columnId 또는 이름 일치)의 타입·길이·Not Null·기본값·설명·PK 여부를 수정합니다.",
      inputSchema: {
        projectId: z.string().min(1).describe("프로젝트 ID"),
        tableId: z.string().min(1).describe("대상 테이블 ID"),
        columns: z.array(columnInputSchema).min(1).describe("추가 또는 수정할 컬럼 배열"),
      },
    },
    async (args) => runTool(() => mcpUpsertColumns(principal, args)),
  );

  server.registerTool(
    "delete_column",
    {
      title: "컬럼 삭제",
      description: "테이블에서 컬럼과 해당 컬럼에 연결된 관계 및 포함 제약조건을 삭제합니다.",
      inputSchema: {
        projectId: z.string().min(1).describe("프로젝트 ID"),
        tableId: z.string().min(1).describe("테이블 ID"),
        columnId: z.string().min(1).describe("삭제할 컬럼 ID"),
      },
      annotations: { destructiveHint: true },
    },
    async (args) => runTool(() => mcpDeleteColumn(principal, args)),
  );

  server.registerTool(
    "save_constraint",
    {
      title: "제약조건 저장 (PK/UK/INDEX)",
      description: "테이블에 PRIMARY_KEY, UNIQUE, INDEX 제약조건을 생성하거나 수정합니다. 이름을 생략하면 프로젝트 네이밍 규칙으로 자동 생성됩니다.",
      inputSchema: {
        projectId: z.string().min(1).describe("프로젝트 ID"),
        tableId: z.string().min(1).describe("테이블 ID"),
        constraintId: z.string().min(1).optional().describe("기존 제약조건 수정 시 ID"),
        type: z.nativeEnum(TableConstraintType).describe("제약조건 유형 (PRIMARY_KEY, UNIQUE, INDEX)"),
        columnIds: z.array(z.string().min(1)).min(1).describe("포함할 컬럼 ID 순서 배열"),
        name: z.string().trim().max(120).nullable().optional().describe("수동 제약조건명 (생략 시 자동 생성)"),
      },
    },
    async (args) => runTool(() => mcpSaveConstraint(principal, args)),
  );

  server.registerTool(
    "delete_constraint",
    {
      title: "제약조건 삭제 (UK/INDEX)",
      description: "테이블의 UNIQUE 또는 INDEX 제약조건을 삭제합니다. (PRIMARY_KEY 직접 삭제는 차단됩니다.)",
      inputSchema: {
        projectId: z.string().min(1).describe("프로젝트 ID"),
        tableId: z.string().min(1).describe("테이블 ID"),
        constraintId: z.string().min(1).describe("삭제할 제약조건 ID"),
      },
      annotations: { destructiveHint: true },
    },
    async (args) => runTool(() => mcpDeleteConstraint(principal, args)),
  );

  server.registerTool(
    "create_relationship",
    {
      title: "테이블 관계 생성 (1:1, 1:N, N:M)",
      description:
        "같은 업무 ERD의 두 테이블 사이에 관계를 생성합니다. 1:1/1:N에서 foreignKeyColumnId를 생략하면 자식 테이블에 FK 컬럼을 자동 생성하며, MANY_TO_MANY는 조인 테이블과 복합 PK, 2개의 관계를 자동 생성합니다.",
      inputSchema: {
        projectId: z.string().min(1).describe("프로젝트 ID"),
        relationshipType: z.nativeEnum(RelationshipType).describe("관계 유형 (ONE_TO_ONE, MANY_TO_ONE, MANY_TO_MANY)"),
        referencedTableId: z.string().min(1).describe("부모(참조 대상) 테이블 ID"),
        referencedColumnId: z.string().min(1).optional().describe("부모 테이블 참조 컬럼 ID (생략 시 PK 자동 선택)"),
        foreignKeyTableId: z.string().min(1).describe("자식(외래키 보유) 테이블 ID (N:M에서는 두 번째 테이블 ID)"),
        foreignKeyColumnId: z.string().min(1).optional().describe("자식 테이블 FK 컬럼 ID (생략 시 자동 생성 또는 이름 매칭)"),
        autoCreateForeignKeyColumnName: z.string().trim().max(80).optional().describe("자동 생성할 FK 컬럼명"),
        joinTableName: z.string().trim().max(80).optional().describe("MANY_TO_MANY일 때 생성할 조인 테이블명"),
      },
    },
    async (args) => runTool(() => mcpCreateRelationship(principal, args)),
  );

  server.registerTool(
    "delete_relationship",
    {
      title: "관계 삭제",
      description: "ERD에서 기존 관계를 삭제합니다.",
      inputSchema: {
        projectId: z.string().min(1).describe("프로젝트 ID"),
        relationshipId: z.string().min(1).describe("삭제할 관계 ID"),
      },
      annotations: { destructiveHint: true },
    },
    async (args) => runTool(() => mcpDeleteRelationship(principal, args)),
  );

  server.registerTool(
    "arrange_diagram",
    {
      title: "ERD 테이블 자동 정렬",
      description: "업무 폴더 ERD의 모든 테이블 노드를 겹치지 않는 그리드 위치로 자동 정렬합니다.",
      inputSchema: {
        projectId: z.string().min(1).describe("프로젝트 ID"),
        folderId: z.string().min(1).describe("업무 폴더 ID"),
      },
    },
    async (args) => runTool(() => mcpArrangeDiagram(principal, args)),
  );

  server.registerTool(
    "import_ddl",
    {
      title: "SQL DDL 일괄 가져오기",
      description: "CREATE TABLE / ALTER TABLE SQL DDL 문장을 파싱해 새 업무 폴더와 테이블·컬럼·제약조건·관계를 한 번에 생성합니다.",
      inputSchema: {
        projectId: z.string().min(1).describe("프로젝트 ID"),
        folderName: z.string().trim().min(1).max(80).describe("새로 생성할 업무 폴더명"),
        ddlText: z.string().trim().min(1).describe("가져올 SQL DDL 전문"),
        description: z.string().max(500).nullable().optional().describe("업무 폴더 설명"),
      },
    },
    async (args) => runTool(() => mcpImportDdl(principal, args)),
  );

  return server;
}
