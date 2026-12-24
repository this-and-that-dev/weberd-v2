import { NextResponse, type NextRequest } from "next/server";
import { getApiUserId } from "@/server/auth/session";
import { createUserMcpApiKey, listUserMcpApiKeys, McpApiKeyError } from "@/server/mcp/api-keys";

export async function GET(request: NextRequest) {
  const userId = await getApiUserId(request);

  if (!userId) {
    return NextResponse.json({ message: "로그인이 필요합니다." }, { status: 401 });
  }

  try {
    const items = await listUserMcpApiKeys(userId);
    return NextResponse.json({ items });
  } catch (error) {
    console.error("[mcp-keys] 목록 조회 실패:", error);
    return NextResponse.json({ message: "MCP 키 목록을 불러오지 못했습니다." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const userId = await getApiUserId(request);

  if (!userId) {
    return NextResponse.json({ message: "로그인이 필요합니다." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "올바른 JSON 요청 본문이 아닙니다." }, { status: 400 });
  }

  try {
    const result = await createUserMcpApiKey(userId, body);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof McpApiKeyError) {
      return NextResponse.json({ message: error.message }, { status: error.statusCode });
    }

    console.error("[mcp-keys] 키 발급 실패:", error);
    return NextResponse.json({ message: "MCP API 키를 발급하지 못했습니다." }, { status: 500 });
  }
}
