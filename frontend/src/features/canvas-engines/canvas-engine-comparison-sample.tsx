"use client";

import { Activity, GitBranch, Layers3 } from "lucide-react";
import { useMemo } from "react";
import { CustomAnchorCanvasSample } from "@/features/canvas-engines/custom-anchor-canvas-sample";
import { ReactFlowCanvasSample } from "@/features/canvas-engines/react-flow-canvas-sample";
import { RecommendedCanvasSample } from "@/features/canvas-engines/recommended-canvas-sample";
import { generateSampleErdData } from "@/features/canvas-engines/sample-erd-data";

type EngineKey = "recommended" | "react-flow" | "custom-anchor";

const engineOptions: { href: string; key: EngineKey; label: string; description: string }[] = [
  {
    href: "/sample/canvas-engines?engine=recommended",
    key: "recommended",
    label: "추천",
    description: "React Flow 기반에 관계선은 커스텀 모델로 자체 구현",
  },
  {
    href: "/sample/canvas-engines?engine=react-flow",
    key: "react-flow",
    label: "RF 기본",
    description: "라이브러리 기본 노드와 관계선 기능 비교",
  },
  {
    href: "/sample/canvas-engines?engine=custom-anchor",
    key: "custom-anchor",
    label: "RF 커스텀",
    description: "테이블 anchor와 꺾임 비율을 직접 조절하는 실험",
  },
];

export function CanvasEngineComparisonSample({ initialEngine }: { initialEngine: EngineKey }) {
  const activeEngine = initialEngine;
  const activeEngineOption = engineOptions.find((engine) => engine.key === activeEngine) ?? engineOptions[0];
  const data = useMemo(() => generateSampleErdData(), []);

  return (
    <main className="min-h-screen bg-background px-6 py-6 text-text-primary">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border-subtle pb-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-accent">Sample</p>
            <h1 className="mt-1 text-2xl font-bold">캔버스 엔진 비교</h1>
            <p className="mt-2 max-w-3xl text-sm text-text-secondary">
              프로젝트 상세 페이지와 분리된 샘플입니다. 같은 더미 ERD 데이터를 후보 캔버스에 올려서 팬, 줌, 선택, 드래그 체감을
              비교합니다.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <Metric icon={<Layers3 size={15} aria-hidden />} label="테이블" value={`${data.tables.length}개`} />
            <Metric icon={<GitBranch size={15} aria-hidden />} label="관계선" value={`${data.relationships.length}개`} />
            <Metric icon={<Activity size={15} aria-hidden />} label="컬럼" value={`${data.tables.reduce((sum, table) => sum + table.columns.length, 0)}개`} />
          </div>
        </header>

        <section className="relative z-20 flex flex-wrap items-center gap-2" aria-label="캔버스 엔진 선택">
          {engineOptions.map((engine) => {
            const selected = engine.key === activeEngine;

            return (
              <a
                aria-current={selected ? "page" : undefined}
                className={`inline-flex min-h-10 items-center rounded-md border px-4 py-2 text-sm font-semibold transition ${
                  selected
                    ? "border-accent bg-accent-muted text-accent"
                    : "border-border-subtle bg-surface text-text-secondary hover:bg-surface-muted hover:text-text-primary"
                }`}
                href={engine.href}
                key={engine.key}
              >
                {engine.label}
              </a>
            );
          })}
        </section>

        <div className="rounded-md border border-border-subtle bg-surface px-4 py-3 text-sm text-text-secondary">
          <span className="font-semibold text-text-primary">{activeEngineOption.label}</span>
          <span className="mx-2 text-text-muted">/</span>
          <span>{activeEngineOption.description}</span>
        </div>

        <section className="relative z-0 min-h-[620px]">
          {activeEngine === "recommended" ? <RecommendedCanvasSample data={data} /> : null}
          {activeEngine === "react-flow" ? <ReactFlowCanvasSample data={data} /> : null}
          {activeEngine === "custom-anchor" ? <CustomAnchorCanvasSample data={data} /> : null}
        </section>
      </div>
    </main>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-md border border-border-subtle bg-surface px-3 py-2">
      <div className="flex items-center gap-1.5 text-text-muted">
        {icon}
        <span>{label}</span>
      </div>
      <p className="mt-0.5 text-sm font-bold text-text-primary">{value}</p>
    </div>
  );
}
