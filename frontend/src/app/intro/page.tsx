import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/components/ui/brand-logo";
import {
  ArrowRight,
  CheckCircle2,
  CircleUserRound,
  Clock3,
  Database,
  FileCode2,
  FolderTree,
  GitBranch,
  Hand,
  History,
  House,
  KeyRound,
  LockKeyhole,
  Map,
  MousePointer2,
  Network,
  Search,
  Share2,
  Sparkles,
  Table2,
  UsersRound,
  ZoomIn,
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
  { label: "자동 저장", value: "저장됨 · 방금", icon: Clock3, tone: "bg-success-muted text-success" },
  { label: "권한", value: "편집자", icon: LockKeyhole, tone: "bg-accent-muted text-accent" },
  { label: "공유", value: "읽기 전용 링크", icon: Share2, tone: "bg-warning-muted text-warning" },
];

const tableNodes = [
  {
    name: "orders",
    label: "주문",
    className: "left-[58%] top-[13%] w-56",
    tone: "border-[var(--badge-blue-border)]",
    columns: ["id PK", "customer_id FK", "ordered_at"],
  },
  {
    name: "customers",
    label: "고객",
    className: "right-[4%] top-[9%] w-52",
    tone: "border-[var(--badge-green-border)]",
    columns: ["id PK", "email", "name"],
  },
  {
    name: "payments",
    label: "결제",
    className: "left-[56%] bottom-[14%] w-52",
    tone: "border-[var(--badge-orange-border)]",
    columns: ["id PK", "order_id FK", "amount"],
  },
  {
    name: "order_items",
    label: "주문 상품",
    className: "right-[10%] bottom-[18%] w-60",
    tone: "border-[var(--badge-red-border)]",
    columns: ["id PK", "order_id FK", "product_id FK"],
  },
];

export default function IntroPage() {
  return (
    <main className="theme-light-only min-h-dvh bg-background text-text-primary">
      <header className="fixed inset-x-0 top-0 z-40 border-b border-border-subtle bg-surface/92 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
          <Link className="inline-flex shrink-0 items-center gap-2" href="/intro" aria-label="Web ERD 소개">
            <BrandLogo className="shrink-0" imageClassName="size-9" priority showWordmark={false} variant="header" />
            <span className="text-base font-black text-text-primary">Web ERD</span>
          </Link>
          <nav className="hidden items-center gap-1 text-sm font-medium text-text-secondary md:flex" aria-label="소개 페이지 섹션">
            <a className="rounded-md px-3 py-2 hover:bg-surface-muted hover:text-text-primary" href="#overview">제품 소개</a>
            <a className="rounded-md px-3 py-2 hover:bg-surface-muted hover:text-text-primary" href="#erd-design">ERD 설계</a>
            <a className="rounded-md px-3 py-2 hover:bg-surface-muted hover:text-text-primary" href="#workflow">사용 흐름</a>
            <a className="rounded-md px-3 py-2 hover:bg-surface-muted hover:text-text-primary" href="#getting-started">시작하기</a>
          </nav>
          <div className="inline-flex shrink-0 items-center gap-2">
            <Link
              className="inline-flex h-9 items-center justify-center rounded-md border border-border-subtle bg-surface px-3 text-sm font-semibold text-text-secondary hover:bg-surface-muted hover:text-text-primary"
              href="/login"
            >
              로그인
            </Link>
            <Link
              className="hidden h-9 items-center justify-center gap-1.5 rounded-md bg-accent px-3 text-sm font-semibold text-white hover:bg-blue-700 sm:inline-flex"
              href="/projects"
            >
              프로젝트 진입
              <ArrowRight size={15} aria-hidden />
            </Link>
          </div>
        </div>
      </header>

      <section className="relative isolate flex min-h-[92svh] overflow-hidden border-b border-blue-100 bg-[#f8fbff] pt-14">
        <ErdHeroScene />
        <div className="relative z-10 mx-auto grid w-full max-w-[1440px] content-center px-4 py-16 sm:px-6 lg:py-20">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white/90 px-3 py-1 text-xs font-semibold text-accent shadow-sm shadow-blue-100/60">
              <Network size={14} aria-hidden />
              웹 ERD 작업 공간
            </p>
            <h1 className="mt-5 max-w-2xl text-4xl font-black leading-tight text-text-primary sm:text-5xl lg:text-6xl">
              웹 기반 ERD 설계와<br />
              <span className="text-accent">프로젝트 협업 도구</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-text-secondary sm:text-lg">
              Web ERD는 프로젝트별 데이터 구조를 테이블, 컬럼, 관계, 업무 폴더 단위로 관리하고 팀원과 읽기 전용 링크로 함께 검토할 수 있게 돕습니다.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-accent px-5 text-sm font-bold text-white shadow-sm hover:bg-blue-700"
                href="/projects"
              >
                프로젝트 진입
                <ArrowRight size={16} aria-hidden />
              </Link>
              <Link
                className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-border-subtle bg-surface/90 px-5 text-sm font-bold text-text-primary shadow-sm hover:bg-surface-muted"
                href="/login"
              >
                로그인
              </Link>
            </div>
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-16 border-t border-border-subtle bg-background/88" />
      </section>

      <section id="overview" className="border-b border-border-subtle bg-background px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-[1440px]">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">제품 소개</p>
            <h2 className="mt-3 text-3xl font-black sm:text-4xl">설계부터 공유까지 한곳에서 관리합니다</h2>
            <p className="mt-4 text-base leading-7 text-text-secondary">
              Web ERD는 프로젝트의 데이터 구조를 업무 단위로 정리하고, 팀과 같은 화면에서 검토할 수 있게 돕는 웹 기반 ERD 설계 작업공간입니다.
            </p>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {productStorySections.map((section) => (
              <article className="group rounded-md border border-border-subtle bg-surface p-7 shadow-sm transition hover:-translate-y-1 hover:border-accent hover:shadow-lg" key={section.title}>
                <span className="inline-flex size-12 items-center justify-center rounded-md bg-accent-muted text-accent transition group-hover:bg-accent group-hover:text-white">
                  <section.icon size={22} aria-hidden />
                </span>
                <h3 className="mt-6 text-lg font-black">{section.title}</h3>
                <p className="mt-3 text-sm leading-6 text-text-secondary">{section.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="erd-design" className="border-b border-border-subtle bg-background px-4 py-20 sm:px-6">
        <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center">
          <div className="min-h-[26rem] overflow-hidden rounded-md border border-border-subtle bg-surface shadow-lg shadow-black/10">
            <CompactCanvasPreview />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">ERD 설계</p>
            <h2 className="mt-3 text-3xl font-black sm:text-4xl">캔버스에서 구조를 직접 설계합니다</h2>
            <p className="mt-4 text-sm leading-6 text-text-secondary">
              업무 폴더, 테이블 노드, 관계선을 한 화면에서 다루며 데이터 구조를 시각적으로 정리합니다.
            </p>
            <div className="mt-8 grid gap-5">
              {builderFeatures.map((feature) => (
                <div className="flex gap-4" key={feature.title}>
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-accent text-white">
                    <feature.icon size={18} aria-hidden />
                  </span>
                  <div>
                    <h3 className="text-base font-black">{feature.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-text-secondary">{feature.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="collaboration" className="border-b border-border-subtle bg-surface px-4 py-20 sm:px-6">
        <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-success">협업 검토</p>
            <h2 className="mt-3 text-3xl font-black sm:text-4xl">팀과 함께 검토하는 설계 화면</h2>
            <p className="mt-4 text-sm leading-6 text-text-secondary">
              설계 화면 안에서 권한, 변경 이력, 공유 상태를 함께 확인하며 구조 검토에 필요한 맥락을 놓치지 않습니다.
            </p>
            <ul className="mt-8 grid gap-3">
              {collaborationPoints.map((point) => (
                <li className="flex items-center gap-3 text-sm font-semibold text-text-primary" key={point}>
                  <CheckCircle2 className="shrink-0 text-success" size={18} aria-hidden />
                  {point}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative min-h-[24rem] overflow-hidden rounded-md border border-border-subtle bg-background shadow-sm">
            <CollaborationCanvasPreview />
          </div>
        </div>
      </section>

      <section id="workflow" className="border-b border-border-subtle bg-background px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-[1440px]">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-success">사용 흐름</p>
            <h2 className="mt-2 text-2xl font-black sm:text-3xl">프로젝트 진입 후 바로 설계 흐름을 이어갑니다.</h2>
          </div>
          <div className="mt-8 grid gap-3 md:grid-cols-4">
            {workflowSteps.map((step, index) => (
              <article className="relative rounded-md border border-border-subtle bg-background p-5" key={step.title}>
                <span className="inline-flex size-9 items-center justify-center rounded-md bg-surface text-text-secondary shadow-sm">
                  <step.icon size={18} aria-hidden />
                </span>
                <p className="mt-4 text-xs font-bold text-text-muted">0{index + 1}</p>
                <h3 className="mt-1 text-base font-black">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-text-secondary">{step.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="getting-started" className="bg-accent px-4 py-20 text-white sm:px-6">
        <div className="mx-auto grid max-w-[1440px] gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/70">시작하기</p>
            <h2 className="mt-3 text-3xl font-black sm:text-4xl">프로젝트에서 바로 설계를 시작하세요</h2>
            <p className="mt-4 text-sm leading-6 text-white/78">
              로그인 후 프로젝트 목록으로 이동해 새 ERD를 만들거나 기존 설계 화면으로 이어갈 수 있습니다.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-white px-5 text-sm font-black text-accent shadow-sm hover:bg-surface-muted" href="/login">
                로그인
                <ArrowRight size={16} aria-hidden />
              </Link>
              <Link className="inline-flex h-11 items-center justify-center rounded-md border border-white/35 px-5 text-sm font-black text-white hover:bg-white/10" href="/projects">
                프로젝트로 이동
              </Link>
            </div>
          </div>
          <div className="min-h-[25rem] overflow-hidden rounded-md border border-white/20 bg-white text-text-primary shadow-2xl shadow-black/25">
            <FinalCanvasPreview />
          </div>
        </div>
      </section>
    </main>
  );
}

function ErdHeroScene() {
  return (
    <div
      className="absolute inset-0 z-0 bg-[linear-gradient(90deg,var(--canvas-grid)_1px,transparent_1px),linear-gradient(180deg,var(--canvas-grid)_1px,transparent_1px)] bg-[size:28px_28px] opacity-95"
      aria-hidden
    >
      <div className="absolute inset-0 bg-[rgba(255,255,255,0.58)]" />
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1200 720" preserveAspectRatio="none">
        <path d="M735 168 C835 130 885 78 1010 96" fill="none" stroke="#2563eb" strokeWidth="2" strokeDasharray="8 8" />
        <path d="M720 252 C800 350 800 548 708 548" fill="none" stroke="#16a34a" strokeWidth="2" strokeDasharray="7 9" />
        <path d="M1010 196 C1088 286 1070 392 962 452" fill="none" stroke="#d97706" strokeWidth="2" strokeDasharray="8 10" />
      </svg>
      {tableNodes.map((node) => (
        <div
          className={`absolute hidden rotate-2 rounded-md border-2 bg-white/95 shadow-xl shadow-blue-100/60 backdrop-blur transition-transform duration-500 hover:rotate-0 sm:block ${node.tone} ${node.className}`}
          key={node.name}
        >
          <div className="border-b border-blue-100 bg-[#f8fbff] px-3 py-2">
            <p className="truncate text-sm font-black">{node.label}</p>
            <p className="truncate font-mono text-[11px] text-text-muted">{node.name}</p>
          </div>
          <div className="divide-y divide-border-subtle">
            {node.columns.map((column) => (
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 px-3 py-1.5 text-[11px]" key={column}>
                {column.includes("PK") ? <KeyRound size={12} className="text-accent" aria-hidden /> : <GitBranch size={12} className="text-text-muted" aria-hidden />}
                <span className="truncate font-mono">{column}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
      <div className="absolute right-6 top-24 hidden rounded-md border border-blue-100 bg-white/95 p-3 shadow-lg shadow-blue-100/60 lg:block">
        <p className="flex items-center gap-2 text-xs font-bold">
          <Database size={14} className="text-accent" aria-hidden />
          ERD 캔버스
        </p>
        <p className="mt-1 text-[11px] text-text-muted">테이블과 관계를 한 화면에서 정리</p>
      </div>
      <div className="absolute bottom-20 right-8 hidden rounded-md border border-blue-100 bg-white/95 p-3 shadow-lg shadow-blue-100/60 md:block">
        <p className="flex items-center gap-2 text-xs font-bold">
          <Share2 size={14} className="text-accent" aria-hidden />
          프로젝트 공유
        </p>
        <p className="mt-1 text-[11px] text-text-muted">팀과 같은 구조를 확인</p>
      </div>
    </div>
  );
}

function CompactCanvasPreview() {
  return (
    <div className="grid h-full min-h-[26rem] grid-cols-[9rem_minmax(0,1fr)] bg-background text-xs">
      <aside className="border-r border-border-subtle bg-surface p-3">
        <p className="text-[11px] font-bold text-text-muted">업무 폴더</p>
        {["주문", "결제", "회원"].map((folder, index) => (
          <div className={`mt-2 rounded-md border px-2.5 py-2 ${index === 0 ? "border-accent bg-accent-muted" : "border-border-subtle bg-background"}`} key={folder}>
            <p className="font-black">{folder}</p>
            <p className="mt-0.5 text-[10px] text-text-muted">테이블 {index + 3}</p>
          </div>
        ))}
      </aside>
      <div className="relative overflow-hidden bg-[linear-gradient(90deg,var(--canvas-grid)_1px,transparent_1px),linear-gradient(180deg,var(--canvas-grid)_1px,transparent_1px)] bg-[size:22px_22px]">
        <div className="absolute left-3 top-3 flex flex-col gap-2 rounded-md border border-border-subtle bg-surface p-2 shadow-sm">
          <MousePointer2 size={14} className="text-accent" aria-hidden />
          <GitBranch size={14} className="text-text-muted" aria-hidden />
          <ZoomIn size={14} className="text-text-muted" aria-hidden />
        </div>
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 520 320" preserveAspectRatio="none" aria-hidden>
          <path d="M150 104 C230 90 295 94 376 122" fill="none" stroke="#2563eb" strokeWidth="2" strokeDasharray="7 7" />
          <path d="M185 176 C250 220 295 236 360 226" fill="none" stroke="#16a34a" strokeWidth="2" strokeDasharray="7 8" />
        </svg>
        <PreviewTableNode className="left-[18%] top-[18%] w-40" label="주문" name="orders" columns={["id PK", "customer_id FK", "total"]} />
        <PreviewTableNode className="right-[8%] top-[25%] w-40" label="고객" name="customers" columns={["id PK", "email", "name"]} />
        <PreviewTableNode className="left-[34%] bottom-[13%] w-44" label="주문 상품" name="order_items" columns={["id PK", "order_id FK", "quantity"]} />
      </div>
    </div>
  );
}

function CollaborationCanvasPreview() {
  return (
    <div className="relative h-full min-h-[24rem] overflow-hidden bg-[linear-gradient(90deg,var(--canvas-grid)_1px,transparent_1px),linear-gradient(180deg,var(--canvas-grid)_1px,transparent_1px)] bg-[size:24px_24px] p-5">
      <div className="absolute left-5 top-5 rounded-md border border-border-subtle bg-surface px-3 py-2 shadow-sm">
        <p className="text-xs font-black">현재 접속자</p>
        <div className="mt-2 flex -space-x-2">
          {["K", "M", "J"].map((name, index) => (
            <span className={`inline-flex size-8 items-center justify-center rounded-full border-2 border-surface text-xs font-black text-white ${index === 0 ? "bg-accent" : index === 1 ? "bg-success" : "bg-warning"}`} key={name}>
              {name}
            </span>
          ))}
        </div>
      </div>
      <div className="absolute right-6 top-10 rounded-md border border-border-subtle bg-surface px-3 py-2 shadow-sm">
        <p className="text-xs font-black">김민수 · 사용 중</p>
        <p className="mt-1 text-[11px] text-text-muted">orders 테이블 검토</p>
      </div>
      <div className="absolute left-[18%] top-[34%] rounded-md border border-accent bg-surface px-4 py-3 shadow-lg">
        <p className="font-black">orders</p>
        <p className="mt-1 font-mono text-[11px] text-text-muted">id · customer_id · total</p>
      </div>
      <div className="absolute right-[16%] bottom-[24%] rounded-md border border-success bg-surface px-4 py-3 shadow-lg">
        <p className="font-black">customers</p>
        <p className="mt-1 font-mono text-[11px] text-text-muted">id · email · name</p>
      </div>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 640 380" preserveAspectRatio="none" aria-hidden>
        <path d="M230 184 C330 214 390 238 470 250" fill="none" stroke="#2563eb" strokeWidth="2" strokeDasharray="8 8" />
      </svg>
      <div className="absolute bottom-5 left-5 rounded-md border border-border-subtle bg-surface px-3 py-2 shadow-sm">
        <p className="text-xs font-black text-accent">공유 링크 뷰어</p>
        <p className="mt-1 text-[11px] text-text-muted">읽기 전용으로 같은 캔버스 확인</p>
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
    { name: "주문", description: "주문 도메인", count: 4, active: true },
    { name: "회원", description: "고객 계정", count: 3, active: false },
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
    { label: "확대", icon: ZoomIn, active: false },
    { label: "미니맵", icon: Map, active: false },
  ];

  return (
    <div className="flex h-full min-h-[34rem] flex-col bg-background text-xs">
      <div className="flex h-9 items-center justify-between border-b border-border-subtle bg-surface-muted px-3">
        <div className="flex items-center gap-1.5" aria-hidden>
          <span className="size-2.5 rounded-full bg-danger" />
          <span className="size-2.5 rounded-full bg-warning" />
          <span className="size-2.5 rounded-full bg-success" />
        </div>
        <p className="truncate px-3 text-[11px] font-bold text-text-muted">브라우저형 미리보기 · 실제 프로젝트 상세 축약</p>
        <span className="hidden rounded-full bg-surface px-2 py-1 text-[10px] font-bold text-text-muted sm:inline-flex">Live preview</span>
      </div>
      <div className="flex h-14 items-center justify-between gap-3 border-b border-border-subtle bg-surface px-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-text-secondary">
            <House size={17} aria-hidden />
          </span>
          <div className="min-w-0 rounded-md px-2 py-1.5">
            <p className="truncate text-sm font-black">Commerce ERD</p>
            <p className="truncate text-[11px] text-text-muted">PostgreSQL · 편집자 · 저장됨 · 방금</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className="hidden rounded-full bg-success-muted px-2 py-1 text-[11px] font-bold text-success sm:inline-flex">접속 2</span>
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
              <span className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md bg-accent px-2 text-[11px] font-bold text-white">
                <FolderTree size={14} aria-hidden />
                업무
              </span>
              <span className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-border-subtle bg-surface-muted px-2 text-[11px] font-bold">
                <FileCode2 size={14} aria-hidden />
                DDL
              </span>
            </div>
            <div className="mt-3 flex h-8 items-center gap-2 rounded-md border border-border-subtle bg-background px-2 text-text-muted">
              <Search size={14} aria-hidden />
              <span>테이블 검색</span>
            </div>
          </div>
          <div className="space-y-2 p-3">
            {folders.map((folder) => (
              <div
                className={`rounded-md border px-2.5 py-2 ${
                  folder.active ? "border-accent bg-accent-muted" : "border-border-subtle bg-background"
                }`}
                key={folder.name}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-black">{folder.name}</p>
                  <span className="shrink-0 text-[10px] text-text-muted">{folder.count}</span>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-text-muted">{folder.description}</p>
              </div>
            ))}
          </div>
          <div className="border-t border-border-subtle p-3">
            <p className="mb-2 text-[11px] font-bold text-text-muted">선택된 업무 테이블</p>
            <div className="space-y-2">
              {tables.map((table) => (
                <div
                  className={`rounded-md border px-2.5 py-2 ${
                    table.active ? "border-accent bg-accent-muted" : "border-border-subtle bg-background"
                  }`}
                  key={table.name}
                >
                  <p className="truncate font-bold">{table.label}</p>
                  <p className="mt-0.5 truncate font-mono text-[10px] text-text-muted">
                    {table.name} · 컬럼 {table.columns}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </aside>

        <div className="flex flex-col items-center gap-2 border-r border-border-subtle bg-surface-muted py-3">
          {tools.map((tool) => (
            <span
              className={`inline-flex size-8 items-center justify-center rounded-md ${
                tool.active ? "bg-accent text-white" : "bg-surface text-text-secondary"
              }`}
              key={tool.label}
              title={`캔버스 도구: ${tool.label}`}
            >
              <tool.icon size={15} aria-hidden />
            </span>
          ))}
        </div>

        <div className="relative min-h-0 overflow-hidden bg-[linear-gradient(90deg,var(--canvas-grid)_1px,transparent_1px),linear-gradient(180deg,var(--canvas-grid)_1px,transparent_1px)] bg-[size:24px_24px]">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_28%_20%,rgba(37,99,235,0.10),transparent_26%),radial-gradient(circle_at_78%_82%,rgba(22,163,74,0.10),transparent_24%)]" />
          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 640 440" preserveAspectRatio="none" aria-hidden>
            <path d="M205 142 C300 130 355 128 435 150" fill="none" stroke="#2563eb" strokeWidth="2" strokeDasharray="7 7" />
            <path d="M246 232 C312 276 348 326 420 330" fill="none" stroke="#16a34a" strokeWidth="2" strokeDasharray="7 8" />
          </svg>

          <div className="absolute left-4 top-4 flex flex-wrap gap-2">
            {previewHighlights.map((highlight) => (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface/92 px-2.5 py-1 text-[10px] font-bold shadow-sm" key={highlight.label}>
                <highlight.icon size={12} className={highlight.tone.split(" ").at(-1)} aria-hidden />
                {highlight.label}
              </span>
            ))}
          </div>

          <PreviewTableNode className="left-[8%] top-[22%] w-48" label="주문" name="orders" columns={["id PK", "customer_id FK", "ordered_at", "total_amount"]} />
          <PreviewTableNode className="right-[9%] top-[24%] w-48" label="고객" name="customers" columns={["id PK", "email", "name", "created_at"]} />
          <PreviewTableNode className="left-[26%] bottom-[13%] w-52" label="주문 상품" name="order_items" columns={["id PK", "order_id FK", "product_id FK", "quantity"]} />

          <div className="absolute right-4 top-4 w-48 rounded-md border border-border-subtle bg-surface/96 shadow-sm max-md:hidden">
            <div className="border-b border-border-subtle px-3 py-2">
              <p className="font-black">테이블 상세 레이어</p>
              <p className="mt-0.5 font-mono text-[10px] text-text-muted">orders</p>
            </div>
            <div className="grid grid-cols-3 border-b border-border-subtle text-center text-[10px] font-bold">
              <span className="bg-accent-muted py-2 text-accent">컬럼</span>
              <span className="py-2 text-text-muted">제약</span>
              <span className="py-2 text-text-muted">관계</span>
            </div>
            <div className="space-y-1.5 p-3">
              {["id · bigint", "customer_id · bigint", "ordered_at · timestamptz"].map((column) => (
                <div className="rounded border border-border-subtle bg-background px-2 py-1.5 font-mono text-[10px]" key={column}>
                  {column}
                </div>
              ))}
            </div>
          </div>

          <div className="absolute bottom-4 right-4 w-36 rounded-md border border-border-subtle bg-surface/96 p-2 shadow-sm">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-bold">미니맵</span>
              <span className="text-[10px] text-text-muted">72%</span>
            </div>
            <div className="relative h-20 rounded bg-surface-muted">
              <span className="absolute left-4 top-3 h-4 w-8 rounded-sm bg-accent/55" />
              <span className="absolute right-5 top-4 h-4 w-8 rounded-sm bg-success/55" />
              <span className="absolute bottom-4 left-10 h-4 w-10 rounded-sm bg-warning/55" />
              <span className="absolute inset-3 rounded border border-accent" />
            </div>
          </div>

          <div className="absolute bottom-4 left-4 rounded-md border border-border-subtle bg-surface/96 px-3 py-2 shadow-sm">
            <p className="font-bold">읽기 전용 공유</p>
            <p className="mt-0.5 text-[11px] text-text-muted">공유 링크에서는 편집 액션 없이 검토합니다.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function PreviewTableNode({
  className,
  columns,
  label,
  name,
}: {
  className: string;
  columns: string[];
  label: string;
  name: string;
}) {
  return (
    <div className={`absolute rounded-md border border-border-subtle bg-surface/96 shadow-lg shadow-black/10 backdrop-blur ${className}`}>
      <div className="border-b border-border-subtle bg-surface-muted px-3 py-2">
        <p className="truncate font-black">{label}</p>
        <p className="truncate font-mono text-[10px] text-text-muted">{name}</p>
      </div>
      <div className="divide-y divide-border-subtle">
        {columns.map((column) => (
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 px-3 py-1.5 font-mono text-[10px]" key={column}>
            {column.includes("PK") ? <KeyRound size={11} className="text-accent" aria-hidden /> : <GitBranch size={11} className="text-text-muted" aria-hidden />}
            <span className="truncate">{column}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
