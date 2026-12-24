import type {
  QaArtifactCaptureScope,
  QaArtifactType,
  QaFinalDecision,
  QaIssueSeverity,
  QaRunSource,
  QaRunStatus,
} from "@prisma/client";

export const QA_RUN_SOURCES: readonly QaRunSource[];
export const QA_RUN_STATUSES: readonly QaRunStatus[];
export const QA_FINAL_DECISIONS: readonly QaFinalDecision[];
export const QA_ISSUE_SEVERITIES: readonly QaIssueSeverity[];
export const QA_ARTIFACT_TYPES: readonly QaArtifactType[];
export const QA_ARTIFACT_CAPTURE_SCOPES: readonly QaArtifactCaptureScope[];

export const QA_ARTIFACT_RETENTION_DAYS: number;
export const QA_ARTIFACT_EXPIRED_DELETE_REASON: string;

export type QaUnitTestCandidate = {
  note?: string;
  title: string;
};

export type NormalizedQaArtifactInput = {
  captureScope: QaArtifactCaptureScope;
  expiresAt: Date;
  filePath: string;
  fileSizeBytes: number;
  metadata: unknown;
  mimeType: string;
  title: string;
  type: QaArtifactType;
};

export type NormalizedQaIssueInput = {
  actualResult: string | null;
  artifacts: NormalizedQaArtifactInput[];
  consoleErrorSummary: string | null;
  expectedResult: string | null;
  isE2eTestCandidate: boolean;
  isIntegrationTestCandidate: boolean;
  needsUnitTest: boolean;
  networkErrorSummary: string | null;
  reproductionSteps: string | null;
  severity: QaIssueSeverity;
  targetArea: string | null;
  testIdentifier: string | null;
  title: string;
};

export type NormalizedQaRunInput = {
  artifacts: NormalizedQaArtifactInput[];
  createdBy: string | null;
  failedCount: number;
  finalDecision: QaFinalDecision;
  issueCount: number;
  issues: NormalizedQaIssueInput[];
  passedCount: number;
  scopeDocumentCommitHash: string | null;
  scopeDocumentContentHash: string | null;
  scopeDocumentPath: string | null;
  skippedCount: number;
  source: QaRunSource;
  sourceRef: string | null;
  status: QaRunStatus;
  summary: string | null;
  target: string;
  totalCount: number;
  unitTestCandidates: QaUnitTestCandidate[];
};

export function maskQaSensitiveText(value: string | null | undefined): string | null;
export function maskQaMetadata(value: unknown): unknown;
export function isSafePrivateArtifactPath(filePath: string): boolean;
export function calculateQaArtifactExpiresAt(baseDate?: Date | string, retentionDays?: number): Date;
export function resolveQaRunSource(input: {
  channelSource?: QaRunSource | null;
  requestedSource?: unknown;
}): { ok: true; source: QaRunSource } | { error: string; ok: false };
export function validateQaArtifactInput(
  artifact: unknown,
  baseDate?: Date,
): { ok: true; value: NormalizedQaArtifactInput } | { error: string; ok: false };
export function validateQaRunPayload(
  payload: unknown,
  options?: { channelSource?: QaRunSource | null; now?: Date },
): { ok: true; value: NormalizedQaRunInput } | { error: string; ok: false };
export function sortQaIssues<
  T extends { createdAt?: Date | string; severity: QaIssueSeverity; testIdentifier?: string | null },
>(issues: T[]): T[];
export function hasSufficientIssueEvidence(issue: {
  actualResult?: string | null;
  expectedResult?: string | null;
  reproductionSteps?: string | null;
}): boolean;
export function runExpiredQaArtifactCleanup(input: {
  deleteFile: (filePath: string) => Promise<void>;
  deleteReason?: string;
  findExpiredArtifacts: (now: Date) => Promise<Array<{ filePath: string; id: string }>>;
  markArtifactDeleted: (id: string, data: { deleteReason: string; deletedAt: Date }) => Promise<void>;
  now?: Date;
}): Promise<{
  deletedCount: number;
  deletedIds: string[];
  failed: Array<{ error: string; id: string }>;
  scannedCount: number;
}>;
