import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const samplePageSource = readFileSync("src/app/sample/canvas-engines/page.tsx", "utf8");
const sampleShellSource = readFileSync("src/features/canvas-engines/canvas-engine-comparison-sample.tsx", "utf8");
const customAnchorSource = readFileSync("src/features/canvas-engines/custom-anchor-canvas-sample.tsx", "utf8");
const reactFlowSource = readFileSync("src/features/canvas-engines/react-flow-canvas-sample.tsx", "utf8");
const recommendedSource = readFileSync("src/features/canvas-engines/recommended-canvas-sample.tsx", "utf8");
const sampleDataSource = readFileSync("src/features/canvas-engines/sample-erd-data.ts", "utf8");

test("canvas engine sample page exposes a separate comparison route", () => {
  assert.match(samplePageSource, /CanvasEngineComparisonSample/);
  assert.match(samplePageSource, /initialEngine/);
  assert.match(sampleShellSource, /캔버스 엔진 비교/);
});

test("canvas engine samples live in separate components", () => {
  assert.match(sampleShellSource, /ReactFlowCanvasSample/);
  assert.match(sampleShellSource, /CustomAnchorCanvasSample/);
  assert.match(sampleShellSource, /RecommendedCanvasSample/);
  assert.match(sampleShellSource, /engine=recommended/);
  assert.match(sampleShellSource, /engine=custom-anchor/);
  assert.match(sampleShellSource, /RF 기본/);
  assert.match(sampleShellSource, /RF 커스텀/);
  assert.match(sampleShellSource, /추천/);
  assert.match(sampleShellSource, /activeEngineOption\.description/);
  assert.doesNotMatch(sampleShellSource, /1순위|2순위|3순위|최후 후보/);
  assert.match(sampleShellSource, /aria-current/);
  assert.match(sampleShellSource, /relative z-20/);
  assert.match(reactFlowSource, /@xyflow\/react/);
});

test("recommended sample uses React Flow with custom relationship routing", () => {
  assert.match(recommendedSource, /RecommendedCanvasSample/);
  assert.match(recommendedSource, /ReactFlow/);
  assert.match(recommendedSource, /CustomRelationshipOverlay/);
  assert.match(recommendedSource, /createInitialCustomRelationships/);
  assert.match(recommendedSource, /getMeasuredNodeSize/);
  assert.match(recommendedSource, /node\.measured\?\.height/);
  assert.match(recommendedSource, /updateRelationshipAnchor/);
  assert.match(recommendedSource, /updateRelationshipBend/);
  assert.match(recommendedSource, /cardinalityVariant="icon"/);
  assert.match(recommendedSource, /nodesDraggable/);
  assert.match(samplePageSource, /recommended/);
});

test("custom anchor sample supports draggable table anchors and bend ratio controls", () => {
  assert.match(customAnchorSource, /CustomAnchorCanvasSample/);
  assert.match(customAnchorSource, /TableAnchor/);
  assert.match(customAnchorSource, /getClosestTableAnchor/);
  assert.match(customAnchorSource, /getOrthogonalRoute/);
  assert.match(customAnchorSource, /getMeasuredNodeSize/);
  assert.match(customAnchorSource, /node\.measured\?\.width/);
  assert.match(customAnchorSource, /bendRatio/);
  assert.match(customAnchorSource, /startAnchorDrag/);
  assert.match(customAnchorSource, /startBendDrag/);
  assert.match(customAnchorSource, /dragOffset/);
  assert.match(customAnchorSource, /bendStart/);
  assert.match(customAnchorSource, /bendEnd/);
  assert.match(customAnchorSource, /getCardinalityLabels/);
  assert.match(customAnchorSource, /CardinalityIconMarker/);
  assert.match(customAnchorSource, /MarkerGlyph/);
  assert.match(customAnchorSource, /stroke="var\(--surface\)"/);
  assert.match(customAnchorSource, /getAnchorControlClass/);
  assert.match(customAnchorSource, /cardinalityVariant === "icon" \? route\.sourceCardinality/);
  assert.match(customAnchorSource, /opacity-0/);
  assert.match(customAnchorSource, /sourceCardinality/);
  assert.match(customAnchorSource, /addSampleRelationship/);
  assert.match(customAnchorSource, /deleteSampleRelationship/);
});

test("sample data stays small enough for responsive canvas interaction checks", () => {
  assert.match(sampleDataSource, /generateSampleErdData/);
  assert.match(sampleDataSource, /tableCount = 3/);
  assert.match(sampleDataSource, /relationshipCount = 3/);
  assert.match(sampleShellSource, /data.tables.length/);
  assert.match(sampleShellSource, /data.relationships.length/);
});

test("React Flow sample uses library node dragging and reconnectable smoothstep edges", () => {
  assert.match(reactFlowSource, /useNodesState/);
  assert.match(reactFlowSource, /useEdgesState/);
  assert.match(reactFlowSource, /addEdge/);
  assert.match(reactFlowSource, /onConnect/);
  assert.match(reactFlowSource, /deleteSampleRelationship/);
  assert.match(reactFlowSource, /CustomRelationshipOverlay/);
  assert.match(reactFlowSource, /nodesConnectable/);
  assert.match(reactFlowSource, /nodesDraggable/);
  assert.match(reactFlowSource, /edgesReconnectable/);
  assert.match(reactFlowSource, /ConnectionMode\.Loose/);
  assert.match(reactFlowSource, /reconnectEdge/);
  assert.match(reactFlowSource, /type: "smoothstep"/);
  assert.match(reactFlowSource, /sideConnectionZones/);
  assert.match(reactFlowSource, /table-top/);
  assert.match(reactFlowSource, /table-bottom/);
  assert.match(reactFlowSource, /bg-transparent/);
  assert.match(reactFlowSource, /sourceHandle/);
  assert.match(reactFlowSource, /targetHandle/);
  assert.doesNotMatch(reactFlowSource, /handleTablePointerDown/);
  assert.doesNotMatch(reactFlowSource, /ViewportPortal/);
});
