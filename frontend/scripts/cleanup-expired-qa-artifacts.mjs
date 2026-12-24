import { rm } from "node:fs/promises";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import {
  isSafePrivateArtifactPath,
  runExpiredQaArtifactCleanup,
} from "../src/features/qa-results/qa-results-policy.mjs";

const artifactDir = process.env.QA_ARTIFACT_DIR || path.join(process.cwd(), ".uploads", "qa-artifacts");

/**
 * 보관 기간(expiresAt)이 지난 QA 증거 자료를 정리하는 배치 스크립트.
 * 파일 삭제에 성공한 경우에만 deletedAt과 deleteReason을 갱신한다.
 */
async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL 환경 변수가 필요합니다.");
  }

  const adapter = new PrismaPg({ connectionString: databaseUrl });
  const prisma = new PrismaClient({ adapter });

  try {
    const summary = await runExpiredQaArtifactCleanup({
      deleteFile: async (relativePath) => {
        if (!isSafePrivateArtifactPath(relativePath)) {
          throw new Error(`허용되지 않은 경로입니다: ${relativePath}`);
        }
        const rootDir = path.resolve(artifactDir);
        const absolutePath = path.resolve(rootDir, relativePath);
        if (absolutePath !== rootDir && !absolutePath.startsWith(`${rootDir}${path.sep}`)) {
          throw new Error(`저장소 범위를 벗어난 경로입니다: ${relativePath}`);
        }
        try {
          await rm(absolutePath, { force: false });
        } catch (error) {
          if (typeof error !== "object" || error === null || !("code" in error) || error.code !== "ENOENT") {
            throw error;
          }
        }
      },
      findExpiredArtifacts: async (now) =>
        prisma.qaArtifact.findMany({
          where: {
            deletedAt: null,
            expiresAt: { lte: now },
          },
          select: {
            filePath: true,
            id: true,
          },
        }),
      markArtifactDeleted: async (id, data) => {
        await prisma.qaArtifact.update({
          where: { id },
          data,
        });
      },
    });

    console.log(
      `[qa-artifacts:cleanup] 검사 ${summary.scannedCount}건 / 삭제 ${summary.deletedCount}건 / 실패 ${summary.failed.length}건`,
    );

    if (summary.failed.length > 0) {
      console.error("[qa-artifacts:cleanup] 삭제 실패 항목:", summary.failed);
      process.exitCode = 1;
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("[qa-artifacts:cleanup] 실행 실패:", error);
  process.exit(1);
});
