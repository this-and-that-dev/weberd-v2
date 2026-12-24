import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const packageJsonSource = readFileSync(new URL("../../../package.json", import.meta.url), "utf8");
const workspaceSource = readFileSync(new URL("./project-workspace-client.tsx", import.meta.url), "utf8");

test("project server scripts run with Seoul timezone", () => {
  const packageJson = JSON.parse(packageJsonSource);

  assert.equal(packageJson.scripts.dev.startsWith("TZ=Asia/Seoul "), true);
  assert.equal(packageJson.scripts.build.includes("TZ=Asia/Seoul next build"), true);
  assert.equal(packageJson.scripts.start.startsWith("TZ=Asia/Seoul "), true);
});

test("project workspace guards invalid date snapshots before formatting folder dates", () => {
  assert.equal(workspaceSource.includes("getSafeDateSnapshot"), true);
  assert.equal(workspaceSource.includes("getSafeDateValue"), true);
  assert.equal(workspaceSource.includes("Number.isFinite(nextDate.getTime())"), true);
  assert.equal(workspaceSource.includes("getSafeDateValue(folder.latestUpdatedAt, dateSnapshotDate)"), true);
});
