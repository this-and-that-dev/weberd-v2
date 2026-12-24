import { NextResponse, type NextRequest } from "next/server";
import { getApiUserId } from "@/server/auth/session";
import { deleteUserMcpApiKey, McpApiKeyError, revokeUserMcpApiKey } from "@/server/mcp/api-keys";

type RouteContext = {
  params: Promise<{ keyId: string }>;
};

export async function PATCH(request: NextRequest, context: RouteContext) {
  const userId = await getApiUserId(request);

  if (!userId) {
    return NextResponse.json({ message: "로그인이 필요합니다." }, { status: 401 });
  }

  const { keyId } = await context.params;

  try {
    const apiKey = await revokeUserMcpApiKey(userId, keyId);
    return NextResponse.json({ apiKey });
  } catch (error) {
    if (error instanceof McpApiKeyError) {
      return NextResponse.json({ message: error.message }, { status: error.statusCode });
    }

    console.error("[mcp-keys] 키 폐기 실패:", error);
    return NextResponse.json({ message: "MCP API 키를 폐기하지 못했습니다." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const userId = await getApiUserId(request);

  if (!userId) {
    return NextResponse.json({ message: "로그인이 필요합니다." }, { status: 401 });
  }

  const { keyId } = await context.params;

  try {
    await deleteUserMcpApiKey(userId, keyId);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (error instanceof McpApiKeyError) {
      return NextResponse.json({ message: error.message }, { status: error.statusCode });
    }

    console.error("[mcp-keys] 키 삭제 실패:", error);
    return NextResponse.json({ message: "MCP API 키를 삭제하지 못했습니다." }, { status: 500 });
  }
}
