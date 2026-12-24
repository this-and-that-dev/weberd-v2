import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import {
  isSafePrivateArtifactPath,
  runExpiredQaArtifactCleanup,
} from "@/features/qa-results/qa-results-policy.mjs";
import { prisma } from "@/lib/db/prisma";

/**
 * QA 증거 자료는 공개 정적 경로(public) 밖에 보관해 권한 검사를 거치는 API로만 접근하게 한다.
 */
export const QA_ARTIFACT_DIR = process.env.QA_ARTIFACT_DIR || path.join(process.cwd(), ".uploads", "qa-artifacts");

export function resolvePrivateQaArtifactPath(relativeFilePath: string) {
  if (!isSafePrivateArtifactPath(relativeFilePath)) {
    throw new Error("증거 자료 경로가 올바르지 않습니다.");
  }

  const rootDir = path.resolve(QA_ARTIFACT_DIR);
  const absolutePath = path.resolve(rootDir, relativeFilePath);

  if (absolutePath !== rootDir && !absolutePath.startsWith(`${rootDir}${path.sep}`)) {
    throw new Error("증거 자료 경로가 허용된 저장소 범위를 벗어났습니다.");
  }

  return absolutePath;
}

export async function readQaArtifactFile(relativeFilePath: string) {
  const absolutePath = resolvePrivateQaArtifactPath(relativeFilePath);
  return readFile(absolutePath);
}

export async function deleteQaArtifactFile(relativeFilePath: string) {
  const absolutePath = resolvePrivateQaArtifactPath(relativeFilePath);
  await rm(absolutePath, { force: false });
}

export function isQaArtifactFileNotFound(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}

/**
 * 보관 기간(expiresAt)이 지난 QA 증거 자료 파일을 삭제하고 메타데이터에 삭제 시각/사유를 기록한다.
 */
export async function cleanupExpiredQaArtifactsInDb(now = new Date()) {
  return runExpiredQaArtifactCleanup({
    deleteFile: async (filePath) => {
      try {
        await deleteQaArtifactFile(filePath);
      } catch (error) {
        // 이미 디스크에서 제거된 파일은 정리 완료로 간주하되, 권한 오류 등 실제 실패는 전파한다.
        if (!isQaArtifactFileNotFound(error)) {
          throw error;
        }
      }
    },
    findExpiredArtifacts: async (currentTime) =>
      prisma.qaArtifact.findMany({
        where: {
          deletedAt: null,
          expiresAt: {
            lte: currentTime,
          },
        },
        select: {
          filePath: true,
          id: true,
        },
      }),
    markArtifactDeleted: async (artifactId, { deleteReason, deletedAt }) => {
      await prisma.qaArtifact.update({
        where: {
          id: artifactId,
        },
        data: {
          deleteReason,
          deletedAt,
        },
      });
    },
    now,
  });
}
