import { CalendarDays, CheckCircle2, ChevronDown, Sparkles, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format/date";
import type { ReleaseNote, ReleaseNoteSection, ReleaseNoteSectionType } from "./release-notes-types";

type ReleaseNotesListProps = {
  releases: ReleaseNote[];
};

const sectionOrder: ReleaseNoteSectionType[] = ["feature", "improvement", "fix"];

const sectionToneMap = {
  feature: "blue",
  improvement: "green",
  fix: "orange",
} satisfies Record<ReleaseNoteSectionType, "blue" | "green" | "orange">;

const sectionIconMap = {
  feature: Sparkles,
  improvement: Wrench,
  fix: CheckCircle2,
} satisfies Record<ReleaseNoteSectionType, typeof Sparkles>;

export function ReleaseNotesList({ releases }: ReleaseNotesListProps) {
  const sortedReleases = [...releases].sort(
    (a, b) => new Date(b.releasedAt).getTime() - new Date(a.releasedAt).getTime(),
  );

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <header className="border-b border-border-subtle pb-5">
        <h1 className="text-2xl font-bold text-text-primary">업데이트</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-text-secondary">
          최근 업데이트에서 달라진 점과 개선된 내용을 한눈에 확인할 수 있습니다.
        </p>
      </header>

      {sortedReleases.length === 0 ? (
        <section className="rounded-md border border-border-subtle bg-surface p-8 text-center">
          <h2 className="text-base font-semibold text-text-primary">아직 공개된 업데이트가 없습니다.</h2>
          <p className="mt-2 text-sm text-text-secondary">새 배포가 공개되면 이 화면에서 변경사항을 확인할 수 있습니다.</p>
        </section>
      ) : (
        <div className="flex flex-col gap-4">
          {sortedReleases.map((release) => (
            <details className="group rounded-md border border-border-subtle bg-surface" key={release.version}>
              <summary className="flex cursor-pointer list-none flex-col gap-4 p-5 marker:hidden sm:flex-row sm:items-start sm:justify-between [&::-webkit-details-marker]:hidden">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-accent">{release.version}</p>
                    <p className="inline-flex items-center gap-1.5 text-xs text-text-muted">
                      <CalendarDays aria-hidden size={14} />
                      {formatDateTime(new Date(release.releasedAt))}
                    </p>
                  </div>
                  <h2 className="mt-1 text-lg font-semibold text-text-primary">{release.title}</h2>
                  <p className="mt-2 text-sm leading-6 text-text-secondary">{release.summary}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {sortSections(release.sections).map((section) => {
                      const Icon = sectionIconMap[section.type];

                      return (
                        <Badge className="gap-1" key={`${release.version}-${section.type}-summary`} tone={sectionToneMap[section.type]}>
                          <Icon aria-hidden size={13} />
                          {section.title} {section.items.length}건
                        </Badge>
                      );
                    })}
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-text-secondary">
                  자세히 보기
                  <ChevronDown aria-hidden className="transition group-open:rotate-180" size={16} />
                </span>
              </summary>

              <div className="flex flex-col gap-4 border-t border-border-subtle px-5 pb-5 pt-4">
                {sortSections(release.sections).map((section) => {
                  const Icon = sectionIconMap[section.type];

                  return (
                    <section className="min-w-0" key={`${release.version}-${section.type}`}>
                      <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-text-primary">
                        <Badge className="gap-1" tone={sectionToneMap[section.type]}>
                          <Icon aria-hidden size={13} />
                          {section.title}
                        </Badge>
                      </h3>
                      <ul className="mt-2 space-y-2 text-sm leading-6 text-text-secondary">
                        {section.items.map((item) => (
                          <li className="pl-3 before:-ml-3 before:pr-2 before:text-text-muted before:content-['-']" key={item}>
                            {item}
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </div>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}

function sortSections(sections: ReleaseNoteSection[]) {
  return [...sections].sort((a, b) => sectionOrder.indexOf(a.type) - sectionOrder.indexOf(b.type));
}
