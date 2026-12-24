import { CanvasEngineComparisonSample } from "@/features/canvas-engines/canvas-engine-comparison-sample";

type CanvasEnginesSamplePageProps = {
  searchParams: Promise<{
    engine?: string;
  }>;
};

export default async function CanvasEnginesSamplePage({ searchParams }: CanvasEnginesSamplePageProps) {
  const { engine } = await searchParams;
  const initialEngine =
    engine === "recommended" || engine === "custom-anchor"
      ? engine
      : "recommended";

  return <CanvasEngineComparisonSample initialEngine={initialEngine} />;
}
