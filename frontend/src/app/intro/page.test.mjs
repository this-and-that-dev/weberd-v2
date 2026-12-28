import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const introPageUrl = new URL("./page.tsx", import.meta.url);
const globalsCssUrl = new URL("../globals.css", import.meta.url);
const introPageExists = existsSync(introPageUrl);
const introPageSource = introPageExists ? readFileSync(introPageUrl, "utf8") : "";
const globalsCssSource = existsSync(globalsCssUrl) ? readFileSync(globalsCssUrl, "utf8") : "";
const mainBannerSource = introPageSource.slice(
  introPageSource.indexOf('<section className="relative isolate'),
  introPageSource.indexOf('<section id="overview"'),
);
const heroSceneSource = introPageSource.slice(
  introPageSource.indexOf("function ErdHeroScene"),
  introPageSource.indexOf("function CompactCanvasPreview"),
);

test("intro page route explains Web ERD and links to login and projects", () => {
  assert.equal(introPageExists, true);
  assert.equal(introPageSource.includes("Web ERD"), true);
  assert.equal(introPageSource.includes("웹 기반 ERD 설계 작업공간"), true);
  assert.equal(introPageSource.includes('href="/login"'), true);
  assert.equal(introPageSource.includes('href="/projects"'), true);
});

test("intro page uses product-focused visual sections instead of login form content", () => {
  assert.equal(introPageSource.includes("productStorySections"), true);
  assert.equal(introPageSource.includes("설계"), true);
  assert.equal(introPageSource.includes("협업"), true);
  assert.equal(introPageSource.includes("공유"), true);
  assert.equal(introPageSource.includes("제품 소개"), true);
  assert.equal(introPageSource.includes("ERD 설계"), true);
  assert.equal(introPageSource.includes("LoginPageContent"), false);
});

test("intro page nav matches the main product flow", () => {
  const navSource = introPageSource.slice(
    introPageSource.indexOf('<nav className="hidden items-center'),
    introPageSource.indexOf('<div className="inline-flex shrink-0'),
  );

  assert.equal(navSource.includes('href="#overview">제품 소개</a>'), true);
  assert.equal(navSource.includes('href="#erd-design">ERD 설계</a>'), true);
  assert.equal(navSource.includes('href="#workflow">사용 흐름</a>'), true);
  assert.equal(navSource.includes('href="#getting-started">시작하기</a>'), true);
  assert.equal(navSource.includes("Overview"), false);
  assert.equal(navSource.includes("Collaboration"), false);
  assert.equal(navSource.includes("Getting Started"), false);
});

test("intro page presents the expected product workflow", () => {
  assert.equal(introPageSource.includes("프로젝트 생성"), true);
  assert.equal(introPageSource.includes("업무 폴더 구성"), true);
  assert.equal(introPageSource.includes("ERD 편집"), true);
  assert.equal(introPageSource.includes("공유 링크 검토"), true);
});

test("intro page preview mirrors the project detail workspace structure", () => {
  assert.equal(introPageSource.includes("ProjectDetailPreview"), true);
  assert.equal(introPageSource.includes("미니맵"), true);
  assert.equal(introPageSource.includes("테이블 상세 레이어"), true);
  assert.equal(introPageSource.includes("읽기 전용 공유"), true);
  assert.equal(introPageSource.includes("Commerce ERD"), true);
  assert.equal(introPageSource.includes("테이블 검색"), true);
});

test("intro page uses polished visual cues for the product preview", () => {
  assert.equal(introPageSource.includes("previewHighlights"), true);
  assert.equal(introPageSource.includes("브라우저형 미리보기"), true);
  assert.equal(introPageSource.includes("자동 저장"), true);
  assert.equal(introPageSource.includes("권한"), true);
  assert.equal(introPageSource.includes("Live preview"), true);
});

test("intro page main banner stays focused on product positioning", () => {
  assert.equal(introPageSource.includes("bannerStatusItems"), false);
  assert.equal(introPageSource.includes("introVisualMetrics"), false);
  assert.equal(mainBannerSource.includes("현재 접속자"), false);
  assert.equal(mainBannerSource.includes("사용 중"), false);
  assert.equal(mainBannerSource.includes("게스트 검토"), false);
  assert.equal(heroSceneSource.includes("사용 중"), false);
  assert.equal(heroSceneSource.includes("게스트 검토"), false);
  assert.equal(introPageSource.includes('{ label: "업무 폴더", value: "12"'), false);
  assert.equal(introPageSource.includes('{ label: "테이블", value: "84"'), false);
  assert.equal(introPageSource.includes('{ label: "관계선", value: "132"'), false);
});

test("intro page main banner uses a warm drafting blueprint treatment", () => {
  assert.equal(introPageSource.includes("drafting-grid-bg"), true);
  assert.equal(introPageSource.includes("웹 ERD 작업 공간"), true);
  assert.equal(introPageSource.includes('<span className="text-accent">프로젝트 협업 도구</span>'), true);
  assert.equal(introPageSource.includes("bg-surface pt-14"), false);
});

test("intro page stays in light theme regardless of system or saved theme", () => {
  assert.equal(introPageSource.includes("theme-light-only"), true);
  assert.equal(globalsCssSource.includes(".theme-light-only"), true);
  assert.equal(globalsCssSource.includes("color-scheme: light"), true);
});

test("intro page primary CTA switches by authentication state", () => {
  assert.equal(introPageSource.includes("getCurrentSession"), true);
  assert.equal(introPageSource.includes("isAuthenticated ? ("), true);
  assert.equal(mainBannerSource.includes('href="/projects"'), true);
  assert.equal(mainBannerSource.includes('href="/login"'), true);
  assert.equal(mainBannerSource.includes("프로젝트 진입\n                  <ArrowRight"), true);
  assert.equal(mainBannerSource.includes("로그인\n                  <ArrowRight"), false);
});

test("intro page follows the referenced product-story layout without a bottom login form", () => {
  assert.equal(introPageSource.includes("productStorySections"), true);
  assert.equal(introPageSource.includes("introFeatureTabs"), false);
  assert.equal(introPageSource.includes("previewDetails"), false);
  assert.equal(introPageSource.includes('id="features"'), false);
  assert.equal(introPageSource.includes('id="preview"'), false);
  assert.equal(introPageSource.includes("제품 소개"), true);
  assert.equal(introPageSource.includes("설계부터 공유까지 한곳에서 관리합니다"), true);
  assert.equal(introPageSource.includes("캔버스에서 구조를 직접 설계합니다"), true);
  assert.equal(introPageSource.includes("팀과 함께 검토하는 설계 화면"), true);
  assert.equal(introPageSource.includes("FinalCanvasPreview"), true);
  assert.equal(introPageSource.includes("프로젝트에서 바로 설계를 시작하세요"), true);
  assert.equal(introPageSource.includes("Login to Web ERD"), false);
  assert.equal(introPageSource.includes("계속하시려면 로그인해 주세요."), false);
});
