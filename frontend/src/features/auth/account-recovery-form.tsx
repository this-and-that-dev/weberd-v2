"use client";

import { KeyRound, Loader2, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { Field, formatPhoneNumber, PasswordField } from "@/features/auth/auth-form-fields";

type RecoveryMode = "find-id" | "change-password";
type RecoveryContactMethod = "phoneNumber" | "email";
type FieldErrors = Partial<
  Record<"form" | "loginId" | "name" | "phoneNumber" | "email" | "newPassword" | "newPasswordConfirm", string>
>;

export function AccountRecoveryForm({ mode }: { mode: RecoveryMode }) {
  const router = useRouter();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const [contactMethod, setContactMethod] = useState<RecoveryContactMethod>("phoneNumber");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordConfirm, setNewPasswordConfirm] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showNewPasswordConfirm, setShowNewPasswordConfirm] = useState(false);
  const [resultMessage, setResultMessage] = useState<string>();
  const isChangePassword = mode === "change-password";
  const passwordsMismatch =
    isChangePassword && newPassword.length > 0 && newPasswordConfirm.length > 0 && newPassword !== newPasswordConfirm;

  function updatePhoneNumber(value: string) {
    setPhoneNumber(formatPhoneNumber(value));
    setFieldErrors((errors) => ({ ...errors, phoneNumber: undefined }));
  }

  function updateEmail(value: string) {
    setEmail(value);
    setFieldErrors((errors) => ({ ...errors, email: undefined }));
  }

  function selectContactMethod(method: RecoveryContactMethod) {
    setContactMethod(method);
    setFieldErrors((errors) => ({ ...errors, phoneNumber: undefined, email: undefined, form: undefined }));
  }

  function updateNewPassword(value: string) {
    setNewPassword(value);
    setFieldErrors((errors) => ({ ...errors, newPassword: undefined, newPasswordConfirm: undefined }));
  }

  function updateNewPasswordConfirm(value: string) {
    setNewPasswordConfirm(value);
    setFieldErrors((errors) => ({ ...errors, newPasswordConfirm: undefined }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setFieldErrors({});
    setResultMessage(undefined);

    if (passwordsMismatch) {
      setFieldErrors({ newPasswordConfirm: "새 비밀번호가 일치하지 않습니다." });
      setPending(false);
      return;
    }

    const formData = new FormData(event.currentTarget);
    const response = await fetch(isChangePassword ? "/api/auth/change-password" : "/api/auth/find-id", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(Object.fromEntries(formData.entries())),
    });
    const payload = (await response.json().catch(() => null)) as
      | { fieldErrors?: FieldErrors; found?: boolean; maskedLoginId?: string; message?: string }
      | null;

    if (!response.ok) {
      setFieldErrors(payload?.fieldErrors ?? { form: "입력값을 확인하세요." });
      setPending(false);
      return;
    }

    if (isChangePassword) {
      router.push("/login?passwordChanged=1");
      router.refresh();
      return;
    }

    setResultMessage(
      payload?.found && payload.maskedLoginId
        ? `가입된 아이디는 ${payload.maskedLoginId} 입니다.`
        : payload?.message ?? "입력한 정보와 일치하는 계정을 찾을 수 없습니다.",
    );
    setPending(false);
  }

  return (
    <form className="mt-6 space-y-4" onSubmit={submit}>
      {fieldErrors.form ? (
        <p className="rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]">
          {fieldErrors.form}
        </p>
      ) : null}

      {resultMessage ? (
        <p className="rounded-md border border-[var(--info-border)] bg-[var(--info-bg)] px-3 py-2 text-sm text-[var(--info-text)]">
          {resultMessage}
        </p>
      ) : null}

      {isChangePassword ? <Field label="아이디" name="loginId" error={fieldErrors.loginId} autoComplete="username" /> : null}
      <Field label="이름" name="name" error={fieldErrors.name} autoComplete="name" />
      <input name="contactMethod" type="hidden" value={contactMethod} />
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">본인 확인 방식</legend>
        <div className="grid grid-cols-2 gap-1 rounded-full border border-border-subtle bg-surface-muted p-1 shadow-inner">
          {(["phoneNumber", "email"] as const).map((method) => {
            const selected = contactMethod === method;

            return (
              <label
                className={`flex h-9 cursor-pointer items-center justify-center rounded-full border text-sm font-semibold transition ${
                  selected
                    ? "border-border-subtle bg-surface text-text-primary shadow-sm"
                    : "border-transparent text-text-secondary hover:bg-surface/70 hover:text-text-primary"
                }`}
                key={method}
              >
                <input
                  checked={selected}
                  className="sr-only"
                  name="contactMethodOption"
                  onChange={() => selectContactMethod(method)}
                  type="radio"
                  value={method}
                />
                {method === "phoneNumber" ? "휴대폰번호" : "이메일"}
              </label>
            );
          })}
        </div>
      </fieldset>
      {contactMethod === "phoneNumber" ? (
        <Field
          label="휴대폰번호"
          name={contactMethod}
          value={phoneNumber}
          error={fieldErrors.phoneNumber}
          autoComplete="tel"
          inputMode="numeric"
          maxLength={13}
          placeholder="010-1234-5678"
          onChange={updatePhoneNumber}
        />
      ) : (
        <Field
          label="이메일"
          name={contactMethod}
          type="email"
          value={email}
          error={fieldErrors.email}
          autoComplete="email"
          placeholder="recovery@example.com"
          onChange={updateEmail}
        />
      )}

      {isChangePassword ? (
        <>
          <PasswordField
            label="새 비밀번호"
            name="newPassword"
            value={newPassword}
            visible={showNewPassword}
            error={fieldErrors.newPassword}
            autoComplete="new-password"
            onChange={updateNewPassword}
            onToggleVisible={() => setShowNewPassword((visible) => !visible)}
          />
          <PasswordField
            label="새 비밀번호 확인"
            name="newPasswordConfirm"
            value={newPasswordConfirm}
            visible={showNewPasswordConfirm}
            error={fieldErrors.newPasswordConfirm ?? (passwordsMismatch ? "새 비밀번호가 일치하지 않습니다." : undefined)}
            autoComplete="new-password"
            onChange={updateNewPasswordConfirm}
            onToggleVisible={() => setShowNewPasswordConfirm((visible) => !visible)}
          />
        </>
      ) : null}

      <button
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-accent px-4 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-70"
        disabled={pending || passwordsMismatch}
        type="submit"
      >
        {pending ? <Loader2 className="animate-spin" size={17} aria-hidden /> : null}
        {!pending && isChangePassword ? <KeyRound size={17} aria-hidden /> : null}
        {!pending && !isChangePassword ? <Search size={17} aria-hidden /> : null}
        {isChangePassword ? "비밀번호 변경" : "아이디 찾기"}
      </button>

      <div className="text-center text-sm text-text-secondary">
        <Link className="font-semibold text-accent hover:underline" href="/signup">
          계정이 없으면 회원가입
        </Link>
      </div>
    </form>
  );
}
