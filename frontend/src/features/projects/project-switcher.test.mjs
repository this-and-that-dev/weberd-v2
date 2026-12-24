import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const switcherSource = readFileSync(new URL("./project-switcher.tsx", import.meta.url), "utf8");

test("project switcher list shows eight rows without clipping the last item", () => {
  assert.equal(switcherSource.includes("max-h-[328px]"), true);
  assert.equal(switcherSource.includes("overflow-y-auto overflow-x-hidden py-2 pl-2 pr-1"), true);
  assert.equal(switcherSource.includes("bg-surface p-2 shadow-lg"), false);
  assert.equal(switcherSource.includes("grid h-10 w-full"), true);
  assert.equal(switcherSource.includes("rounded-md px-2 text-left"), true);
  assert.equal(switcherSource.includes("max-h-[208px]"), false);
  assert.equal(switcherSource.includes("max-h-[210px]"), false);
  assert.equal(switcherSource.includes("max-h-[206px]"), false);
  assert.equal(switcherSource.includes("max-h-[13.5rem]"), false);
  assert.equal(switcherSource.includes("max-h-[12.5rem]"), false);
  assert.equal(switcherSource.includes("max-h-[11.25rem]"), false);
  assert.equal(switcherSource.includes("max-h-[13rem]"), false);
});

test("compact project switcher fits narrow project detail headers", () => {
  assert.equal(switcherSource.includes('variant === "compact" ? "relative min-w-0 flex-1" : "relative min-w-0"'), true);
  assert.equal(switcherSource.includes("h-12 w-full min-w-0 cursor-pointer"), true);
  assert.equal(switcherSource.includes("sm:max-w-[27rem]"), true);
  assert.equal(switcherSource.includes("hidden sm:inline-flex"), false);
  assert.equal(switcherSource.includes("inline-flex min-w-0"), true);
  assert.equal(switcherSource.includes('className="flex min-w-0 flex-col justify-center overflow-hidden"'), true);
  assert.equal(switcherSource.includes("text-sm font-bold leading-5 text-text-primary sm:text-base"), true);
  assert.equal(switcherSource.includes('className="hidden min-w-0 leading-none sm:block [&>span]:leading-none"'), true);
  assert.equal(switcherSource.includes('className="hidden shrink-0 items-center gap-1.5 sm:flex"'), true);
  assert.equal(switcherSource.includes("left-0 mt-1 w-[min(20rem,calc(100vw-1rem))] min-w-0 max-w-[27rem] rounded-md sm:w-[min(27rem,calc(100vw-18rem))] sm:min-w-72"), true);
});

test("compact project switcher places desktop badges on the right and updated time under the project name", () => {
  assert.equal(switcherSource.includes("sm:grid-cols-[minmax(0,1fr)_auto_auto]"), true);
  assert.equal(switcherSource.includes('className="hidden min-w-0 leading-none sm:block [&>span]:leading-none"'), true);
  assert.equal(switcherSource.includes("idleText={latestUpdatedAtText ? `마지막 수정 · ${latestUpdatedAtText}` : undefined}"), true);
  assert.equal(switcherSource.includes('className="hidden shrink-0 items-center gap-1.5 sm:flex"'), true);
  assert.equal(switcherSource.includes('className="hidden min-h-5 min-w-0 items-center gap-1.5 sm:flex"'), false);
  assert.equal(switcherSource.indexOf('className="hidden min-w-0 leading-none sm:block [&>span]:leading-none"') < switcherSource.indexOf('className="hidden shrink-0 items-center gap-1.5 sm:flex"'), true);
});

test("compact project switcher shows dbms and role as small mobile badges", () => {
  assert.equal(switcherSource.includes("<DbmsBadge dbmsType={selectedProject.dbmsType} />"), true);
  assert.equal(switcherSource.includes("<Badge tone={roleBadgeTone(role)}>{projectRoleText}</Badge>"), true);
  assert.equal(switcherSource.includes("CompactProjectMetaBadge"), true);
  assert.equal(switcherSource.includes("dbmsBadgeTone(selectedProject.dbmsType)"), true);
  assert.equal(switcherSource.includes("compactProjectMetaBadgeToneClass"), true);
  assert.equal(switcherSource.includes('className="block min-w-0 leading-5"'), true);
  assert.equal(switcherSource.includes("text-sm font-bold leading-5 text-text-primary sm:text-base"), true);
  assert.equal(switcherSource.includes('className="flex h-5 min-w-0 items-center gap-1 overflow-hidden sm:hidden"'), true);
  assert.equal(switcherSource.includes("inline-flex h-4 max-w-[5.5rem] shrink-0"), true);
  assert.equal(switcherSource.includes('].filter(Boolean).join(" · ")'), false);
  assert.equal(switcherSource.includes("origin-left scale-[0.82]"), false);
  assert.equal(switcherSource.indexOf('text-sm font-bold leading-5 text-text-primary sm:text-base') < switcherSource.indexOf('className="flex h-5 min-w-0 items-center gap-1 overflow-hidden sm:hidden"'), true);
});
