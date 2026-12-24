import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  buildReleaseNotesCommitMessage,
  hasTrackedFileChanges,
  readLatestReleaseVersionFromFile,
} from "./commit-release-notes.mjs";

test("builds a Korean conventional commit message with release version", () => {
  assert.equal(
    buildReleaseNotesCommitMessage("1.0.1"),
    "docs(release-notes): 릴리즈 노트 1.0.1 기록",
  );
});

test("reads latest release version from release notes file", () => {
  const dir = mkdtempSync(join(tmpdir(), "weberd-release-commit-"));
  const output = join(dir, "releases.json");

  writeFileSync(
    output,
    JSON.stringify({
      releases: [
        {
          version: "1.0.1",
          releasedAt: "2026-05-29T00:00:00.000Z",
          title: "릴리즈",
          summary: "릴리즈입니다.",
          sections: [],
        },
      ],
    }),
  );

  assert.equal(readLatestReleaseVersionFromFile(output), "1.0.1");

  rmSync(dir, { force: true, recursive: true });
});

test("detects unstaged or staged release notes file changes", () => {
  assert.equal(
    hasTrackedFileChanges("frontend/src/data/releases/releases.json", () => ""),
    false,
  );

  assert.equal(
    hasTrackedFileChanges("frontend/src/data/releases/releases.json", (args) => {
      if (args[0] === "diff" && args[1] === "--quiet") {
        throw new Error("unstaged change");
      }
      return "";
    }),
    true,
  );
});
