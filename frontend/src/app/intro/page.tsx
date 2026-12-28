import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/components/ui/brand-logo";
import { getCurrentSession } from "@/server/auth/session";
import {
  ArrowRight,
  Asterisk,
  CheckCircle2,
  CircleUserRound,
  Clock3,
  Database,
  FileCode2,
  FolderClosed,
  FolderOpen,
  FolderTree,
  GitBranch,
  Hand,
  History,
  House,
  KeyRound,
  LockKeyhole,
  MoreHorizontal,
  MousePointer2,
  Network,
  PanelLeftClose,
  Redo2,
  Search,
  Share2,
  Sparkles,
  Table2,
  Type,
  Undo2,
  UsersRound,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Web ERD 소개",
  description: "웹 기반 ERD 설계 작업공간 Web ERD 소개 페이지",
};

const productStorySections = [
  {
    title: "클라우드 기반 설계",
    description: "설치 없이 브라우저에서 프로젝트, 업무 폴더, 테이블 구조를 바로 정리합니다.",
    icon: Database,
  },
  {
    title: "팀 협업 중심",
    description: "소유자와 편집자 권한, 변경 이력, 접속자 상태를 같은 작업 맥락에서 확인합니다.",
    icon: UsersRound,
  },
  {
    title: "검토와 공유",
    description: "읽기 전용 공유 링크로 외부 검토자가 같은 캔버스를 안전하게 확인합니다.",
    icon: Share2,
  },
];

const builderFeatures = [
  {
    title: "시각적 모델링",
    description: "테이블을 캔버스에 배치하고 관계선을 이어 도메인 구조를 빠르게 파악합니다.",
    icon: MousePointer2,
  },
  {
    title: "업무별 작업 공간",
    description: "업무 폴더 단위로 큰 ERD를 나누고, 검색으로 테이블과 컬럼을 바로 찾습니다.",
    icon: FolderTree,
  },
  {
    title: "변경 흐름 관리",
    description: "프로젝트 변경 이력과 자동 저장 상태를 통해 설계 변경 흐름을 놓치지 않습니다.",
    icon: History,
  },
];

const collaborationPoints = [
  "프로젝트 멤버와 현재 접속자를 같은 헤더에서 확인",
  "편집자와 공유 링크 뷰어를 분리한 권한 기반 검토",
  "업무 폴더별 ERD를 팀 기준으로 나누어 관리",
  "테이블 상세 레이어에서 컬럼, 제약조건, 관계를 함께 검토",
];

const workflowSteps = [
  {
    title: "프로젝트 생성",
    description: "서비스나 제품 단위로 프로젝트를 만들고 DBMS 기준을 정합니다.",
    icon: Sparkles,
  },
  {
    title: "업무 폴더 구성",
    description: "도메인이나 기능 단위로 업무 폴더를 나눠 큰 ERD를 작게 관리합니다.",
    icon: FolderTree,
  },
  {
    title: "ERD 편집",
    description: "테이블, 컬럼, 제약조건, 관계선을 캔버스에서 바로 설계합니다.",
    icon: Table2,
  },
  {
    title: "공유 링크 검토",
    description: "외부 검토자는 읽기 전용 링크로 ERD를 보고 필요한 크기로 펼쳐 확인합니다.",
    icon: LockKeyhole,
  },
];

const previewHighlights = [
  { label: "자동 저장", value: "저장됨 · 방금", icon: Clock3, tone: "text-success" },
  { label: "권한", value: "편집자", icon: LockKeyhole, tone: "text-accent" },
  { label: "공유", value: "읽기 전용 링크", icon: Share2, tone: "text-draft-gold" },
];

type PreviewColumn = {
  isPrimaryKey?: boolean;
  name: string;
  notNull?: boolean;
  type: string;
};

const tableNodes: Array<{
  className: string;
  columns: PreviewColumn[];
  label: string;
  name: string;
  selected?: boolean;
}> = [
  {
    name: "orders",
    label: "주문",
    className: "left-[53%] top-[15%] w-60",
    selected: true,
    columns: [
      { name: "order_id", type: "bigint", isPrimaryKey: true, notNull: true },
      { name: "customer_id", type: "bigint", notNull: true },
      { name: "ordered_at", type: "timestamptz", notNull: true },
    ],
  },
  {
    name: "customers",
    label: "고객",
    className: "right-[4%] top-[11%] w-56",
    columns: [
      { name: "customer_id", type: "bigint", isPrimaryKey: true, notNull: true },
      { name: "email", type: "varchar(120)", notNull: true },
      { name: "name", type: "varchar(60)", notNull: true },
    ],
  },
  {
    name: "payments",
    label: "결제",
    className: "left-[51%] bottom-[15%] w-56",
    columns: [
      { name: "payment_id", type: "bigint", isPrimaryKey: true, notNull: true },
      { name: "order_id", type: "bigint", notNull: true },
      { name: "amount", type: "numeric(12,0)", notNull: true },
    ],
  },
  {
    name: "order_items",
    label: "주문 상품",
    className: "right-[6%] bottom-[16%] w-60",
    columns: [
      { name: "item_id", type: "bigint", isPrimaryKey: true, notNull: true },
      { name: "order_id", type: "bigint", notNull: true },
      { name: "product_id", type: "bigint", notNull: true },
    ],
  },
];

export default async function IntroPage() {
  let isAuthenticated = false;

  // 세션 조회 실패 시에도 소개 페이지가 깨지지 않도록 비로그인 상태로 폴백한다.
  try {
    const session = await getCurrentSession();
    isAuthenticated = Boolean(session?.user?.id);
  } catch {
    isAuthenticated = false;
  }

  return (
    <main className="theme-light-only min-h-dvh bg-background text-text-primary">
      <header className="fixed inset-x-0 top-0 z-40 border-b border-border-subtle bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
          <Link className="inline-flex shrink-0 items-center gap-2.5" href="/intro" aria-label="Web ERD 소개">
            <span className="inline-flex size-9 items-center justify-center rounded-[7px] border border-border-subtle bg-surface shadow-[0_1px_2px_rgb(20_25_35/6%)]">
              <BrandLogo className="shrink-0" imageClassName="size-8" priority showWordmark={false} variant="header" />
            </span>
            <span className="text-base font-bold tracking-[-0.02em] text-text-primary">Web ERD</span>
          </Link>
          <nav className="hidden items-center gap-1 text-sm font-medium text-text-secondary md:flex" aria-label="소개 페이지 섹션">
            <a className="rounded-md px-3 py-2 transition-colors hover:bg-surface-muted hover:text-text-primary" href="#overview">제품 소개</a>
            <a className="rounded-md px-3 py-2 transition-colors hover:bg-surface-muted hover:text-text-primary" href="#erd-design">ERD 설계</a>
            <a className="rounded-md px-3 py-2 transition-colors hover:bg-surface-muted hover:text-text-primary" href="#workflow">사용 흐름</a>
            <a className="rounded-md px-3 py-2 transition-colors hover:bg-surface-muted hover:text-text-primary" href="#getting-started">시작하기</a>
          </nav>
          <div className="inline-flex shrink-0 items-center gap-2">
            {isAuthenticated ? (
              <Link
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-accent px-3.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
                href="/projects"
              >
                프로젝트 진입
                <ArrowRight size={15} aria-hidden />
              </Link>
            ) : (
              <Link
                className="inline-flex h-9 items-center justify-center rounded-md bg-accent px-3.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
                href="/login"
              >
                로그인
              </Link>
            )}
          </div>
        </div>
      </header>

      <section className="relative isolate flex min-h-[90svh] overflow-hidden border-b border-border bg-background pt-14">
        <ErdHeroScene />
        <div className="relative z-10 mx-auto grid w-full max-w-[1440px] content-center px-4 py-16 sm:px-6 lg:py-24">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-2 rounded-[5px] border border-border bg-surface/95 px-3 py-1 text-xs font-semibold text-text-secondary shadow-[0_1px_2px_rgb(20_25_35/6%)]">
              <Network size={14} className="text-draft-gold" aria-hidden />
              웹 ERD 작업 공간
            </p>
            <h1 className="mt-5 max-w-2xl text-4xl font-bold leading-[1.16] tracking-[-0.03em] text-text-primary sm:text-5xl lg:text-[3.5rem]">
              웹 기반 ERD 설계와<br />
              <span className="text-accent">프로젝트 협업 도구</span>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-text-secondary sm:text-[17px]">
              Web ERD는 프로젝트별 데이터 구조를 테이블, 컬럼, 관계, 업무 폴더 단위로 관리하고 팀원과 읽기 전용 링크로 함께 검토할 수 있게 돕습니다.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {isAuthenticated ? (
                <Link
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-accent px-5 text-sm font-semibold text-white shadow-[0_2px_8px_rgb(29_78_216/22%)] transition-colors hover:bg-accent-hover"
                  href="/projects"
                >
                  프로젝트 진입
                  <ArrowRight size={16} aria-hidden />
                </Link>
              ) : (
                <Link
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-accent px-5 text-sm font-semibold text-white shadow-[0_2px_8px_rgb(29_78_216/22%)] transition-colors hover:bg-accent-hover"
                  href="/login"
                >
                  로그인
                </Link>
              )}
            </div>
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-14 bg-gradient-to-t from-background to-transparent" />
      </section>

      <section id="overview" className="border-b border-border-subtle bg-background px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-[1440px]">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-draft-gold">제품 소개</p>
            <h2 className="mt-2.5 text-3xl font-bold tracking-[-0.025em] sm:text-4xl">설계부터 공유까지 한곳에서 관리합니다</h2>
            <p className="mt-4 text-base leading-7 text-text-secondary">
              Web ERD는 프로젝트의 데이터 구조를 업무 단위로 정리하고, 팀과 같은 화면에서 검토할 수 있게 돕는 웹 기반 ERD 설계 작업공간입니다.
            </p>
          </div>
          {/* 도면 명세서 감성의 일체형 3단 분할 패널 */}
          <div className="mt-12 grid divide-y divide-border-subtle overflow-hidden rounded-lg border border-border bg-surface md:grid-cols-3 md:divide-x md:divide-y-0">
            {productStorySections.map((section) => (
              <article className="p-7 transition-colors hover:bg-surface-muted/45" key={section.title}>
                <span className="inline-flex size-10 items-center justify-center rounded-md border border-border-subtle bg-background text-accent">
                  <section.icon size={20} aria-hidden />
                </span>
                <h3 className="mt-5 text-lg font-bold tracking-[-0.015em]">{section.title}</h3>
                <p className="mt-2.5 text-sm leading-6 text-text-secondary">{section.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="erd-design" className="border-b border-border-subtle bg-surface px-4 py-20 sm:px-6">
        <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:items-center">
          <div className="min-h-[26rem] overflow-hidden rounded-lg border border-border bg-background shadow-[0_10px_28px_rgb(20_25_35/8%)]">
            <CompactCanvasPreview />
          </div>
          <div>
            <p className="text-xs font-semibold text-accent">ERD 설계</p>
            <h2 className="mt-2.5 text-3xl font-bold tracking-[-0.025em] sm:text-4xl">캔버스에서 구조를 직접 설계합니다</h2>
            <p className="mt-4 text-sm leading-6 text-text-secondary">
              업무 폴더, 테이블 노드, 관계선을 한 화면에서 다루며 데이터 구조를 시각적으로 정리합니다.
            </p>
            <div className="mt-8 divide-y divide-border-subtle border-y border-border-subtle">
              {builderFeatures.map((feature) => (
                <div className="flex gap-4 py-5" key={feature.title}>
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-background text-text-primary">
                    <feature.icon size={17} aria-hidden />
                  </span>
                  <div>
                    <h3 className="text-base font-bold tracking-[-0.01em]">{feature.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-text-secondary">{feature.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="collaboration" className="border-b border-border-subtle bg-background px-4 py-20 sm:px-6">
        <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center">
          <div>
            <p className="text-xs font-semibold text-success">협업 검토</p>
            <h2 className="mt-2.5 text-3xl font-bold tracking-[-0.025em] sm:text-4xl">팀과 함께 검토하는 설계 화면</h2>
            <p className="mt-4 text-sm leading-6 text-text-secondary">
              설계 화면 안에서 권한, 변경 이력, 공유 상태를 함께 확인하며 구조 검토에 필요한 맥락을 놓치지 않습니다.
            </p>
            <ul className="mt-8 grid gap-3.5">
              {collaborationPoints.map((point) => (
                <li className="flex items-start gap-3 text-sm font-medium text-text-primary" key={point}>
                  <CheckCircle2 className="mt-0.5 shrink-0 text-success" size={17} aria-hidden />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="relative min-h-[24rem] overflow-hidden rounded-lg border border-border bg-surface shadow-[0_8px_24px_rgb(20_25_35/7%)]">
            <CollaborationCanvasPreview />
          </div>
        </div>
      </section>

      <section id="workflow" className="border-b border-border-subtle bg-surface px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-[1440px]">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-draft-gold">사용 흐름</p>
            <h2 className="mt-2.5 text-2xl font-bold tracking-[-0.02em] sm:text-3xl">프로젝트 진입 후 바로 설계 흐름을 이어갑니다.</h2>
          </div>
          <div className="mt-10 grid divide-y divide-border-subtle overflow-hidden rounded-lg border border-border bg-background md:grid-cols-4 md:divide-x md:divide-y-0">
            {workflowSteps.map((step) => (
              <article className="p-6" key={step.title}>
                <span className="inline-flex size-9 items-center justify-center rounded-md border border-border-subtle bg-surface text-text-primary">
                  <step.icon size={17} aria-hidden />
                </span>
                <h3 className="mt-4 text-base font-bold tracking-[-0.01em]">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-text-secondary">{step.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 딥 잉크 도면 배경으로 실제 작업 화면 프리뷰를 선명하게 대비시키는 마무리 섹션 */}
      <section id="getting-started" className="relative overflow-hidden bg-[#141923] px-4 py-20 text-[#f3f1eb] sm:px-6">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "linear-gradient(90deg, rgba(226, 172, 68, 0.25) 1px, transparent 1px), linear-gradient(180deg, rgba(226, 172, 68, 0.25) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
          }}
          aria-hidden
        />
        <div className="relative mx-auto grid max-w-[1440px] gap-10 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:items-center">
          <div>
            <p className="text-xs font-semibold text-[#e2ac44]">시작하기</p>
            <h2 className="mt-2.5 text-3xl font-bold tracking-[-0.025em] sm:text-4xl">프로젝트에서 바로 설계를 시작하세요</h2>
            <p className="mt-4 text-sm leading-6 text-[#c6c9d1]">
              로그인 후 프로젝트 목록으로 이동해 새 ERD를 만들거나 기존 설계 화면으로 이어갈 수 있습니다.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {isAuthenticated ? (
                <Link
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-[#f6f4ef] px-5 text-sm font-bold text-[#141923] transition-colors hover:bg-[#ece8df]"
                  href="/projects"
                >
                  프로젝트 진입
                  <ArrowRight size={16} aria-hidden />
                </Link>
              ) : (
                <Link
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-[#f6f4ef] px-5 text-sm font-bold text-[#141923] transition-colors hover:bg-[#ece8df]"
                  href="/login"
                >
                  로그인
                  <ArrowRight size={16} aria-hidden />
                </Link>
              )}
            </div>
          </div>
          <div className="min-h-[25rem] overflow-hidden rounded-lg border border-white/15 bg-surface text-text-primary shadow-[0_24px_56px_rgb(0_0_0/42%)]">
            <FinalCanvasPreview />
          </div>
        </div>
      </section>
    </main>
  );
}

function ErdHeroScene() {
  return (
    <div className="drafting-grid-bg absolute inset-0 z-0 opacity-90" aria-hidden>
      {/* 좌측 텍스트 가독성을 확보하는 부드러운 용지 그라데이션 마스크 */}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(246,244,239,0.96)_0%,rgba(246,244,239,0.88)_44%,rgba(246,244,239,0.28)_75%,rgba(246,244,239,0.12)_100%)]" />
      {/* 실제 ERD 캔버스의 직교 관계선과 1:N 까마귀발 마커 */}
      <svg className="absolute inset-0 hidden h-full w-full sm:block" viewBox="0 0 1200 720" preserveAspectRatio="none">
        <path d="M876 168 L930 168 L930 138 L954 138" fill="none" stroke="#64748b" strokeWidth="1.6" />
        <path d="M888 162 L876 168 L888 174" fill="none" stroke="#64748b" strokeWidth="1.6" />
        <line x1="946" y1="131" x2="946" y2="145" stroke="#64748b" strokeWidth="1.6" />
        <path d="M748 250 L748 486" fill="none" stroke="#1d4ed8" strokeWidth="1.8" />
        <line x1="741" y1="262" x2="755" y2="262" stroke="#1d4ed8" strokeWidth="1.8" />
        <path d="M742 474 L748 486 L754 474" fill="none" stroke="#1d4ed8" strokeWidth="1.8" />
        <path d="M876 218 L992 218 L992 478" fill="none" stroke="#64748b" strokeWidth="1.6" />
        <line x1="888" y1="211" x2="888" y2="225" stroke="#64748b" strokeWidth="1.6" />
        <path d="M986 466 L992 478 L998 466" fill="none" stroke="#64748b" strokeWidth="1.6" />
      </svg>
      {tableNodes.map((node) => (
        <PreviewTableNode
          className={`hidden sm:block ${node.className}`}
          columns={node.columns}
          key={node.name}
          label={node.label}
          name={node.name}
          selected={node.selected}
        />
      ))}
    </div>
  );
}

function CompactCanvasPreview() {
  return (
    <div className="grid h-full min-h-[26rem] grid-cols-1 bg-background text-xs sm:grid-cols-[10.5rem_2.75rem_minmax(0,1fr)]">
      <aside className="hidden border-r border-border-subtle bg-surface sm:block">
        <div className="border-b border-border-subtle p-2.5">
          <div className="grid grid-cols-2 gap-1.5">
            <span className="inline-flex h-7 items-center justify-center gap-1 rounded-md bg-accent px-1.5 text-[11px] font-semibold text-white">
              <FolderTree size={12} aria-hidden />
              업무
            </span>
            <span className="inline-flex h-7 items-center justify-center gap-1 rounded-md border border-border-subtle bg-surface px-1.5 text-[11px] font-semibold text-text-secondary">
              <FileCode2 size={12} aria-hidden />
              DDL
            </span>
          </div>
          <div className="mt-2 flex h-7 items-center gap-1.5 rounded-md border border-border-subtle bg-surface px-2 text-[11px] text-text-muted">
            <Search size={12} aria-hidden />
            <span>테이블 검색</span>
          </div>
        </div>
        <div className="divide-y divide-border-subtle">
          {[
            { name: "주문", desc: "주문·결제 도메인", count: 3, active: true },
            { name: "회원", desc: "고객 계정 관리", count: 4, active: false },
            { name: "정산", desc: "매출 집계", count: 2, active: false },
          ].map((folder) => (
            <div className={`px-2.5 py-2.5 ${folder.active ? "bg-accent-muted" : "bg-surface"}`} key={folder.name}>
              <div className="flex items-center justify-between gap-1">
                <span className="flex min-w-0 items-center gap-1.5">
                  {folder.active ? (
                    <FolderOpen size={14} className="shrink-0 text-accent" aria-hidden />
                  ) : (
                    <FolderClosed size={14} className="shrink-0 text-text-secondary" aria-hidden />
                  )}
                  <span className="truncate font-semibold">{folder.name}</span>
                </span>
                <Table2 size={12} className={folder.active ? "text-accent" : "text-text-muted"} aria-hidden />
              </div>
              <p className="mt-0.5 truncate text-[10px] text-text-muted">{folder.desc}</p>
              <p className="mt-0.5 text-[10px] text-text-muted">테이블 {folder.count}개</p>
            </div>
          ))}
        </div>
      </aside>
      <div className="hidden flex-col items-center gap-1.5 border-r border-border-subtle bg-surface-muted py-2.5 sm:flex">
        <span className="inline-flex size-7 items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary">
          <PanelLeftClose size={13} aria-hidden />
        </span>
        <span className="h-px w-full bg-border-subtle" />
        <span className="inline-flex size-7 items-center justify-center rounded-md border border-accent bg-accent-muted text-accent">
          <MousePointer2 size={13} aria-hidden />
        </span>
        <span className="inline-flex size-7 items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary">
          <Hand size={13} aria-hidden />
        </span>
        <span className="inline-flex size-7 items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary">
          <GitBranch size={13} aria-hidden />
        </span>
        <span className="inline-flex size-7 items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary">
          <Type size={13} aria-hidden />
        </span>
        <span className="h-px w-full bg-border-subtle" />
        <span className="inline-flex size-7 items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary">
          <ZoomIn size={13} aria-hidden />
        </span>
        <span className="inline-flex size-7 items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary">
          <ZoomOut size={13} aria-hidden />
        </span>
      </div>
      <div className="drafting-grid-bg relative overflow-hidden">
        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 520 380" preserveAspectRatio="none" aria-hidden>
          <path d="M225 112 L292 112 L292 132 L322 132" fill="none" stroke="#1d4ed8" strokeWidth="1.75" />
          <path d="M235 106 L225 112 L235 118" fill="none" stroke="#1d4ed8" strokeWidth="1.75" />
          <line x1="314" y1="125" x2="314" y2="139" stroke="#1d4ed8" strokeWidth="1.75" />
          <rect x="272" y="101" width="38" height="20" rx="10" fill="#fcfbf8" stroke="#1d4ed8" strokeWidth="1.2" />
          <text x="291" y="114" textAnchor="middle" fontSize="10" fontWeight="600" fill="#1d4ed8">1:N</text>
          <path d="M135 182 L135 280 L198 280" fill="none" stroke="#64748b" strokeWidth="1.6" />
          <line x1="128" y1="194" x2="142" y2="194" stroke="#64748b" strokeWidth="1.6" />
          <path d="M188 274 L198 280 L188 286" fill="none" stroke="#64748b" strokeWidth="1.6" />
        </svg>
        <PreviewTableNode
          className="left-[5%] top-[14%] w-48"
          columns={[
            { name: "order_id", type: "bigint", isPrimaryKey: true, notNull: true },
            { name: "customer_id", type: "bigint", notNull: true },
            { name: "total_amount", type: "numeric", notNull: true },
          ]}
          label="주문"
          name="orders"
          selected
        />
        <PreviewTableNode
          className="right-[4%] top-[20%] w-44"
          columns={[
            { name: "customer_id", type: "bigint", isPrimaryKey: true, notNull: true },
            { name: "email", type: "varchar" },
            { name: "name", type: "varchar" },
          ]}
          label="고객"
          name="customers"
        />
        <PreviewTableNode
          className="left-[38%] bottom-[10%] w-48"
          columns={[
            { name: "item_id", type: "bigint", isPrimaryKey: true, notNull: true },
            { name: "order_id", type: "bigint", notNull: true },
            { name: "quantity", type: "int", notNull: true },
          ]}
          label="주문 상품"
          name="order_items"
        />
      </div>
    </div>
  );
}

function CollaborationCanvasPreview() {
  return (
    <div className="drafting-grid-bg relative h-full min-h-[24rem] overflow-hidden p-5">
      {/* 관계선을 테이블 노드 아래 레이어에 배치해 텍스트를 가리지 않게 한다 */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 640 380" preserveAspectRatio="none" aria-hidden>
        <path d="M292 178 L344 178 L344 238 L378 238" fill="none" stroke="#1d4ed8" strokeWidth="1.75" />
        <path d="M302 172 L292 178 L302 184" fill="none" stroke="#1d4ed8" strokeWidth="1.75" />
        <line x1="370" y1="231" x2="370" y2="245" stroke="#1d4ed8" strokeWidth="1.75" />
        <rect x="325" y="196" width="38" height="20" rx="10" fill="#fcfbf8" stroke="#1d4ed8" strokeWidth="1.2" />
        <text x="344" y="209" textAnchor="middle" fontSize="10" fontWeight="600" fill="#1d4ed8">1:N</text>
      </svg>
      <div className="absolute left-5 top-5 rounded-md border border-border-subtle bg-surface px-3 py-2 shadow-sm">
        <p className="text-xs font-bold">현재 접속자</p>
        <div className="mt-2 flex -space-x-2">
          {["K", "M", "J"].map((name, index) => (
            <span
              className={`inline-flex size-7 items-center justify-center rounded-full border-2 border-surface text-[11px] font-bold text-white ${
                index === 0 ? "bg-accent" : index === 1 ? "bg-success" : "bg-draft-gold"
              }`}
              key={name}
            >
              {name}
            </span>
          ))}
        </div>
      </div>
      <div className="absolute right-5 top-5 rounded-md border border-border-subtle bg-surface px-3 py-2 shadow-sm">
        <p className="flex items-center gap-1.5 text-xs font-bold">
          <span className="size-2 rounded-full bg-success" aria-hidden />
          김민수 · 편집 중
        </p>
        <p className="mt-0.5 font-mono text-[11px] text-text-muted">orders 테이블 검토</p>
      </div>
      <PreviewTableNode
        className="left-[8%] top-[33%] w-52"
        columns={[
          { name: "order_id", type: "bigint", isPrimaryKey: true, notNull: true },
          { name: "customer_id", type: "bigint", notNull: true },
          { name: "total_amount", type: "numeric" },
        ]}
        label="주문"
        name="orders"
        selected
      />
      <PreviewTableNode
        className="right-[8%] bottom-[16%] w-52"
        columns={[
          { name: "customer_id", type: "bigint", isPrimaryKey: true, notNull: true },
          { name: "email", type: "varchar(120)", notNull: true },
          { name: "name", type: "varchar(60)" },
        ]}
        label="고객"
        name="customers"
      />
      <div className="absolute bottom-5 left-5 rounded-md border border-border-subtle bg-surface px-3 py-2 shadow-sm">
        <p className="text-xs font-bold text-accent">공유 링크 뷰어</p>
        <p className="mt-0.5 text-[11px] text-text-muted">읽기 전용으로 같은 캔버스 확인</p>
      </div>
    </div>
  );
}

function FinalCanvasPreview() {
  return (
    <div className="h-full min-h-[25rem]">
      <ProjectDetailPreview />
    </div>
  );
}

function ProjectDetailPreview() {
  const folders = [
    { name: "주문", description: "주문·결제 도메인", count: 3, active: true },
    { name: "회원", description: "고객 계정", count: 4, active: false },
    { name: "정산", description: "매출 정산", count: 2, active: false },
  ];
  const tables = [
    { label: "주문", name: "orders", columns: 8, active: true },
    { label: "고객", name: "customers", columns: 6, active: false },
    { label: "주문 상품", name: "order_items", columns: 7, active: false },
  ];
  const tools = [
    { label: "선택", icon: MousePointer2, active: true },
    { label: "이동", icon: Hand, active: false },
    { label: "관계", icon: GitBranch, active: false },
    { label: "텍스트", icon: Type, active: false },
  ];

  return (
    <div className="flex h-full min-h-[34rem] flex-col bg-background text-xs">
      <div className="flex h-9 items-center justify-between border-b border-border-subtle bg-surface-muted px-3">
        <div className="flex items-center gap-1.5" aria-hidden>
          <span className="size-2.5 rounded-full bg-danger/80" />
          <span className="size-2.5 rounded-full bg-draft-gold" />
          <span className="size-2.5 rounded-full bg-success/80" />
        </div>
        <p className="truncate px-3 text-[11px] font-semibold text-text-muted">브라우저형 미리보기 · 실제 프로젝트 상세 축약</p>
        <span className="hidden rounded-[5px] border border-border-subtle bg-surface px-2 py-0.5 font-mono text-[10px] font-medium text-text-muted sm:inline-flex">Live preview</span>
      </div>
      <div className="flex h-14 items-center justify-between gap-3 border-b border-border-subtle bg-surface px-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-text-secondary">
            <House size={17} aria-hidden />
          </span>
          <div className="min-w-0 rounded-md px-2 py-1.5">
            <p className="truncate text-sm font-bold">Commerce ERD</p>
            <p className="truncate text-[11px] text-text-muted">PostgreSQL · 편집자 · 저장됨 · 방금</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className="hidden rounded-[5px] border border-[var(--success-border)] bg-[var(--success-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--success-text)] sm:inline-flex">접속 2</span>
          <span className="inline-flex size-8 items-center justify-center rounded-md text-text-secondary">
            <History size={16} aria-hidden />
          </span>
          <span className="inline-flex size-8 items-center justify-center rounded-md text-text-secondary">
            <Share2 size={16} aria-hidden />
          </span>
          <span className="inline-flex size-8 items-center justify-center rounded-md text-text-secondary">
            <CircleUserRound size={17} aria-hidden />
          </span>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[12.5rem_2.75rem_minmax(0,1fr)] max-sm:grid-cols-[9rem_2.5rem_minmax(18rem,1fr)]">
        <aside className="min-h-0 overflow-hidden border-r border-border-subtle bg-surface">
          <div className="border-b border-border-subtle p-3">
            <div className="grid grid-cols-2 gap-2">
              <span className="inline-flex h-8 items-center justify-center gap-1 whitespace-nowrap rounded-md bg-accent px-2 text-[11px] font-semibold text-white">
                <FolderTree size={13} aria-hidden />
                업무
              </span>
              <span className="inline-flex h-8 items-center justify-center gap-1 whitespace-nowrap rounded-md border border-border-subtle bg-surface px-2 text-[11px] font-semibold text-text-secondary">
                <FileCode2 size={13} aria-hidden />
                DDL
              </span>
            </div>
            <div className="mt-2.5 flex h-8 items-center gap-2 rounded-md border border-border-subtle bg-surface px-2 text-text-muted">
              <Search size={13} aria-hidden />
              <span>테이블 검색</span>
            </div>
          </div>
          <div className="divide-y divide-border-subtle">
            {folders.map((folder) => (
              <div className={`${folder.active ? "bg-accent-muted pb-2.5" : "bg-surface"}`} key={folder.name}>
                <div className="flex items-start justify-between gap-2 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 font-semibold">
                      {folder.active ? (
                        <FolderOpen size={14} className="shrink-0 text-accent" aria-hidden />
                      ) : (
                        <FolderClosed size={14} className="shrink-0 text-text-secondary" aria-hidden />
                      )}
                      <span className="truncate">{folder.name}</span>
                    </p>
                    <p className="mt-0.5 truncate text-[10px] text-text-muted">{folder.description}</p>
                    <p className="mt-0.5 text-[10px] text-text-muted">테이블 {folder.count}개</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 text-text-muted">
                    <Table2 size={13} className={folder.active ? "text-accent" : ""} aria-hidden />
                    <MoreHorizontal size={13} aria-hidden />
                  </div>
                </div>
                {folder.active ? (
                  <div className="mx-2.5 rounded-md border border-border-subtle bg-surface">
                    <div className="border-b border-border-subtle px-2.5 py-1.5">
                      <p className="text-[10px] font-semibold text-text-secondary">테이블 · {tables.length}개</p>
                    </div>
                    <div className="space-y-1 p-1.5">
                      {tables.map((table) => (
                        <div
                          className={`rounded-md px-2 py-1.5 ${
                            table.active ? "bg-accent-muted text-accent" : "bg-surface"
                          }`}
                          key={table.name}
                        >
                          <p className="truncate text-[11px] font-semibold">{table.label}</p>
                          <p className="truncate font-mono text-[10px] text-text-muted">
                            {table.name} · 컬럼 {table.columns}개
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </aside>

        {/* 실제 프로젝트와 동일한 좌측 캔버스 조작 툴바 구성 */}
        <div className="flex flex-col items-center gap-1.5 border-r border-border-subtle bg-surface-muted py-2.5">
          <span
            className="inline-flex size-8 items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary"
            title="업무 폴더 패널 접기"
          >
            <PanelLeftClose size={14} aria-hidden />
          </span>
          <span className="h-px w-full bg-border-subtle" />
          {tools.map((tool) => (
            <span
              className={`inline-flex size-8 items-center justify-center rounded-md border ${
                tool.active
                  ? "border-accent bg-accent-muted text-accent"
                  : "border-border-subtle bg-surface text-text-secondary"
              }`}
              key={tool.label}
              title={`캔버스 도구: ${tool.label}`}
            >
              <tool.icon size={14} aria-hidden />
            </span>
          ))}
          <span className="h-px w-full bg-border-subtle" />
          <span className="inline-flex size-8 items-center justify-center rounded-md border border-border-subtle bg-surface text-text-muted opacity-55">
            <Undo2 size={14} aria-hidden />
          </span>
          <span className="inline-flex size-8 items-center justify-center rounded-md border border-border-subtle bg-surface text-text-muted opacity-55">
            <Redo2 size={14} aria-hidden />
          </span>
          <span className="h-px w-full bg-border-subtle" />
          <span className="inline-flex size-8 items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary">
            <ZoomIn size={14} aria-hidden />
          </span>
          <span className="inline-flex size-8 items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary">
            <ZoomOut size={14} aria-hidden />
          </span>
        </div>

        <div className="drafting-grid-bg relative min-h-0 overflow-hidden">
          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 640 440" preserveAspectRatio="none" aria-hidden>
            <path d="M250 154 L310 154 L310 170 L360 170" fill="none" stroke="#1d4ed8" strokeWidth="1.75" />
            <path d="M260 148 L250 154 L260 160" fill="none" stroke="#1d4ed8" strokeWidth="1.75" />
            <line x1="352" y1="163" x2="352" y2="177" stroke="#1d4ed8" strokeWidth="1.75" />
            <rect x="291" y="151" width="38" height="20" rx="10" fill="#fcfbf8" stroke="#1d4ed8" strokeWidth="1.2" />
            <text x="310" y="164" textAnchor="middle" fontSize="10" fontWeight="600" fill="#1d4ed8">1:N</text>
            <path d="M168 232 L168 344 L212 344" fill="none" stroke="#64748b" strokeWidth="1.6" />
            <line x1="161" y1="244" x2="175" y2="244" stroke="#64748b" strokeWidth="1.6" />
            <path d="M202 338 L212 344 L202 350" fill="none" stroke="#64748b" strokeWidth="1.6" />
          </svg>

          <div className="absolute left-4 top-4 flex flex-wrap gap-2">
            {previewHighlights.map((highlight) => (
              <span className="inline-flex items-center gap-1.5 rounded-[5px] border border-border-subtle bg-surface/95 px-2.5 py-1 text-[10px] font-semibold shadow-sm" key={highlight.label}>
                <highlight.icon size={12} className={highlight.tone} aria-hidden />
                {highlight.label}
              </span>
            ))}
          </div>

          <PreviewTableNode
            className="left-[5%] top-[21%] w-52"
            columns={[
              { name: "order_id", type: "bigint", isPrimaryKey: true, notNull: true },
              { name: "customer_id", type: "bigint", notNull: true },
              { name: "ordered_at", type: "timestamptz", notNull: true },
              { name: "total_amount", type: "numeric(12,0)" },
            ]}
            label="주문"
            name="orders"
            selected
          />
          <PreviewTableNode
            className="right-[6%] top-[26%] w-52"
            columns={[
              { name: "customer_id", type: "bigint", isPrimaryKey: true, notNull: true },
              { name: "email", type: "varchar(120)", notNull: true },
              { name: "name", type: "varchar(60)" },
            ]}
            label="고객"
            name="customers"
          />
          <PreviewTableNode
            className="left-[31%] bottom-[11%] w-52"
            columns={[
              { name: "item_id", type: "bigint", isPrimaryKey: true, notNull: true },
              { name: "order_id", type: "bigint", notNull: true },
              { name: "quantity", type: "int", notNull: true },
            ]}
            label="주문 상품"
            name="order_items"
          />

          <div className="absolute right-4 top-4 w-48 rounded-md border border-border-subtle bg-surface/96 shadow-sm max-md:hidden">
            <div className="border-b border-border-subtle px-3 py-2">
              <p className="font-bold">테이블 상세 레이어</p>
              <p className="mt-0.5 font-mono text-[10px] text-text-muted">orders · 주문</p>
            </div>
            <div className="grid grid-cols-3 border-b border-border-subtle text-center text-[10px] font-semibold">
              <span className="bg-accent-muted py-1.5 text-accent">컬럼</span>
              <span className="py-1.5 text-text-muted">제약</span>
              <span className="py-1.5 text-text-muted">관계</span>
            </div>
            <div className="space-y-1 p-2.5">
              {["order_id · bigint", "customer_id · bigint", "ordered_at · timestamptz"].map((column) => (
                <div className="rounded border border-border-subtle bg-background px-2 py-1 font-mono text-[10px]" key={column}>
                  {column}
                </div>
              ))}
            </div>
          </div>

          <div className="absolute bottom-4 right-4 w-36 rounded-md border border-border-subtle bg-surface/96 p-2 shadow-sm">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-semibold">미니맵</span>
              <span className="font-mono text-[10px] text-text-muted">100%</span>
            </div>
            <div className="relative h-16 rounded border border-border-subtle bg-surface-muted/70">
              <span className="absolute left-3 top-2.5 h-3.5 w-7 rounded-[2px] border border-accent bg-accent-muted" />
              <span className="absolute right-4 top-3.5 h-3.5 w-7 rounded-[2px] border border-border bg-surface" />
              <span className="absolute bottom-2.5 left-9 h-3.5 w-8 rounded-[2px] border border-border bg-surface" />
              <span className="absolute inset-2 rounded border border-accent/80" />
            </div>
          </div>

          <div className="absolute bottom-4 left-4 rounded-md border border-border-subtle bg-surface/96 px-3 py-2 shadow-sm">
            <p className="font-semibold">읽기 전용 공유</p>
            <p className="mt-0.5 text-[11px] text-text-muted">공유 링크에서는 편집 액션 없이 검토합니다.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* 실제 diagram-canvas.tsx의 테이블 노드 구조(한 줄 헤더 + 3열 컬럼 행 + 우측 하단 리사이즈 코너)를 그대로 반영 */
function PreviewTableNode({
  className,
  columns,
  label,
  name,
  selected = false,
}: {
  className: string;
  columns: PreviewColumn[];
  label: string;
  name: string;
  selected?: boolean;
}) {
  return (
    <div
      className={`absolute overflow-hidden rounded-md border bg-surface text-left shadow-sm ${
        selected ? "border-accent ring-2 ring-accent/20" : "border-border-subtle"
      } ${className}`}
    >
      <div className="flex items-baseline gap-1.5 border-b border-border-subtle bg-surface-muted px-2.5 py-1.5">
        <p className="min-w-0 truncate text-[12px] font-bold leading-5 text-text-primary">{name}</p>
        <p className="min-w-0 shrink truncate text-[10px] font-medium leading-4 text-text-muted">{label}</p>
      </div>
      <div className="divide-y divide-border-subtle">
        {columns.map((column) => (
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1.5 px-2.5 py-1" key={column.name}>
            <span className="relative inline-flex size-4 items-center justify-center">
              {column.isPrimaryKey ? (
                <KeyRound size={11} className="text-draft-gold" aria-hidden />
              ) : null}
              {column.notNull ? (
                <span
                  className={
                    column.isPrimaryKey
                      ? "absolute -right-1 -top-1 inline-flex size-2.5 items-center justify-center rounded-full bg-surface text-accent"
                      : "inline-flex size-4 items-center justify-center text-accent"
                  }
                  aria-hidden
                >
                  <Asterisk size={column.isPrimaryKey ? 7 : 9} strokeWidth={2.4} />
                </span>
              ) : null}
            </span>
            <span className="truncate font-mono text-[10px] font-medium text-text-primary">{column.name}</span>
            <span className="truncate font-mono text-[10px] text-text-muted">{column.type}</span>
          </div>
        ))}
      </div>
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-1 right-1 size-2 border-b-2 border-r-2 border-border"
      />
    </div>
  );
}
