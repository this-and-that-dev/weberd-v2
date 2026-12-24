import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  generateReleaseNotes,
  loadResolvedFeedbackSince,
  parseFeedbackSince,
  parseGenerateReleaseArgs,
  readResolvedFeedbackFallback,
  resolveNextPatchVersion,
  resolveReleaseVersion,
  resolveCommitRange,
} from "./generate-release-notes.mjs";

test("parses release generation arguments", () => {
  assert.deepEqual(
    parseGenerateReleaseArgs([
      "--version",
      "v0.8.3",
      "--from",
      "v0.8.2",
      "--to",
      "HEAD",
      "--feedback-since",
      "2026-05-20T00:00:00.000Z",
    ]),
    {
      feedbackSince: "2026-05-20T00:00:00.000Z",
      from: "v0.8.2",
      output: "src/data/releases/releases.json",
      to: "HEAD",
      version: "v0.8.3",
    },
  );
});

test("allows release version to be omitted for automatic resolution", () => {
  assert.deepEqual(parseGenerateReleaseArgs(["--from", "v0.8.2"]), {
    feedbackSince: null,
    from: "v0.8.2",
    output: "src/data/releases/releases.json",
    to: "HEAD",
    version: null,
  });
});

test("resolves release version from environment variable first", () => {
  assert.equal(
    resolveReleaseVersion({
      env: {
        RELEASE_VERSION: "v0.9.0",
      },
      execGit: () => {
        throw new Error("git should not be called");
      },
      packageJson: {
        version: "0.1.0",
      },
      to: "HEAD",
    }),
    "v0.9.0",
  );
});

test("resolves release version from the exact git tag on target commit", () => {
  assert.equal(
    resolveReleaseVersion({
      env: {},
      execGit: (args) => {
        assert.deepEqual(args, ["describe", "--tags", "--exact-match", "HEAD"]);
        return "v0.9.1\n";
      },
      packageJson: {
        version: "0.1.0",
      },
      to: "HEAD",
    }),
    "v0.9.1",
  );
});

test("resolves release version by incrementing the latest existing release patch version", () => {
  const dir = mkdtempSync(join(tmpdir(), "weberd-release-version-"));
  const output = join(dir, "releases.json");
  writeFileSync(
    output,
    JSON.stringify({
      releases: [
        {
          version: "0.0.9",
          releasedAt: "2026-05-29T00:00:00.000Z",
          title: "기존 릴리즈",
          summary: "기존 릴리즈입니다.",
          sections: [],
        },
      ],
    }),
  );

  assert.equal(
    resolveReleaseVersion({
      env: {},
      execGit: (args) => {
        assert.deepEqual(args, ["describe", "--tags", "--exact-match", "HEAD"]);
        throw new Error("no exact tag");
      },
      outputPath: output,
      packageJson: {
        version: "0.1.0",
      },
      to: "HEAD",
    }),
    "0.0.10",
  );

  rmSync(dir, { force: true, recursive: true });
});

test("increments semantic patch versions by 0.0.1", () => {
  assert.equal(resolveNextPatchVersion("0.0.9"), "0.0.10");
  assert.equal(resolveNextPatchVersion("v1.2.3"), "v1.2.4");
  assert.equal(resolveNextPatchVersion("1.2"), null);
});

test("falls back to package version and short git hash when no exact tag or prior release exists", () => {
  const calls = [];

  assert.equal(
    resolveReleaseVersion({
      env: {},
      execGit: (args) => {
        calls.push(args);
        if (args[0] === "describe") {
          throw new Error("no exact tag");
        }
        return "430c6d1\n";
      },
      packageJson: {
        version: "0.1.0",
      },
      outputPath: join(tmpdir(), "missing-release-notes.json"),
      to: "HEAD",
    }),
    "0.1.0+430c6d1",
  );
  assert.deepEqual(calls, [
    ["describe", "--tags", "--exact-match", "HEAD"],
    ["rev-parse", "--short", "HEAD"],
  ]);
});

test("parses feedback-since into a valid Date or null", () => {
  const parsed = parseFeedbackSince("2026-05-20T00:00:00.000Z");

  assert.equal(parsed.toISOString(), "2026-05-20T00:00:00.000Z");
  assert.equal(parseFeedbackSince(null), null);
});

test("rejects invalid feedback-since before feedback fallback can run", async () => {
  let loaderCalled = false;

  assert.throws(
    () => {
      const since = parseFeedbackSince("not-a-date");
      return readResolvedFeedbackFallback(async () => {
        loaderCalled = true;
        return loadResolvedFeedbackSince(since);
      });
    },
    /--feedback-since/,
  );
  assert.equal(loaderCalled, false);
});

test("generates release file from commits, replaces duplicate version, and prepends latest release", async () => {
  const dir = mkdtempSync(join(tmpdir(), "weberd-release-"));
  const output = join(dir, "nested", "releases.json");
  mkdirSync(join(dir, "nested"));

  writeFileSync(
    output,
    JSON.stringify({
      releases: [
        {
          version: "v0.8.3",
          releasedAt: "2026-05-28T00:00:00.000Z",
          title: "이전 릴리즈",
          summary: "교체되어야 하는 릴리즈입니다.",
          sections: [],
          commitRange: {
            from: "old",
            to: "old",
          },
        },
        {
          version: "v0.8.2",
          releasedAt: "2026-05-20T00:00:00.000Z",
          title: "기존 릴리즈",
          summary: "유지되어야 하는 릴리즈입니다.",
          sections: [],
        },
      ],
    }),
  );

  await generateReleaseNotes({
    commits: [
      "fix(projects): 생성 후 화면 갱신 반영",
      "feat(feedback): 제보 첨부파일 등록 추가",
      "chore(ci): 내부 빌드 설정 정리",
    ],
    feedbackItems: [],
    outputPath: output,
    releasedAt: "2026-05-29T00:00:00.000Z",
    version: "v0.8.3",
    commitRange: {
      from: "v0.8.2",
      to: "HEAD",
    },
  });

  const releaseData = JSON.parse(readFileSync(output, "utf8"));
  assert.equal(releaseData.releases.length, 2);
  assert.equal(releaseData.releases[0].version, "v0.8.3");
  assert.equal(releaseData.releases[0].commitRange.from, "v0.8.2");
  assert.equal(releaseData.releases[1].version, "v0.8.2");
  assert.doesNotMatch(JSON.stringify(releaseData.releases[0].sections), /chore\(ci\)|내부 빌드/);
  assert.match(readFileSync(output, "utf8"), /\n$/);

  rmSync(dir, { force: true, recursive: true });
});

test("resolves default commit range from the latest release tag", () => {
  const range = resolveCommitRange({
    execGit: (args) => {
      assert.deepEqual(args, ["describe", "--tags", "--abbrev=0", "HEAD^"]);
      return "v0.8.2\n";
    },
    from: null,
    to: "HEAD",
  });

  assert.deepEqual(range, {
    from: "v0.8.2",
    to: "HEAD",
  });
});

test("resolves default commit range from the latest generated release before git tags", () => {
  const dir = mkdtempSync(join(tmpdir(), "weberd-release-range-"));
  const output = join(dir, "releases.json");
  writeFileSync(
    output,
    JSON.stringify({
      releases: [
        {
          version: "1.0.1",
          releasedAt: "2026-05-29T00:00:00.000Z",
          title: "기존 릴리즈",
          summary: "기존 릴리즈입니다.",
          sections: [],
          commitRange: {
            from: "old-start",
            to: "last-release-commit",
          },
        },
      ],
    }),
  );

  const range = resolveCommitRange({
    execGit: () => {
      throw new Error("git tag lookup should not be called when release range exists");
    },
    from: null,
    outputPath: output,
    to: "HEAD",
  });

  assert.deepEqual(range, {
    from: "last-release-commit",
    to: "HEAD",
  });

  rmSync(dir, { force: true, recursive: true });
});

test("uses full history when no generated release or release tag exists", () => {
  const calls = [];
  const range = resolveCommitRange({
    execGit: (args) => {
      calls.push(args);
      if (args[0] === "describe") {
        throw new Error("no tag");
      }
      throw new Error("recent history fallback should not be called");
    },
    from: null,
    outputPath: join(tmpdir(), "missing-release-range.json"),
    to: "HEAD",
  });

  assert.deepEqual(calls, [
    ["describe", "--tags", "--abbrev=0", "HEAD^"],
  ]);
  assert.deepEqual(range, {
    from: null,
    to: "HEAD",
  });
});

test("throws and preserves existing file when releases field is invalid", async () => {
  const dir = mkdtempSync(join(tmpdir(), "weberd-release-"));
  const output = join(dir, "releases.json");
  const existingContent = `${JSON.stringify({
    releases: {
      version: "v0.8.2",
    },
  }, null, 2)}\n`;
  writeFileSync(output, existingContent);

  await assert.rejects(
    generateReleaseNotes({
      commits: ["feat(release): 신규 릴리즈 추가"],
      feedbackItems: [],
      outputPath: output,
      releasedAt: "2026-05-29T00:00:00.000Z",
      version: "v0.8.3",
      commitRange: {
        from: "v0.8.2",
        to: "HEAD",
      },
    }),
    /releases/,
  );

  assert.equal(readFileSync(output, "utf8"), existingContent);

  rmSync(dir, { force: true, recursive: true });
});

test("migrates legacy top-level release array and does not leave temp files", async () => {
  const dir = mkdtempSync(join(tmpdir(), "weberd-release-"));
  const output = join(dir, "releases.json");
  writeFileSync(
    output,
    JSON.stringify([
      {
        version: "v0.8.2",
        releasedAt: "2026-05-20T00:00:00.000Z",
        title: "기존 릴리즈",
        summary: "유지되어야 하는 릴리즈입니다.",
        sections: [],
      },
    ]),
  );

  await generateReleaseNotes({
    commits: ["feat(release): 신규 릴리즈 추가"],
    feedbackItems: [],
    outputPath: output,
    releasedAt: "2026-05-29T00:00:00.000Z",
    version: "v0.8.3",
    commitRange: {
      from: "v0.8.2",
      to: "HEAD",
    },
  });

  const releaseData = JSON.parse(readFileSync(output, "utf8"));
  assert.equal(releaseData.releases.length, 2);
  assert.equal(releaseData.releases[0].version, "v0.8.3");
  assert.equal(releaseData.releases[1].version, "v0.8.2");
  assert.equal(existsSync(output), true);
  assert.deepEqual(readdirSync(dir), ["releases.json"]);

  rmSync(dir, { force: true, recursive: true });
});

test("feedback lookup fallback returns empty list when lookup has a recoverable operational failure", async () => {
  const items = await readResolvedFeedbackFallback(async () => {
    const error = new Error("database unavailable");
    error.name = "PrismaClientInitializationError";
    throw error;
  });

  assert.deepEqual(items, []);
});

test("feedback lookup fallback rethrows generic programmer errors", async () => {
  await assert.rejects(
    readResolvedFeedbackFallback(async () => {
      throw new TypeError("unexpected feedback mapping bug");
    }),
    /unexpected feedback mapping bug/,
  );
});

test("loads resolved bug and feature request feedback since a date and maps resolvedAt to ISO", async () => {
  let findManyArgs = null;
  let disconnected = false;
  const since = new Date("2026-05-20T00:00:00.000Z");
  const items = await loadResolvedFeedbackSince(since, async () => ({
    FeedbackStatus: {
      RESOLVED: "RESOLVED",
    },
    FeedbackType: {
      BUG: "BUG",
      FEATURE_REQUEST: "FEATURE_REQUEST",
    },
    prisma: {
      feedback: {
        findMany: async (args) => {
          findManyArgs = args;
          return [
            {
              id: "FB-42",
              title: "프로젝트 저장 후 이전 내용이 다시 보입니다.",
              type: "BUG",
              status: "RESOLVED",
              routeLabel: "프로젝트 작업 화면",
              resolvedAt: new Date("2026-05-29T00:00:00.000Z"),
            },
          ];
        },
      },
      $disconnect: async () => {
        disconnected = true;
      },
    },
  }));

  assert.deepEqual(findManyArgs, {
    where: {
      status: "RESOLVED",
      type: {
        in: ["BUG", "FEATURE_REQUEST"],
      },
      resolvedAt: {
        gt: since,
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
  assert.deepEqual(items, [
    {
      id: "FB-42",
      title: "프로젝트 저장 후 이전 내용이 다시 보입니다.",
      type: "BUG",
      status: "RESOLVED",
      routeLabel: "프로젝트 작업 화면",
      resolvedAt: "2026-05-29T00:00:00.000Z",
    },
  ]);
  assert.equal(disconnected, true);
});

test("loads resolved feedback without since by requiring non-null resolvedAt", async () => {
  let findManyArgs = null;
  await loadResolvedFeedbackSince(null, async () => ({
    FeedbackStatus: {
      RESOLVED: "RESOLVED",
    },
    FeedbackType: {
      BUG: "BUG",
      FEATURE_REQUEST: "FEATURE_REQUEST",
    },
    prisma: {
      feedback: {
        findMany: async (args) => {
          findManyArgs = args;
          return [];
        },
      },
      $disconnect: async () => {},
    },
  }));

  assert.deepEqual(findManyArgs.where.resolvedAt, {
    not: null,
  });
});

test("disconnects prisma client when resolved feedback lookup fails", async () => {
  let disconnected = false;

  await assert.rejects(
    loadResolvedFeedbackSince(null, async () => ({
      FeedbackStatus: {
        RESOLVED: "RESOLVED",
      },
      FeedbackType: {
        BUG: "BUG",
        FEATURE_REQUEST: "FEATURE_REQUEST",
      },
      prisma: {
        feedback: {
          findMany: async () => {
            throw new Error("query failed");
          },
        },
        $disconnect: async () => {
          disconnected = true;
        },
      },
    })),
    /query failed/,
  );

  assert.equal(disconnected, true);
});

test("maps loaded feedback rows into release feedback context", async () => {
  const dir = mkdtempSync(join(tmpdir(), "weberd-release-"));
  const output = join(dir, "releases.json");
  const feedbackItems = await loadResolvedFeedbackSince(null, async () => ({
    FeedbackStatus: {
      RESOLVED: "RESOLVED",
    },
    FeedbackType: {
      BUG: "BUG",
      FEATURE_REQUEST: "FEATURE_REQUEST",
    },
    prisma: {
      feedback: {
        findMany: async () => [
          {
            id: "FB-42",
            title: "프로젝트 저장 후 이전 내용이 다시 보입니다.",
            type: "BUG",
            status: "RESOLVED",
            routeLabel: "프로젝트 작업 화면",
            resolvedAt: new Date("2026-05-29T00:00:00.000Z"),
          },
        ],
      },
      $disconnect: async () => {},
    },
  }));

  await generateReleaseNotes({
    branchName: "fix/FB-42-save-refresh",
    commits: ["fix(projects): 저장 실패 제보 #FB-42 처리"],
    feedbackItems,
    outputPath: output,
    releasedAt: "2026-05-29T00:00:00.000Z",
    version: "v0.8.3",
    commitRange: {
      from: "v0.8.2",
      to: "HEAD",
    },
  });

  const releaseData = JSON.parse(readFileSync(output, "utf8"));
  assert.equal(
    releaseData.releases[0].sections[0].items[0],
    "프로젝트에서 제보된 저장 실패 흐름을 참고해 저장 실패 처리 문제가 더 안정적으로 처리되도록 수정했습니다.",
  );
  assert.deepEqual(releaseData.releases[0].relatedFeedbackIds, ["FB-42"]);

  rmSync(dir, { force: true, recursive: true });
});
