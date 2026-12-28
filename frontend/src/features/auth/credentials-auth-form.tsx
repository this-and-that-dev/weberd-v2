"use client";

import { Loader2, LogIn, UserPlus } from "lucide-react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Field, PasswordField } from "@/features/auth/auth-form-fields";
import { AuthSignupAction, AuthSignupPrompt } from "@/features/auth/auth-navigation-actions";

type AuthMode = "login" | "register";
type FieldErrors = Partial<
  Record<"form" | "loginId" | "password" | "passwordConfirm" | "name", string>
>;

const SAVED_LOGIN_ID_KEY = "weberd-saved-login-id";
const HAS_LOGGED_IN_KEY = "weberd-has-logged-in";

export function CredentialsAuthForm({
  mode,
  callbackUrl,
}: {
  mode: AuthMode;
  callbackUrl: string;
}) {
  const router = useRouter();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [rememberLoginId, setRememberLoginId] = useState(false);
  const [hasPreviousLogin, setHasPreviousLogin] = useState<boolean | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirm, setShowPasswordConfirm] = useState(false);
  const isRegister = mode === "register";
  const passwordsMismatch = isRegister && password.length > 0 && passwordConfirm.length > 0 && password !== passwordConfirm;

  useEffect(() => {
    if (isRegister || typeof window === "undefined") {
      return;
    }

    const savedLoginId = window.localStorage.getItem(SAVED_LOGIN_ID_KEY);
    const hasLoggedIn = window.localStorage.getItem(HAS_LOGGED_IN_KEY) === "1" || Boolean(savedLoginId);

    queueMicrotask(() => {
      setHasPreviousLogin(hasLoggedIn);

      if (!savedLoginId) {
        return;
      }

      setLoginId(savedLoginId);
      setRememberLoginId(true);
    });
  }, [isRegister]);

  function updatePassword(value: string) {
    setPassword(value);
    setFieldErrors((errors) => ({ ...errors, password: undefined, passwordConfirm: undefined }));
  }

  function updatePasswordConfirm(value: string) {
    setPasswordConfirm(value);
    setFieldErrors((errors) => ({ ...errors, passwordConfirm: undefined }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setFieldErrors({});

    const formData = new FormData(event.currentTarget);
    const enteredLoginId = String(formData.get("loginId") ?? "");
    const enteredPassword = String(formData.get("password") ?? "");
    const enteredPasswordConfirm = String(formData.get("passwordConfirm") ?? "");

    if (isRegister && enteredPassword !== enteredPasswordConfirm) {
      setFieldErrors({ passwordConfirm: "비밀번호가 일치하지 않습니다." });
      setPending(false);
      return;
    }

    if (isRegister) {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(Object.fromEntries(formData.entries())),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { fieldErrors?: FieldErrors } | null;
        setFieldErrors(payload?.fieldErrors ?? { form: "회원가입에 실패했습니다. 입력값을 확인하세요." });
        setPending(false);
        return;
      }
    }

    const result = await signIn("credentials", {
      loginId: enteredLoginId,
      password: enteredPassword,
      redirect: false,
      callbackUrl,
      rememberMe: rememberMe ? "1" : "0",
    });

    if (rememberLoginId && enteredLoginId) {
      window.localStorage.setItem(SAVED_LOGIN_ID_KEY, enteredLoginId);
    } else if (!rememberLoginId) {
      window.localStorage.removeItem(SAVED_LOGIN_ID_KEY);
    }

    if (!result?.ok) {
      setFieldErrors({ form: "아이디 또는 비밀번호를 다시 확인하세요." });
      setPending(false);
      return;
    }

    window.localStorage.setItem(HAS_LOGGED_IN_KEY, "1");

    router.push(callbackUrl);
    router.refresh();
  }

  return (
    <form className="mt-6 space-y-4" onSubmit={submit}>
      {fieldErrors.form ? (
        <p className="rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]">
          {fieldErrors.form}
        </p>
      ) : null}

      {!isRegister && hasPreviousLogin === false ? (
        <div className="space-y-5 pb-1">
          <AuthSignupPrompt href={`/signup?callbackUrl=${encodeURIComponent(callbackUrl)}`} />
          <div className="flex items-center gap-3 text-xs font-semibold text-text-muted">
            <span className="h-px flex-1 bg-border-subtle" />
            <span>또는 로그인</span>
            <span className="h-px flex-1 bg-border-subtle" />
          </div>
        </div>
      ) : null}

      <Field
        label={isRegister ? "아이디(이메일)" : "아이디"}
        name="loginId"
        type={isRegister ? "email" : "text"}
        error={fieldErrors.loginId}
        onChange={(value) => setLoginId(value)}
        value={loginId}
        autoComplete={isRegister ? "email" : "username"}
      />

      {isRegister ? (
        <PasswordField
          label="비밀번호"
          name="password"
          value={password}
          visible={showPassword}
          error={fieldErrors.password}
          autoComplete="new-password"
          onChange={updatePassword}
          onToggleVisible={() => setShowPassword((visible) => !visible)}
        />
      ) : (
        <Field
          label="비밀번호"
          name="password"
          type="password"
          error={fieldErrors.password}
          autoComplete="current-password"
        />
      )}

      {isRegister ? (
        <>
          <PasswordField
            label="비밀번호 확인"
            name="passwordConfirm"
            value={passwordConfirm}
            visible={showPasswordConfirm}
            error={fieldErrors.passwordConfirm ?? (passwordsMismatch ? "비밀번호가 일치하지 않습니다." : undefined)}
            autoComplete="new-password"
            onChange={updatePasswordConfirm}
            onToggleVisible={() => setShowPasswordConfirm((visible) => !visible)}
          />
          <Field label="이름" name="name" error={fieldErrors.name} autoComplete="name" />
        </>
      ) : null}

      {!isRegister ? (
        <div className="flex flex-wrap items-center justify-start gap-6 text-sm text-text-primary">
          <label className="inline-flex items-center gap-2">
            <input
              checked={rememberMe}
              className="size-4"
              name="rememberMe"
              onChange={(event) => setRememberMe(event.currentTarget.checked)}
              type="checkbox"
            />
            <span className="font-semibold">자동 로그인</span>
          </label>

          <label className="inline-flex items-center gap-2">
            <input
              checked={rememberLoginId}
              className="size-4"
              name="rememberLoginId"
              onChange={(event) => setRememberLoginId(event.currentTarget.checked)}
              type="checkbox"
            />
            <span className="font-semibold">아이디 저장</span>
          </label>
        </div>
      ) : null}

      <button
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-accent px-4 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-70"
        disabled={pending || passwordsMismatch}
        type="submit"
      >
        {pending ? <Loader2 className="animate-spin" size={17} aria-hidden /> : null}
        {!pending && isRegister ? <UserPlus size={17} aria-hidden /> : null}
        {!pending && !isRegister ? <LogIn size={17} aria-hidden /> : null}
        {isRegister ? "회원가입" : "로그인"}
      </button>

      <div className="space-y-3 text-center text-sm text-text-secondary">
        {!isRegister && hasPreviousLogin ? <AuthSignupAction href={`/signup?callbackUrl=${encodeURIComponent(callbackUrl)}`} /> : null}
        {!isRegister ? (
          <div className="flex items-center justify-center gap-3">
            <Link className="font-semibold text-accent hover:underline" href="/find-id">
              아이디 찾기
            </Link>
            <span aria-hidden>·</span>
            <Link className="font-semibold text-accent hover:underline" href="/change-password">
              비밀번호 변경
            </Link>
          </div>
        ) : null}
      </div>
    </form>
  );
}
