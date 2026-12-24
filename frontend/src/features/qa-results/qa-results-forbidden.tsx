import { Lock } from "lucide-react";
import { LoadingLink } from "@/components/ui/loading-link";

export function QaResultsForbiddenState() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center rounded-md border border-border-subtle bg-surface px-6 py-12 text-center">
      <div className="flex size-11 items-center justify-center rounded-full bg-surface-muted text-text-secondary">
        <Lock aria-hidden size={20} />
      </div>
      <h1 className="mt-4 text-lg font-semibold text-text-primary">QA 결과 조회 권한이 없습니다</h1>
      <p className="mt-2 text-sm text-text-secondary">
        QA 결과 조회 화면은 내부 검토 권한이 부여된 로그인 사용자만 접근할 수 있습니다.
      </p>
      <LoadingLink
        className="mt-5 inline-flex h-9 items-center rounded-md bg-accent px-4 text-sm font-medium text-white hover:bg-blue-700"
        href="/projects"
        loadingDescription="프로젝트 목록으로 이동하고 있습니다."
      >
        프로젝트 목록으로 이동
      </LoadingLink>
    </div>
  );
}
