import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { NextResponse, type NextRequest } from "next/server";
import { authenticateMcpApiKey, McpAuthError } from "@/server/mcp/api-keys";
import { createWebErdMcpServer } from "@/server/mcp/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function unauthorizedResponse(message: string) {
  return NextResponse.json(
    {
      jsonrpc: "2.0",
      error: {
        code: -32001,
        message,
      },
      id: null,
    },
    {
      status: 401,
      headers: {
        "WWW-Authenticate": 'Bearer realm="weberd-mcp"',
      },
    },
  );
}

/**
 * MCP Streamable HTTP POST 요청 처리기.
 * 모든 요청은 먼저 유효한 계정 MCP API 키로 인증되어야 하며, 키가 없거나 폐기·만료된 경우 즉시 401을 반환한다.
 */
export async function POST(request: NextRequest) {
  let principal;
  try {
    principal = await authenticateMcpApiKey(request.headers);
  } catch (error) {
    if (error instanceof McpAuthError) {
      return unauthorizedResponse(error.message);
    }

    console.error("[mcp] 인증 처리 오류:", error);
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        error: {
          code: -32603,
          message: "MCP 인증 확인 중 서버 오류가 발생했습니다.",
        },
        id: null,
      },
      { status: 500 },
    );
  }

  const server = createWebErdMcpServer(principal);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  try {
    await server.connect(transport);
    return await transport.handleRequest(request);
  } catch (error) {
    console.error("[mcp] 요청 처리 오류:", error);
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        error: {
          code: -32603,
          message: "MCP 요청 처리 중 서버 오류가 발생했습니다.",
        },
        id: null,
      },
      { status: 500 },
    );
  } finally {
    await Promise.allSettled([transport.close(), server.close()]);
  }
}

/**
 * Stateless Streamable HTTP 서버이므로 독립 SSE 스트림(GET) 및 세션 종료(DELETE) 요청에도
 * 반드시 API 키 인증을 먼저 수행한 뒤 405 Method Not Allowed를 반환한다.
 */
async function handleUnsupportedStatelessMethod(request: NextRequest) {
  try {
    await authenticateMcpApiKey(request.headers);
  } catch (error) {
    if (error instanceof McpAuthError) {
      return unauthorizedResponse(error.message);
    }
    return unauthorizedResponse("유효한 MCP API 키가 필요합니다.");
  }

  return NextResponse.json(
    {
      jsonrpc: "2.0",
      error: {
        code: -32000,
        message: "Stateless MCP 엔드포인트는 POST 요청만 지원합니다.",
      },
      id: null,
    },
    {
      status: 405,
      headers: {
        Allow: "POST",
      },
    },
  );
}

export async function GET(request: NextRequest) {
  return handleUnsupportedStatelessMethod(request);
}

export async function DELETE(request: NextRequest) {
  return handleUnsupportedStatelessMethod(request);
}
