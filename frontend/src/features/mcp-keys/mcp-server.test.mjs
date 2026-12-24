import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  canMcpScopeWrite,
  computeMcpKeyExpiresAt,
  extractMcpApiKeyFromHeaders,
  generateMcpApiKey,
  hashMcpApiKey,
  isMcpApiKeyFormatValid,
  MCP_API_KEY_PREFIX,
  resolveMcpApiKeyStatus,
  verifyMcpApiKeyHash,
} from "../../lib/mcp/api-key.ts";
import { buildMcpClientConfigSnippet, buildMcpEndpointUrl } from "../../lib/mcp/client-config.ts";

test("MCP API 키 생성은 접두사, 마스킹 프리픽스, 검증 가능한 해시를 만든다", () => {
  const generated = generateMcpApiKey();

  assert.equal(generated.plainKey.startsWith(MCP_API_KEY_PREFIX), true);
  assert.equal(isMcpApiKeyFormatValid(generated.plainKey), true);
  assert.equal(generated.keyPrefix.startsWith(MCP_API_KEY_PREFIX), true);
  assert.equal(generated.keyPrefix.endsWith("..."), true);
  assert.notEqual(generated.keyPrefix, generated.plainKey);
  assert.equal(generated.keyHash, hashMcpApiKey(generated.plainKey));
  assert.equal(verifyMcpApiKeyHash(generated.plainKey, generated.keyHash), true);
  assert.equal(verifyMcpApiKeyHash(`${generated.plainKey}x`, generated.keyHash), false);
});

test("MCP 요청 헤더에서 Authorization Bearer와 X-API-Key를 추출한다", () => {
  const bearerHeaders = new Headers({ Authorization: "Bearer werd_mcp_abcdefghijklmnopqrstuvwxyz1234" });
  assert.equal(extractMcpApiKeyFromHeaders(bearerHeaders), "werd_mcp_abcdefghijklmnopqrstuvwxyz1234");

  const xApiKeyHeaders = new Headers({ "x-api-key": "werd_mcp_abcdefghijklmnopqrstuvwxyz5678" });
  assert.equal(extractMcpApiKeyFromHeaders(xApiKeyHeaders), "werd_mcp_abcdefghijklmnopqrstuvwxyz5678");

  const emptyHeaders = new Headers();
  assert.equal(extractMcpApiKeyFromHeaders(emptyHeaders), null);
  assert.equal(isMcpApiKeyFormatValid("invalid_token"), false);
});

test("MCP 키 상태(ACTIVE, EXPIRED, REVOKED), 만료 시각, 쓰기 권한을 정확히 판별한다", () => {
  const now = new Date("2026-06-09T00:00:00.000Z");

  assert.equal(resolveMcpApiKeyStatus({ revokedAt: null, expiresAt: null }, now), "ACTIVE");
  assert.equal(
    resolveMcpApiKeyStatus({ revokedAt: null, expiresAt: new Date("2026-07-09T00:00:00.000Z") }, now),
    "ACTIVE",
  );
  assert.equal(
    resolveMcpApiKeyStatus({ revokedAt: null, expiresAt: new Date("2026-06-08T23:59:59.000Z") }, now),
    "EXPIRED",
  );
  assert.equal(
    resolveMcpApiKeyStatus({ revokedAt: new Date("2026-06-01T00:00:00.000Z"), expiresAt: null }, now),
    "REVOKED",
  );

  assert.equal(computeMcpKeyExpiresAt("never", now), null);
  const after30Days = computeMcpKeyExpiresAt("30d", now);
  assert.equal(after30Days?.toISOString(), "2026-07-09T00:00:00.000Z");

  assert.equal(canMcpScopeWrite("READ_ONLY"), false);
  assert.equal(canMcpScopeWrite("READ_WRITE"), true);
});

test("Claude Code, Gemini CLI, Claude Desktop 연결 설정 JSON 스니펫을 생성한다", () => {
  const endpoint = buildMcpEndpointUrl("https://weberd.example.com/");
  assert.equal(endpoint, "https://weberd.example.com/api/mcp");

  const claudeCode = JSON.parse(buildMcpClientConfigSnippet("claude-code", endpoint, "werd_mcp_sample_key"));
  assert.equal(claudeCode.mcpServers.weberd.type, "http");
  assert.equal(claudeCode.mcpServers.weberd.url, endpoint);
  assert.equal(claudeCode.mcpServers.weberd.headers.Authorization, "Bearer werd_mcp_sample_key");

  const geminiCli = JSON.parse(buildMcpClientConfigSnippet("gemini-cli", endpoint, "werd_mcp_sample_key"));
  assert.equal(geminiCli.mcpServers.weberd.httpUrl, endpoint);
  assert.equal(geminiCli.mcpServers.weberd.headers.Authorization, "Bearer werd_mcp_sample_key");

  const claudeDesktop = JSON.parse(buildMcpClientConfigSnippet("claude-desktop", endpoint, "werd_mcp_sample_key"));
  assert.equal(claudeDesktop.mcpServers.weberd.command, "npx");
  assert.equal(claudeDesktop.mcpServers.weberd.args.includes(endpoint), true);
  assert.equal(claudeDesktop.mcpServers.weberd.args.includes("Authorization:Bearer werd_mcp_sample_key"), true);
});

test("MCP 서버 라우트와 도메인 규칙이 인증·권한·편집잠금·변경이력 기준을 충족한다", () => {
  const mcpRouteSource = readFileSync(new URL("../../app/api/mcp/route.ts", import.meta.url), "utf8");
  const mcpServerSource = readFileSync(new URL("../../server/mcp/server.ts", import.meta.url), "utf8");
  const mcpGuardsSource = readFileSync(new URL("../../server/mcp/guards.ts", import.meta.url), "utf8");
  const appShellSource = readFileSync(new URL("../../components/layout/app-shell.tsx", import.meta.url), "utf8");
  const mcpKeysPageSource = readFileSync(new URL("../../app/mcp-keys/page.tsx", import.meta.url), "utf8");

  // 1. 모든 MCP 요청은 인증 실패 시 401 반환
  assert.equal(mcpRouteSource.includes("authenticateMcpApiKey"), true);
  assert.equal(mcpRouteSource.includes("status: 401"), true);

  // 2. 프로젝트 삭제 및 업무 폴더 삭제 도구는 노출하지 않음
  assert.equal(mcpServerSource.includes('"delete_project"'), false);
  assert.equal(mcpServerSource.includes('"delete_folder"'), false);
  assert.equal(mcpServerSource.includes('"list_projects"'), true);
  assert.equal(mcpServerSource.includes('"create_table"'), true);
  assert.equal(mcpServerSource.includes('"import_ddl"'), true);

  // 3. 다른 사용자 편집 잠금 차단, 본인 허용, [MCP] 변경 이력 접두사
  assert.equal(mcpGuardsSource.includes("assertNoOtherUserFolderEditLock"), true);
  assert.equal(mcpGuardsSource.includes("lock.userId !== viewerUserId"), true);
  assert.equal(mcpGuardsSource.includes("[MCP]"), true);

  // 4. /mcp-keys 인증 페이지 및 헤더 사용자 메뉴 진입점
  assert.equal(mcpKeysPageSource.includes('requireUser("/mcp-keys")'), true);
  assert.equal(appShellSource.includes('href="/mcp-keys"'), true);
  assert.equal(appShellSource.includes("MCP 키 관리"), true);
});
