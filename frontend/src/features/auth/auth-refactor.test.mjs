import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const loginPageSource = readFileSync(new URL("../../app/login/page.tsx", import.meta.url), "utf8");
const signupPageSource = readFileSync(new URL("../../app/signup/page.tsx", import.meta.url), "utf8");
const findIdPageSource = readFileSync(new URL("../../app/find-id/page.tsx", import.meta.url), "utf8");
const changePasswordPageSource = readFileSync(new URL("../../app/change-password/page.tsx", import.meta.url), "utf8");
const loginPageContentSource = readFileSync(new URL("./login-page-content.tsx", import.meta.url), "utf8");
const credentialsFormSource = readFileSync(new URL("./credentials-auth-form.tsx", import.meta.url), "utf8");
const recoveryFormSource = readFileSync(new URL("./account-recovery-form.tsx", import.meta.url), "utf8");
const authNavigationActionsSource = readFileSync(new URL("./auth-navigation-actions.tsx", import.meta.url), "utf8");
const validationSource = readFileSync(new URL("../../lib/auth/validation.ts", import.meta.url), "utf8");
const appShellSource = readFileSync(new URL("../../components/layout/app-shell.tsx", import.meta.url), "utf8");
const checklistSyncSource = readFileSync(new URL("../../../scripts/sync-progress-checklist.mjs", import.meta.url), "utf8");

test("auth pages share the same auth page shell", () => {
  for (const source of [loginPageContentSource, signupPageSource, findIdPageSource, changePasswordPageSource]) {
    assert.equal(source.includes("AuthPageShell"), true);
    assert.equal(source.includes('from "lucide-react"'), false);
    assert.equal(source.includes("rounded-lg border border-border-subtle bg-surface p-6 shadow-sm"), false);
  }
  assert.equal(loginPageSource.includes("LoginPageContent"), true);
});

test("secondary auth pages use top headers without duplicating card branding", () => {
  for (const source of [loginPageContentSource, signupPageSource, findIdPageSource, changePasswordPageSource]) {
    assert.equal(source.includes("showCardBrand={false}"), true);
    assert.equal(source.includes("showDescription={false}"), true);
    assert.equal(source.includes("showTopHeader"), true);
  }
});

test("auth forms reuse shared field and phone formatting helpers", () => {
  assert.equal(credentialsFormSource.includes("function formatPhoneNumber"), false);
  assert.equal(recoveryFormSource.includes("function formatPhoneNumber"), false);
  assert.equal(credentialsFormSource.includes("function PasswordField"), false);
  assert.equal(recoveryFormSource.includes("function PasswordField"), false);
  assert.equal(credentialsFormSource.includes("function Field"), false);
  assert.equal(recoveryFormSource.includes("function Field"), false);
  assert.equal(credentialsFormSource.includes("formatPhoneNumber"), false);
  assert.equal(recoveryFormSource.includes("formatPhoneNumber"), true);
});

test("account recovery forms use a single selected contact method", () => {
  assert.equal(recoveryFormSource.includes("Mail, Smartphone"), false);
  assert.equal(recoveryFormSource.includes('type RecoveryContactMethod = "phoneNumber" | "email";'), true);
  assert.equal(recoveryFormSource.includes('const [contactMethod, setContactMethod] = useState<RecoveryContactMethod>("phoneNumber");'), true);
  assert.equal(recoveryFormSource.includes('name="contactMethod"'), true);
  assert.equal(recoveryFormSource.includes("contactMethodOption"), true);
  assert.equal(recoveryFormSource.includes('name={contactMethod}'), true);
  assert.equal(recoveryFormSource.includes('본인 확인 방식'), true);
  assert.equal(recoveryFormSource.includes("계정에 등록한 연락처로 확인합니다."), false);
  assert.equal(recoveryFormSource.includes("휴대폰번호로 확인"), false);
  assert.equal(recoveryFormSource.includes("추가 이메일로 확인"), false);
  assert.equal(recoveryFormSource.includes('추가 이메일'), false);
  assert.equal(recoveryFormSource.includes('이메일'), true);
  assert.equal(recoveryFormSource.includes("grid grid-cols-2 gap-1 rounded-full border border-border-subtle bg-surface-muted p-1 shadow-inner"), true);
  assert.equal(recoveryFormSource.includes("border-border-subtle bg-surface text-text-primary shadow-sm"), true);
  assert.equal(recoveryFormSource.includes("phoneNumber: undefined, email: undefined"), true);
  assert.equal(recoveryFormSource.includes("두 값을 모두 입력하면"), false);
});

test("account recovery validation rejects ambiguous recovery contact values", () => {
  assert.equal(validationSource.includes("validateSinglePhoneOrEmail"), true);
  assert.equal(validationSource.includes("휴대폰번호 또는 이메일 중 하나만 입력하세요."), true);
  assert.equal(validationSource.includes("휴대폰번호 또는 이메일 중 하나를 선택해 입력하세요."), true);
  assert.equal(validationSource.match(/validateSinglePhoneOrEmail\(value, context\);/g)?.length, 2);
});

test("secondary auth pages use a consistent login return action", () => {
  for (const source of [signupPageSource, findIdPageSource, changePasswordPageSource]) {
    assert.equal(source.includes('loginReturnHref='), true);
  }
  assert.equal(credentialsFormSource.includes("AuthLoginAction"), false);
  assert.equal(recoveryFormSource.includes("AuthLoginAction"), false);
  assert.equal(authNavigationActionsSource.includes("AuthLoginReturnLink"), true);
  assert.equal(authNavigationActionsSource.includes("로그인으로 돌아가기"), true);
  assert.equal(authNavigationActionsSource.includes("이미 계정이 있나요?"), false);
  assert.equal(authNavigationActionsSource.includes("ArrowLeft"), true);
});

test("login page exposes signup as a clear secondary action", () => {
  assert.equal(credentialsFormSource.includes("AuthSignupAction"), true);
  assert.equal(credentialsFormSource.includes("AuthSignupPrompt"), true);
  assert.equal(credentialsFormSource.includes("HAS_LOGGED_IN_KEY"), true);
  assert.equal(credentialsFormSource.includes("hasPreviousLogin"), true);
  assert.equal(authNavigationActionsSource.includes("AuthSignupAction"), true);
  assert.equal(authNavigationActionsSource.includes("AuthSignupPrompt"), true);
  assert.equal(authNavigationActionsSource.includes("처음이라면 바로 시작하기"), true);
  assert.equal(authNavigationActionsSource.includes("회원가입"), false);
  assert.equal(authNavigationActionsSource.includes("새 계정으로 시작하기"), false);
  assert.equal(authNavigationActionsSource.includes("계정이 없나요?"), true);
  assert.equal(authNavigationActionsSource.includes("w-full"), true);
  assert.equal(authNavigationActionsSource.includes("UserPlus"), true);
  assert.equal(authNavigationActionsSource.includes("첫 ERD 작업공간을 바로 준비하세요."), false);
  assert.equal(authNavigationActionsSource.includes("rounded-md border border-[var(--info-border)] bg-[var(--info-bg)] px-3 py-3"), false);
  assert.equal(authNavigationActionsSource.includes("flex min-h-20 flex-col items-center justify-center text-center text-sm"), true);
  assert.equal(authNavigationActionsSource.includes("mt-2 inline-flex"), true);
  assert.equal(credentialsFormSource.includes("space-y-5 pb-1"), true);
  assert.equal(authNavigationActionsSource.includes("rounded-full bg-[var(--accent-muted)] px-2.5 py-1 font-semibold text-accent"), true);
  assert.equal(credentialsFormSource.includes("또는 로그인"), true);
  assert.equal(credentialsFormSource.includes("flex items-center gap-3 text-xs font-semibold text-text-muted"), true);
  assert.notEqual(credentialsFormSource.indexOf("<AuthSignupAction"), -1);
  assert.notEqual(credentialsFormSource.indexOf("<AuthSignupPrompt"), -1);
  assert.equal(credentialsFormSource.indexOf("<AuthSignupPrompt") < credentialsFormSource.indexOf("<Field\n        label="), true);
  assert.equal(credentialsFormSource.indexOf("<AuthSignupAction") > credentialsFormSource.indexOf('type="submit"'), true);
  assert.equal(credentialsFormSource.includes("아직 계정이 없나요?"), false);
});

test("login navigation uses the normalized relative callback url", () => {
  assert.equal(credentialsFormSource.includes("router.push(result.url"), false);
  assert.equal(credentialsFormSource.includes("router.push(callbackUrl);"), true);
});

test("logout navigation uses a relative url after ending the session", () => {
  assert.equal(appShellSource.includes('signOut({ callbackUrl: "/login" });'), false);
  assert.equal(appShellSource.includes('signOut({ callbackUrl: "/login", redirect: false })'), true);
  assert.equal(appShellSource.includes('window.location.assign("/login")'), true);
});

test("progress checklist detects logout from the current app shell", () => {
  assert.equal(checklistSyncSource.includes('exists("src/features/auth/sign-out-button.tsx")'), false);
  assert.equal(checklistSyncSource.includes('hasText("src/components/layout/app-shell.tsx", "signOut")'), true);
  assert.equal(checklistSyncSource.includes('hasText("src/server/projects/queries.ts", "getProjectOverviewForUser")'), true);
  assert.equal(checklistSyncSource.includes('hasText("src/features/projects/new-project-member-setup-field.tsx", "members")'), true);
  assert.equal(checklistSyncSource.includes('"아이디 로그인 식별자 저장과 정규화 이메일, 추가 이메일, 핸드폰번호 암호문 및 조회용 해시 저장 구현"'), true);
  assert.equal(checklistSyncSource.includes('"추가 이메일 중복 검증, 아이디 찾기, 비밀번호 변경 본인 확인의 해시 기반 조회 전환"'), true);
});

test("progress checklist maps implemented UI and ClickHouse evidence labels", () => {
  const implementedLabels = [
    "회원 프로필 아이콘 관리 구현(사진, 이모티콘, 이름 첫 글자 fallback)",
    "내정보 화면 프로필 아이콘 오른쪽 위 액션 메뉴 구현",
    "헤더 사용자 드롭다운 계정 요약과 프로젝트 멤버 표시의 공용 원형 Avatar 적용",
    "소유자 권한 추가와 소유권 이전 차단",
    "ClickHouse 전용 MergeTree `ORDER BY` 키 저장 모델 구현",
    "컬럼 타입 combobox 검색 입력과 후보 선택 구현",
    "ClickHouse 프로젝트의 컬럼 상세 `Order By 포함` 토글 구현",
    "ClickHouse 프로젝트의 `Order By` 요약 영역과 정렬 키 순서 변경 구현",
    "DDL 생성 시 ClickHouse MergeTree `ORDER BY` 선택 컬럼 순서 반영 구현",
    "DDL 생성 시 ClickHouse `PRIMARY KEY` 선택 컬럼 반영 구현",
    "관계선 직각 꺾은선 렌더링 구현",
    "관계선 세그먼트 드래그 기반 꺾임 오프셋 저장과 새로고침 복원 구현",
    "좌측 업무 폴더 패널 접기/펼치기 구현",
    "좌측 툴바 하단에 물리/논리 표시 전환 단일 아이콘 버튼, 펼침 메뉴, 툴팁 추가",
    "프로젝트 상세 첫 진입 스켈레톤 UI 구현",
    "테이블 노드 물리/논리/물리+논리 표시 모드 렌더링 구현",
    "업무 폴더 선택 시 ERD 캔버스 데이터 지연 조회 구현",
    "이미 로드한 업무 폴더 재선택 시 ERD 버전 조건부 재조회 구현",
    "업무 ERD 지연 조회 실패와 재시도 액션 구현",
    "링크로 접근한 외부 조회 사용자의 입력 필드 읽기 전용 처리",
  ];

  for (const label of implementedLabels) {
    assert.equal(checklistSyncSource.includes(`"${label}"`), true, `${label} should be mapped`);
  }
});
