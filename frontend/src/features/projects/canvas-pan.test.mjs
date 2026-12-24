import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  getCanvasPanTrigger,
  getNextCanvasPanScrollPosition,
  isCanvasPanBlockedTarget,
  isMiddleMouseCanvasPanEvent,
  isPointerInsideViewportContent,
  MIDDLE_MOUSE_BUTTON,
  PRIMARY_MOUSE_BUTTON,
} from "./canvas-pan.mjs";

const controllerSource = readFileSync(new URL("./canvas-zoom-controller.tsx", import.meta.url), "utf8");
const canvasSource = readFileSync(new URL("./diagram-canvas.tsx", import.meta.url), "utf8");

function createMockTarget(tagName, matchedSelectors = []) {
  return {
    tagName,
    closest(selector) {
      return matchedSelectors.some((matched) => selector.includes(matched)) ? this : null;
    },
  };
}

test("starts middle-button pan in every canvas tool mode including select, relationship, text, and pan", () => {
  const tableNodeTarget = createMockTarget("div", ["[data-canvas-table-node]"]);

  for (const activeTool of ["select", "pan", "relationship", "text"]) {
    assert.equal(
      getCanvasPanTrigger({
        activeTool,
        button: MIDDLE_MOUSE_BUTTON,
        target: tableNodeTarget,
      }),
      "middle",
    );
  }
});

test("starts tool pan only on primary button while pan tool is active", () => {
  const canvasTarget = createMockTarget("div");

  assert.equal(
    getCanvasPanTrigger({
      activeTool: "pan",
      button: PRIMARY_MOUSE_BUTTON,
      target: canvasTarget,
    }),
    "tool",
  );
  assert.equal(
    getCanvasPanTrigger({
      activeTool: "select",
      button: PRIMARY_MOUSE_BUTTON,
      target: canvasTarget,
    }),
    null,
  );
  assert.equal(
    getCanvasPanTrigger({
      activeTool: "pan",
      button: 2,
      target: canvasTarget,
    }),
    null,
  );
});

test("blocks canvas pan inside dialogs, forms, and editable controls", () => {
  const dialogTarget = createMockTarget("div", ['[role="dialog"]']);
  const formTarget = createMockTarget("button", ["form"]);
  const inputTarget = createMockTarget("input", ["input"]);
  const editableTarget = { isContentEditable: true, tagName: "div" };

  for (const target of [dialogTarget, formTarget, inputTarget, editableTarget]) {
    assert.equal(isCanvasPanBlockedTarget(target), true);
    assert.equal(
      getCanvasPanTrigger({
        activeTool: "select",
        button: MIDDLE_MOUSE_BUTTON,
        target,
      }),
      null,
    );
    assert.equal(
      isMiddleMouseCanvasPanEvent({
        button: MIDDLE_MOUSE_BUTTON,
        target,
      }),
      false,
    );
  }
});

test("ignores clicks on native scrollbar tracks outside viewport content area", () => {
  const rect = { left: 100, top: 50 };

  assert.equal(
    isPointerInsideViewportContent({
      clientX: 250,
      clientY: 150,
      rect,
      clientWidth: 800,
      clientHeight: 600,
    }),
    true,
  );
  assert.equal(
    isPointerInsideViewportContent({
      clientX: 905,
      clientY: 150,
      rect,
      clientWidth: 800,
      clientHeight: 600,
    }),
    false,
  );
  assert.equal(
    isPointerInsideViewportContent({
      clientX: 250,
      clientY: 655,
      rect,
      clientWidth: 800,
      clientHeight: 600,
    }),
    false,
  );
  assert.equal(
    getCanvasPanTrigger({
      activeTool: "select",
      button: MIDDLE_MOUSE_BUTTON,
      pointerInsideContent: false,
      target: createMockTarget("div"),
    }),
    null,
  );
});

test("calculates next canvas scroll position opposite to drag delta and clamps at zero", () => {
  assert.deepEqual(
    getNextCanvasPanScrollPosition({
      startX: 400,
      startY: 300,
      startScrollLeft: 200,
      startScrollTop: 150,
      clientX: 320,
      clientY: 250,
    }),
    {
      scrollLeft: 280,
      scrollTop: 200,
    },
  );

  assert.deepEqual(
    getNextCanvasPanScrollPosition({
      startX: 100,
      startY: 100,
      startScrollLeft: 50,
      startScrollTop: 30,
      clientX: 260,
      clientY: 220,
    }),
    {
      scrollLeft: 0,
      scrollTop: 0,
    },
  );
});

test("wires middle-click capture panning and prevents browser autoscroll in CanvasZoomController", () => {
  assert.equal(controllerSource.includes("onPointerDownCapture={handlePanStartCapture}"), true);
  assert.equal(controllerSource.includes("onMouseDownCapture={handleMiddleMouseDownCapture}"), true);
  assert.equal(controllerSource.includes("onAuxClick={handleCanvasAuxClick}"), true);
  assert.equal(controllerSource.includes("onPointerCancel={handlePanEnd}"), true);
  assert.equal(controllerSource.includes("onLostPointerCapture={handlePanEnd}"), true);
  assert.equal(controllerSource.includes('isMiddlePanning\n                ? "cursor-grabbing select-none"'), true);
});

test("guards DiagramCanvas drag and selection handlers to primary mouse button only", () => {
  const startCanvasAreaSelectionIndex = canvasSource.indexOf("function startCanvasAreaSelection(");
  const startRelationshipRouteDragIndex = canvasSource.indexOf("function startRelationshipRouteDrag(");

  assert.notEqual(startCanvasAreaSelectionIndex, -1);
  assert.notEqual(startRelationshipRouteDragIndex, -1);
  assert.equal(
    canvasSource.slice(startCanvasAreaSelectionIndex, startCanvasAreaSelectionIndex + 260).includes("if (event.button !== 0)"),
    true,
  );
  assert.equal(
    canvasSource.slice(startRelationshipRouteDragIndex, startRelationshipRouteDragIndex + 700).includes("if (event.button !== 0)"),
    true,
  );
  assert.equal(canvasSource.split("if (event.button !== 0)").length >= 7, true);
});
