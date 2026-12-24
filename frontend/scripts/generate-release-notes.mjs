import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { buildReleaseFromCommits } from "../src/features/release-notes/release-notes-format.mjs";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const frontendRoot = resolve(scriptDir, "..");

export function parseGenerateReleaseArgs(args) {
  const options = {
    feedbackSince: null,
    from: null,
    output: "src/data/releases/releases.json",
    to: "HEAD",
    version: null,
  };

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];

    if (arg === "--version") {
      options.version = readArgValue(args, index, arg);
      index += 1;
    } else if (arg === "--from") {
      options.from = readArgValue(args, index, arg);
      index += 1;
    } else if (arg === "--to") {
      options.to = readArgValue(args, index, arg);
      index += 1;
    } else if (arg === "--output") {
      options.output = readArgValue(args, index, arg);
      index += 1;
    } else if (arg === "--feedback-since") {
      options.feedbackSince = readArgValue(args, index, arg);
      index += 1;
    } else {
      throw new Error(`알 수 없는 릴리즈 노트 옵션입니다: ${arg}`);
    }
  }

  return options;
}

export async function generateReleaseNotes({
  branchName = null,
  commits,
  feedbackItems = [],
  outputPath,
  releasedAt,
  version,
  commitRange,
}) {
  const release = {
    ...buildReleaseFromCommits({
      branchName,
      commits,
      feedbackItems,
      releasedAt,
      version,
    }),
    commitRange,
  };
  const existingData = readExistingReleaseData(outputPath);
  const nextData = {
    ...existingData,
    releases: [
      release,
      ...existingData.releases.filter((existingRelease) => existingRelease.version !== version),
    ],
  };

  mkdirSync(dirname(outputPath), { recursive: true });
  writeReleaseDataAtomically(outputPath, `${JSON.stringify(nextData, null, 2)}\n`);

  return release;
}

export async function readResolvedFeedbackFallback(loader) {
  try {
    return await loader();
  } catch (error) {
    if (!isRecoverableFeedbackLookupError(error)) {
      throw error;
    }

    console.warn(
      `릴리즈 노트 제보 조회를 건너뜁니다: ${error instanceof Error ? error.message : String(error)}`,
    );
    return [];
  }
}

export function parseFeedbackSince(value) {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`--feedback-since 옵션은 유효한 날짜여야 합니다: ${value}`);
  }

  return parsed;
}

export async function loadResolvedFeedbackSince(since, createClientContext = createPrismaClientContext) {
  const { FeedbackStatus, FeedbackType, prisma } = await createClientContext();

  try {
    const rows = await prisma.feedback.findMany({
      where: {
        status: FeedbackStatus.RESOLVED,
        type: {
          in: [FeedbackType.BUG, FeedbackType.FEATURE_REQUEST],
        },
        resolvedAt: since
          ? {
              gt: since,
            }
          : {
              not: null,
            },
      },
      select: {
        id: true,
        title: true,
        type: true,
        status: true,
        routeLabel: true,
        resolvedAt: true,
      },
      orderBy: {
        resolvedAt: "desc",
      },
      take: 100,
    });

    return rows.map((row) => ({
      ...row,
      resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
    }));
  } finally {
    await prisma.$disconnect();
  }
}

export function readGitCommits({ from, to }) {
  const range = from ? `${from}..${to}` : to;
  const output = execFileSync("git", ["log", "--format=%s", range], {
    cwd: frontendRoot,
    encoding: "utf8",
  });

  return output
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export function resolveCommitRange({
  execGit = null,
  from,
  outputPath = null,
  to,
}) {
  if (from) {
    return { from, to };
  }

  const existingReleasePath = outputPath ? resolve(outputPath) : resolve(frontendRoot, "src/data/releases/releases.json");
  const latestReleaseCommit = readLatestReleaseCommit(existingReleasePath);
  if (latestReleaseCommit) {
    return { from: latestReleaseCommit, to };
  }

  const lastTag = readLastReleaseTag({ execGit, to });
  if (lastTag) {
    return { from: lastTag, to };
  }

  return { from: null, to };
}

export function readLastReleaseTag({ execGit = null, to }) {
  const git = execGit ?? ((args) => runGit(args, { silentStderr: true }));

  try {
    return git(["describe", "--tags", "--abbrev=0", `${to}^`]).trim() || null;
  } catch {
    return null;
  }
}

export function resolveReleaseVersion({
  env = process.env,
  execGit = null,
  outputPath = null,
  packageJson = null,
  to,
}) {
  const envVersion = env.RELEASE_VERSION?.trim();

  if (envVersion) {
    return envVersion;
  }

  const git = execGit ?? ((args) => runGit(args, { silentStderr: true }));

  try {
    const exactTag = git(["describe", "--tags", "--exact-match", to]).trim();

    if (exactTag) {
      return exactTag;
    }
  } catch {
    // 배포 커밋에 태그가 없으면 기존 릴리즈 버전에서 patch 버전을 증가시킨다.
  }

  const existingReleasePath = outputPath ? resolve(outputPath) : resolve(frontendRoot, "src/data/releases/releases.json");
  const existingVersion = readLatestReleaseVersion(existingReleasePath);
  const nextVersion = resolveNextPatchVersion(existingVersion);

  if (nextVersion) {
    return nextVersion;
  }

  const shortHash = git(["rev-parse", "--short", to]).trim();
  const releasePackageJson = packageJson ?? readPackageJson();

  if (!releasePackageJson || typeof releasePackageJson.version !== "string") {
    throw new Error("package.json의 version 필드로 릴리즈 버전을 추론할 수 없습니다.");
  }

  return `${releasePackageJson.version}+${shortHash}`;
}

export function resolveNextPatchVersion(version) {
  if (typeof version !== "string") {
    return null;
  }

  const match = version.trim().match(/^(v?)(\d+)\.(\d+)\.(\d+)$/);

  if (!match) {
    return null;
  }

  const [, prefix, major, minor, patch] = match;
  return `${prefix}${major}.${minor}.${Number(patch) + 1}`;
}

export function readGitHead() {
  return runGit(["rev-parse", "--short", "HEAD"]).trim();
}

export function readGitBranch() {
  return runGit(["branch", "--show-current"]).trim() || null;
}

function runGit(args, { silentStderr = false } = {}) {
  return execFileSync("git", args, {
    cwd: frontendRoot,
    encoding: "utf8",
    stdio: silentStderr ? ["ignore", "pipe", "ignore"] : ["ignore", "pipe", "pipe"],
  });
}

function readPackageJson() {
  return JSON.parse(readFileSync(resolve(frontendRoot, "package.json"), "utf8"));
}

function readLatestReleaseVersion(outputPath) {
  if (!existsSync(outputPath)) {
    return null;
  }

  const releaseData = readExistingReleaseData(outputPath);
  const latestRelease = releaseData.releases[0];
  return typeof latestRelease?.version === "string" ? latestRelease.version : null;
}

function readLatestReleaseCommit(outputPath) {
  if (!existsSync(outputPath)) {
    return null;
  }

  const releaseData = readExistingReleaseData(outputPath);
  const latestRelease = releaseData.releases[0];
  const commitRange = latestRelease?.commitRange;
  return typeof commitRange?.to === "string" && commitRange.to.trim() ? commitRange.to : null;
}

function readArgValue(args, index, name) {
  const value = args[index + 1];
  if (!value || value.startsWith("--")) {
    throw new Error(`${name} 옵션 값이 필요합니다.`);
  }

  return value;
}

function isRecoverableFeedbackLookupError(error) {
  if (!(error instanceof Error)) {
    return false;
  }

  const code = typeof error.code === "string" ? error.code : null;
  const recoverablePrismaCodes = new Set(["P1000", "P1001", "P1002", "P1010", "P1011", "P1017"]);
  const recoverableNodeCodes = new Set([
    "ERR_MODULE_NOT_FOUND",
    "MODULE_NOT_FOUND",
    "WEBERD_DATABASE_URL_MISSING",
  ]);

  return (
    error.name === "PrismaClientInitializationError" ||
    error.name === "PrismaClientRustPanicError" ||
    error.name === "PrismaClientUnknownRequestError" ||
    recoverablePrismaCodes.has(code) ||
    recoverableNodeCodes.has(code)
  );
}

async function createPrismaClientContext() {
  const { FeedbackStatus, FeedbackType, PrismaClient } = await import("@prisma/client");
  const { PrismaPg } = await import("@prisma/adapter-pg");
  loadLocalEnv();
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    const error = new Error("DATABASE_URL 환경변수가 설정되지 않아 제보 데이터를 조회할 수 없습니다.");
    error.code = "WEBERD_DATABASE_URL_MISSING";
    throw error;
  }

  const connectionUrl = new URL(databaseUrl);
  const sslMode = connectionUrl.searchParams.get("sslmode");
  connectionUrl.searchParams.delete("sslmode");
  const parsedPoolMax = Number(process.env.WEBERD_DB_POOL_MAX ?? 1);
  const databasePoolMax = Number.isFinite(parsedPoolMax) && parsedPoolMax > 0
    ? Math.min(parsedPoolMax, 5)
    : 1;
  const adapter = new PrismaPg({
    connectionString: connectionUrl.toString(),
    max: databasePoolMax,
    ssl: sslMode === "require" ? { rejectUnauthorized: false } : undefined,
  });

  return {
    FeedbackStatus,
    FeedbackType,
    prisma: new PrismaClient({
      adapter,
      log: [],
    }),
  };
}

function loadLocalEnv() {
  const envPath = resolve(frontendRoot, ".env");

  if (!existsSync(envPath)) {
    return;
  }

  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match || line.trimStart().startsWith("#")) {
      continue;
    }

    const [, key, rawValue] = match;
    process.env[key] ??= rawValue.replace(/^(['"])(.*)\1$/, "$2");
  }
}

function readExistingReleaseData(outputPath) {
  if (!existsSync(outputPath)) {
    return { releases: [] };
  }

  const parsed = JSON.parse(readFileSync(outputPath, "utf8"));
  if (Array.isArray(parsed)) {
    return { releases: parsed };
  }

  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.releases)) {
    throw new Error("기존 릴리즈 노트 파일의 releases 필드는 배열이어야 합니다.");
  }

  return {
    ...parsed,
    releases: parsed.releases,
  };
}

function writeReleaseDataAtomically(outputPath, content) {
  const outputDir = dirname(outputPath);
  const tempPath = resolve(
    outputDir,
    `.${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.tmp`,
  );

  try {
    writeFileSync(tempPath, content);
    renameSync(tempPath, outputPath);
  } catch (error) {
    rmSync(tempPath, { force: true });
    throw error;
  }
}

async function main() {
  const options = parseGenerateReleaseArgs(process.argv.slice(2));
  const outputPath = resolve(frontendRoot, options.output);
  const version =
    options.version ??
    resolveReleaseVersion({
      outputPath,
      to: options.to,
    });
  const commitRange = resolveCommitRange({
    from: options.from,
    outputPath,
    to: options.to,
  });
  const commits = readGitCommits(commitRange);
  const branchName = readGitBranch();
  const feedbackSince = parseFeedbackSince(options.feedbackSince);
  const feedbackItems = await readResolvedFeedbackFallback(() =>
    loadResolvedFeedbackSince(feedbackSince),
  );
  await generateReleaseNotes({
    commits,
    branchName,
    feedbackItems,
    outputPath,
    releasedAt: new Date().toISOString(),
    version,
    commitRange: {
      from: commitRange.from,
      to: options.to === "HEAD" ? readGitHead() : options.to,
    },
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
