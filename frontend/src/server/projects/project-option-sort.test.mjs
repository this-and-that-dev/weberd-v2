import assert from "node:assert/strict";
import test from "node:test";

import { compareProjectOptionNames } from "./project-option-sort.mjs";

test("project switcher options sort English names before Korean names by ascending name", () => {
  const projects = [
    { name: "가계부" },
    { name: "zeta" },
    { name: "Alpha" },
    { name: "나무" },
    { name: "beta" },
  ];

  const sortedNames = projects.toSorted(compareProjectOptionNames).map((project) => project.name);

  assert.deepEqual(sortedNames, ["Alpha", "beta", "zeta", "가계부", "나무"]);
});
