import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const frontendRoot = resolve(scriptDir, "..");
const repoRoot = resolve(frontendRoot, "..");
const releaseNotesPath = "frontend/src/data/releases/releases.json";
const releaseNotesAbsolutePath = resolve(repoRoot, releaseNotesPath);

export function buildReleaseNotesCommitMessage(version) {
  const suffix = version ? ` ${version}` : "";
  return `docs(release-notes): 릴리즈 노트${suffix} 기록`;
}

export function readLatestReleaseVersionFromFile(filePath = releaseNotesAbsolutePath) {
  if (!existsSync(filePath)) {
    return null;
  }

  const parsed = JSON.parse(readFileSync(filePath, "utf8"));
  const releases = Array.isArray(parsed) ? parsed : parsed?.releases;
  const version = releases?.[0]?.version;

  return typeof version === "string" ? version : null;
}

export function hasTrackedFileChanges(filePath = releaseNotesPath, execGit = runGit) {
  try {
    execGit(["diff", "--quiet", "--", filePath]);
    execGit(["diff", "--cached", "--quiet", "--", filePath]);
    return false;
  } catch {
    return true;
  }
}

function runGit(args) {
  return execFileSync("git", args, {
    cwd: repoRoot,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function main() {
  if (!hasTrackedFileChanges()) {
    console.log("릴리즈 노트 변경사항이 없어 커밋을 건너뜁니다.");
    return;
  }

  const version = readLatestReleaseVersionFromFile();
  const message = buildReleaseNotesCommitMessage(version);

  runGit(["add", releaseNotesPath]);
  runGit(["commit", "-m", message, "--", releaseNotesPath]);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
