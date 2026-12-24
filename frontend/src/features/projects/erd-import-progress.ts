export type ImportProgressStep = {
  id: "upload" | "detect" | "parse" | "save-document" | "save-tables" | "save-columns" | "save-relations" | "finish";
  label: string;
  description: string;
};

export type ExportProgressStep = {
  id: "load" | "build" | "download";
  label: string;
  description: string;
};

export type ImportProgressStepState = "complete" | "current" | "waiting";

export const importProgressStepIntervalMs = 450;

export const importProgressSteps: ImportProgressStep[] = [
  {
    id: "upload",
    label: "파일 업로드",
    description: "선택한 파일을 서버로 전달합니다.",
  },
  {
    id: "detect",
    label: "형식 판별",
    description: "파일 내용과 선택한 형식을 확인합니다.",
  },
  {
    id: "parse",
    label: "파싱/검증",
    description: "업무, 테이블, 컬럼, 제약조건, 관계를 읽고 검증합니다.",
  },
  {
    id: "save-document",
    label: "업무/ERD 저장",
    description: "새 업무 폴더와 ERD 작업 공간을 저장합니다.",
  },
  {
    id: "save-tables",
    label: "테이블 저장",
    description: "테이블 목록을 배치로 저장합니다.",
  },
  {
    id: "save-columns",
    label: "컬럼 저장",
    description: "컬럼 목록을 배치로 저장합니다.",
  },
  {
    id: "save-relations",
    label: "제약/관계 저장",
    description: "제약조건과 관계를 배치로 연결합니다.",
  },
  {
    id: "finish",
    label: "완료 대기",
    description: "결과 화면으로 이동할 준비를 마무리합니다.",
  },
];

export const exportProgressSteps: ExportProgressStep[] = [
  {
    id: "load",
    label: "데이터 조회",
    description: "프로젝트의 업무, 테이블, 컬럼, 관계를 읽고 있습니다.",
  },
  {
    id: "build",
    label: "파일 구성",
    description: "선택한 형식에 맞춰 내보내기 파일을 생성합니다.",
  },
  {
    id: "download",
    label: "다운로드 준비",
    description: "브라우저 다운로드를 준비합니다.",
  },
];

export function getImportProgressStepState(
  pending: boolean,
  activeIndex: number,
  stepIndex: number,
): ImportProgressStepState {
  if (!pending) {
    return "waiting";
  }

  if (stepIndex < activeIndex) {
    return "complete";
  }

  if (stepIndex === activeIndex) {
    return "current";
  }

  return "waiting";
}

export function getNextImportProgressStepIndex(currentIndex: number, stepCount: number) {
  return Math.min(currentIndex + 1, Math.max(stepCount - 1, 0));
}

export function getImportProgressPercent(pending: boolean, activeIndex: number, stepCount: number) {
  if (!pending || stepCount <= 0) {
    return 0;
  }

  return Math.round(((activeIndex + 1) / stepCount) * 100);
}

export function getImportProgressMinimumDurationMs(stepCount: number) {
  return Math.max(stepCount, 1) * importProgressStepIntervalMs;
}

export function isLargeImportPreview(preview: {
  documentCount: number;
  totals: {
    tables: number;
    columns: number;
    relationships: number;
  };
}) {
  return (
    preview.documentCount >= 10
    || preview.totals.tables >= 500
    || preview.totals.columns >= 10_000
    || preview.totals.relationships >= 1_000
  );
}
