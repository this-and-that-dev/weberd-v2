export type McpClientSnippetKind = "claude-code" | "claude-desktop" | "gemini-cli";

const PLACEHOLDER_API_KEY = "<발급받은_MCP_API_키>";

/**
 * 기준 origin으로부터 원격 MCP 서버의 Streamable HTTP 엔드포인트 URL을 조합한다.
 */
export function buildMcpEndpointUrl(origin: string): string {
  const trimmed = origin.trim().replace(/\/+$/, "");
  return trimmed ? `${trimmed}/api/mcp` : "/api/mcp";
}

/**
 * Claude Code / Claude Desktop / Gemini CLI 등 주요 LLM 클라이언트용 MCP 연결 설정 스니펫을 생성한다.
 * 발급 직후에는 원문 키를 자동으로 채워 복사 편의성을 높이고, 평소에는 안내용 플레이스홀더를 사용한다.
 */
export function buildMcpClientConfigSnippet(
  kind: McpClientSnippetKind,
  endpointUrl: string,
  apiKey?: string | null,
): string {
  const token = apiKey?.trim() || PLACEHOLDER_API_KEY;

  if (kind === "claude-code") {
    return JSON.stringify(
      {
        mcpServers: {
          weberd: {
            type: "http",
            url: endpointUrl,
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        },
      },
      null,
      2,
    );
  }

  if (kind === "gemini-cli") {
    return JSON.stringify(
      {
        mcpServers: {
          weberd: {
            httpUrl: endpointUrl,
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        },
      },
      null,
      2,
    );
  }

  // Claude Desktop 등 로컬 stdio 브릿지가 필요한 환경을 위한 mcp-remote 설정 예시
  return JSON.stringify(
    {
      mcpServers: {
        weberd: {
          command: "npx",
          args: [
            "-y",
            "mcp-remote",
            endpointUrl,
            "--header",
            `Authorization:Bearer ${token}`,
          ],
        },
      },
    },
    null,
    2,
  );
}
