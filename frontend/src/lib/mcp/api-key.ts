import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const MCP_API_KEY_PREFIX = "werd_mcp_";
export const MCP_MAX_ACTIVE_KEYS_PER_USER = 20;

export type McpApiKeyScopeValue = "READ_ONLY" | "READ_WRITE";
export type McpApiKeyStatus = "ACTIVE" | "EXPIRED" | "REVOKED";
export type McpKeyExpiryOption = "30d" | "90d" | "365d" | "never";

export type GeneratedMcpApiKey = {
  plainKey: string;
  keyPrefix: string;
  keyHash: string;
};

/**
 * 암호학적으로 안전한 난수로 계정용 MCP API 키 원문, 마스킹 프리픽스, SHA-256 해시를 생성한다.
 * 키 원문은 DB에 저장하지 않고 발급 응답에서만 1회 노출하기 위해 해시와 프리픽스를 분리한다.
 */
export function generateMcpApiKey(): GeneratedMcpApiKey {
  const randomSecret = randomBytes(32).toString("base64url");
  const plainKey = `${MCP_API_KEY_PREFIX}${randomSecret}`;
  const keyPrefix = `${plainKey.slice(0, MCP_API_KEY_PREFIX.length + 8)}...`;
  const keyHash = hashMcpApiKey(plainKey);

  return {
    plainKey,
    keyPrefix,
    keyHash,
  };
}

/**
 * 평문 MCP API 키를 조회용 SHA-256 16진수 문자열로 변환한다.
 * 고엔트로피 256비트 난수 키이므로 별도 솔트 없이도 역산이 불가능하며, 인덱스 기반 빠른 조회가 가능하다.
 */
export function hashMcpApiKey(plainKey: string): string {
  return createHash("sha256").update(plainKey.trim(), "utf8").digest("hex");
}

/**
 * 저장된 해시와 입력 키 해시를 상수 시간 비교해 타이밍 공격을 방지한다.
 */
export function verifyMcpApiKeyHash(plainKey: string, storedHash: string): boolean {
  const candidateHash = hashMcpApiKey(plainKey);
  const candidateBuffer = Buffer.from(candidateHash, "hex");
  const storedBuffer = Buffer.from(storedHash, "hex");

  if (candidateBuffer.length === 0 || candidateBuffer.length !== storedBuffer.length) {
    return false;
  }

  return timingSafeEqual(candidateBuffer, storedBuffer);
}

/**
 * 요청 헤더에서 MCP API 키 원문을 추출한다.
 * 표준 `Authorization: Bearer <key>`를 우선하고, 클라이언트 호환을 위해 `X-API-Key` 헤더도 지원한다.
 */
export function extractMcpApiKeyFromHeaders(headers: Headers): string | null {
  const authorization = headers.get("authorization")?.trim();
  if (authorization) {
    const bearerMatch = /^Bearer\s+(.+)$/i.exec(authorization);
    const token = bearerMatch?.[1]?.trim();
    if (token) {
      return token;
    }
  }

  const xApiKey = headers.get("x-api-key")?.trim();
  if (xApiKey) {
    return xApiKey;
  }

  return null;
}

/**
 * 키 원문의 기본 접두사와 길이를 확인해 명백히 잘못된 토큰의 불필요한 DB 조회를 차단한다.
 */
export function isMcpApiKeyFormatValid(plainKey: string): boolean {
  const trimmed = plainKey.trim();
  return trimmed.startsWith(MCP_API_KEY_PREFIX) && trimmed.length >= MCP_API_KEY_PREFIX.length + 24;
}

/**
 * 폐기 여부와 만료 시각을 기준으로 현재 키 상태를 계산한다.
 */
export function resolveMcpApiKeyStatus(
  record: { revokedAt: Date | string | null; expiresAt: Date | string | null },
  now = new Date(),
): McpApiKeyStatus {
  if (record.revokedAt) {
    return "REVOKED";
  }

  if (record.expiresAt) {
    const expiresAtDate = record.expiresAt instanceof Date ? record.expiresAt : new Date(record.expiresAt);
    if (!Number.isNaN(expiresAtDate.getTime()) && expiresAtDate.getTime() <= now.getTime()) {
      return "EXPIRED";
    }
  }

  return "ACTIVE";
}

/**
 * 만료 기간 프리셋 값을 실제 만료 일시로 변환한다.
 */
export function computeMcpKeyExpiresAt(option: McpKeyExpiryOption, now = new Date()): Date | null {
  const daysByOption: Record<Exclude<McpKeyExpiryOption, "never">, number> = {
    "30d": 30,
    "90d": 90,
    "365d": 365,
  };

  if (option === "never") {
    return null;
  }

  const days = daysByOption[option];
  return new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
}

/**
 * 주어진 키 권한이 쓰기 작업을 허용하는지 판단한다.
 */
export function canMcpScopeWrite(scope: McpApiKeyScopeValue): boolean {
  return scope === "READ_WRITE";
}
