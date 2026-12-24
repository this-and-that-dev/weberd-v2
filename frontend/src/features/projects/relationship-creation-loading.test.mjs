import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const canvasSource = readFileSync(new URL("./diagram-canvas.tsx", import.meta.url), "utf8");
const controllerSource = readFileSync(new URL("./canvas-zoom-controller.tsx", import.meta.url), "utf8");

test("relationship creation stages the relationship for manual save without immediate reload", () => {
  assert.equal(canvasSource.includes("onStageCreateRelationship?.(formData);"), true);
  assert.equal(canvasSource.includes("function submitRelationshipForm(event: React.FormEvent<HTMLFormElement>)"), true);
  assert.equal(canvasSource.includes("<form onSubmit={submitRelationshipForm}"), true);
  assert.equal(canvasSource.includes("action={onSubmit}"), false);
  assert.equal(controllerSource.includes("const [isRelationshipMutationLoading, setIsRelationshipMutationLoading] = useState(false);"), true);
  assert.equal(controllerSource.includes("onRelationshipPendingChange={setIsRelationshipMutationLoading}"), true);
  assert.equal(controllerSource.includes('label="관계선을 생성하고 있습니다."'), true);
});
