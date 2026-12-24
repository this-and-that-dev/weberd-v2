import { McpApiKeyScope } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import {
  computeMcpKeyExpiresAt,
  extractMcpApiKeyFromHeaders,
  generateMcpApiKey,
  hashMcpApiKey,
  isMcpApiKeyFormatValid,
  MCP_MAX_ACTIVE_KEYS_PER_USER,
  resolveMcpApiKeyStatus,
  verifyMcpApiKeyHash,
  type McpApiKeyStatus,
} from "@/lib/mcp/api-key";

const LAST_USED_UPDATE_INTERVAL_MS = 60_000;

export class McpApiKeyError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "McpApiKeyError";
    this.statusCode = statusCode;
  }
}

export class McpAuthError extends Error {
  statusCode: number;

  constructor(message = "유효한 MCP API 키가 필요합니다.", statusCode = 401) {
    super(message);
    this.name = "McpAuthError";
    this.statusCode = statusCode;
  }
}

export const createMcpApiKeySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "키 이름을 입력하세요.")
    .max(60, "키 이름은 60자 이하로 입력하세요."),
  scope: z.nativeEnum(McpApiKeyScope).default(McpApiKeyScope.READ_WRITE),
  expiryOption: z.enum(["30d", "90d", "365d", "never"]).default("90d"),
});

export type McpApiKeySummary = {
  id: string;
  name: string;
  keyPrefix: string;
  scope: McpApiKeyScope;
  status: McpApiKeyStatus;
  expiresAt: string | null;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
};

export type AuthenticatedMcpPrincipal = {
  keyId: string;
  keyName: string;
  scope: McpApiKeyScope;
  userId: string;
  userLoginId: string;
  userName: string;
};

function toMcpApiKeySummary(
  row: {
    id: string;
    name: string;
    keyPrefix: string;
    scope: McpApiKeyScope;
    expiresAt: Date | null;
    lastUsedAt: Date | null;
    revokedAt: Date | null;
    createdAt: Date;
  },
  now = new Date(),
): McpApiKeySummary {
  return {
    id: row.id,
    name: row.name,
    keyPrefix: row.keyPrefix,
    scope: row.scope,
    status: resolveMcpApiKeyStatus(row, now),
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    lastUsedAt: row.lastUsedAt ? row.lastUsedAt.toISOString() : null,
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listUserMcpApiKeys(userId: string): Promise<McpApiKeySummary[]> {
  const rows = await prisma.mcpApiKey.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }],
    select: {
      id: true,
      name: true,
      keyPrefix: true,
      scope: true,
      expiresAt: true,
      lastUsedAt: true,
      revokedAt: true,
      createdAt: true,
    },
  });

  const now = new Date();
  return rows.map((row) => toMcpApiKeySummary(row, now));
}

export async function createUserMcpApiKey(
  userId: string,
  rawInput: unknown,
): Promise<{ apiKey: McpApiKeySummary; plainKey: string }> {
  const parsed = createMcpApiKeySchema.safeParse(rawInput);

  if (!parsed.success) {
    throw new McpApiKeyError(parsed.error.issues[0]?.message ?? "입력값을 확인하세요.", 400);
  }

  const now = new Date();
  const activeKeyCount = await prisma.mcpApiKey.count({
    where: {
      userId,
      revokedAt: null,
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
  });

  if (activeKeyCount >= MCP_MAX_ACTIVE_KEYS_PER_USER) {
    throw new McpApiKeyError(
      `활성 MCP API 키는 계정당 최대 ${MCP_MAX_ACTIVE_KEYS_PER_USER}개까지 발급할 수 있습니다. 사용하지 않는 키를 폐기하거나 삭제해 주세요.`,
      400,
    );
  }

  const generated = generateMcpApiKey();
  const expiresAt = computeMcpKeyExpiresAt(parsed.data.expiryOption, now);

  const created = await prisma.mcpApiKey.create({
    data: {
      userId,
      name: parsed.data.name,
      keyPrefix: generated.keyPrefix,
      keyHash: generated.keyHash,
      scope: parsed.data.scope,
      expiresAt,
    },
    select: {
      id: true,
      name: true,
      keyPrefix: true,
      scope: true,
      expiresAt: true,
      lastUsedAt: true,
      revokedAt: true,
      createdAt: true,
    },
  });

  return {
    apiKey: toMcpApiKeySummary(created, now),
    plainKey: generated.plainKey,
  };
}

export async function revokeUserMcpApiKey(userId: string, keyId: string): Promise<McpApiKeySummary> {
  const existing = await prisma.mcpApiKey.findFirst({
    where: {
      id: keyId,
      userId,
    },
    select: {
      id: true,
      revokedAt: true,
    },
  });

  if (!existing) {
    throw new McpApiKeyError("해당 MCP API 키를 찾을 수 없습니다.", 404);
  }

  const now = new Date();
  const updated = await prisma.mcpApiKey.update({
    where: { id: existing.id },
    data: {
      revokedAt: existing.revokedAt ?? now,
    },
    select: {
      id: true,
      name: true,
      keyPrefix: true,
      scope: true,
      expiresAt: true,
      lastUsedAt: true,
      revokedAt: true,
      createdAt: true,
    },
  });

  return toMcpApiKeySummary(updated, now);
}

export async function deleteUserMcpApiKey(userId: string, keyId: string): Promise<void> {
  const deleted = await prisma.mcpApiKey.deleteMany({
    where: {
      id: keyId,
      userId,
    },
  });

  if (deleted.count === 0) {
    throw new McpApiKeyError("해당 MCP API 키를 찾을 수 없습니다.", 404);
  }
}

/**
 * MCP HTTP 요청 헤더에서 API 키를 검증하고 키 소유자 정보를 반환한다.
 * 키가 없거나 폐기·만료된 경우 401 오류를 던져 MCP 연결 자체를 차단한다.
 */
export async function authenticateMcpApiKey(headers: Headers): Promise<AuthenticatedMcpPrincipal> {
  const plainKey = extractMcpApiKeyFromHeaders(headers);

  if (!plainKey) {
    throw new McpAuthError("MCP API 키가 필요합니다. Authorization: Bearer <API_KEY> 헤더를 포함해 주세요.", 401);
  }

  if (!isMcpApiKeyFormatValid(plainKey)) {
    throw new McpAuthError("유효하지 않은 MCP API 키입니다.", 401);
  }

  const keyHash = hashMcpApiKey(plainKey);
  const record = await prisma.mcpApiKey.findUnique({
    where: { keyHash },
    select: {
      id: true,
      name: true,
      keyHash: true,
      scope: true,
      expiresAt: true,
      revokedAt: true,
      lastUsedAt: true,
      user: {
        select: {
          id: true,
          loginId: true,
          name: true,
        },
      },
    },
  });

  if (!record || !verifyMcpApiKeyHash(plainKey, record.keyHash)) {
    throw new McpAuthError("유효하지 않은 MCP API 키입니다.", 401);
  }

  const now = new Date();
  const status = resolveMcpApiKeyStatus(record, now);

  if (status === "REVOKED") {
    throw new McpAuthError("폐기된 MCP API 키입니다. 새 키를 발급해 연결해 주세요.", 401);
  }

  if (status === "EXPIRED") {
    throw new McpAuthError("만료된 MCP API 키입니다. 새 키를 발급해 연결해 주세요.", 401);
  }

  // 마지막 사용 시각 갱신은 1분 이내 중복 쓰기를 줄여 동시 호출 시 DB 부하를 완화한다.
  if (!record.lastUsedAt || now.getTime() - record.lastUsedAt.getTime() >= LAST_USED_UPDATE_INTERVAL_MS) {
    void prisma.mcpApiKey
      .update({
        where: { id: record.id },
        data: { lastUsedAt: now },
      })
      .catch(() => {
        // 사용 시각 갱신 실패가 실제 MCP 요청 처리를 막지 않도록 무시한다.
      });
  }

  return {
    keyId: record.id,
    keyName: record.name,
    scope: record.scope,
    userId: record.user.id,
    userLoginId: record.user.loginId,
    userName: record.user.name,
  };
}
