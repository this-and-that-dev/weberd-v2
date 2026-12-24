"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { hashPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/db/prisma";
import {
  encryptUserPii,
  getUserPiiHash,
  normalizeEmail,
  normalizePhoneNumber,
} from "@/lib/security/user-pii-crypto.mjs";
import { normalizeProfileImageInput } from "@/lib/user-avatar/user-avatar.mjs";
import { requireUser } from "@/server/auth/session";

const requiredText = z
  .string()
  .trim()
  .min(1, "이름을 입력하세요.")
  .max(40, "이름은 40자 이하로 입력하세요.");
const optionalText = z.string().trim().optional().or(z.literal(""));
const optionalEmail = optionalText.transform((value) => value || undefined);
const optionalPhoneNumber = optionalText
  .transform((value) => value || undefined)
  .refine((value) => value === undefined || /^\d{3}-\d{4}-\d{4}$/.test(value), {
    message: "핸드폰번호는 ###-####-#### 형식으로 입력하세요.",
  })
  .transform((value) => value);

const updateProfileSchema = z
  .object({
    name: requiredText,
    email: optionalEmail.superRefine((value, context) => {
      if (value === undefined) {
        return;
      }

      const parsedEmail = z.string().trim().email("이메일 형식이 올바르지 않습니다.").safeParse(value);
      if (!parsedEmail.success) {
        context.addIssue({
          code: "custom",
          message: "이메일 형식이 올바르지 않습니다.",
          path: ["email"],
        });
      }
    }),
    phoneNumber: optionalPhoneNumber,
    profileImage: z.string().optional().transform((value) => value?.trim() ?? ""),
    newPassword: z.string().optional().transform((value) => value?.trim() ?? ""),
    newPasswordConfirm: z.string().optional().transform((value) => value?.trim() ?? ""),
  })
  .superRefine((value, context) => {
    const wantsPasswordChange = value.newPassword.length > 0 || value.newPasswordConfirm.length > 0;

    if (!wantsPasswordChange) {
      return;
    }

    if (value.newPassword.length === 0) {
      context.addIssue({
        code: "custom",
        message: "새 비밀번호를 입력하세요.",
        path: ["newPassword"],
      });
      return;
    }

    if (value.newPasswordConfirm.length === 0) {
      context.addIssue({
        code: "custom",
        message: "새 비밀번호 확인을 입력하세요.",
        path: ["newPasswordConfirm"],
      });
      return;
    }

    if (value.newPassword.length < 8) {
      context.addIssue({
        code: "custom",
        message: "비밀번호는 8자 이상 입력하세요.",
        path: ["newPassword"],
      });
    }

    if (value.newPassword !== value.newPasswordConfirm) {
      context.addIssue({
        code: "custom",
        message: "비밀번호가 일치하지 않습니다.",
        path: ["newPasswordConfirm"],
      });
    }
  });

function readForm(formData: FormData) {
  return Object.fromEntries(formData.entries());
}

function appendQuery(path: string, query: Record<string, string>) {
  const queryEntries = Object.entries(query).filter(
    ([, value]) => value !== undefined && value !== null && String(value) !== "",
  );

  if (queryEntries.length === 0) {
    return path;
  }

  const [base, hash] = path.split("#");
  const search = new URLSearchParams(queryEntries).toString();
  const delimiter = base.includes("?") ? "&" : "?";
  const withQuery = `${base}${delimiter}${search}`;

  return hash ? `${withQuery}#${hash}` : withQuery;
}

function fail(path: string, message: string): never {
  redirect(appendQuery(path, { error: message }));
}

export async function updateProfileAction(formData: FormData) {
  const user = await requireUser("/profile");
  const parsed = updateProfileSchema.safeParse(readForm(formData));

  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? "입력값을 확인하세요.";
    fail("/profile", firstError);
  }

  const normalizedEmail = parsed.data.email ? normalizeEmail(parsed.data.email) : undefined;
  const normalizedPhoneNumber = parsed.data.phoneNumber ? normalizePhoneNumber(parsed.data.phoneNumber) : undefined;
  const emailHash = normalizedEmail ? getUserPiiHash(normalizedEmail) : undefined;
  const existingUser = await prisma.user.findUnique({
    where: {
      id: user.id,
    },
    select: {
      emailHash: true,
      loginId: true,
    },
  });

  if (!existingUser) {
    fail("/profile", "사용자 정보를 확인할 수 없습니다.");
  }
  const profileImage = normalizeProfileImageInput(parsed.data.profileImage);

  if (!profileImage.ok) {
    const profileImageError =
      "message" in profileImage && typeof profileImage.message === "string"
        ? profileImage.message
        : "프로필 아이콘 입력값을 확인하세요.";
    fail("/profile", profileImageError);
  }

  const normalizedProfileImage = profileImage.value ?? null;

  if (emailHash) {
    const existingEmailUser = await prisma.user.findFirst({
      where: {
        emailHash,
        NOT: {
          id: user.id,
        },
      },
      select: { id: true },
    });

    if (existingEmailUser) {
      fail("/profile", "다른 계정에서 사용 중인 이메일입니다.");
    }
  }

  const updatePayload: {
    name: string;
    emailEncrypted?: string | null;
    emailHash?: string | null;
    phoneNumberEncrypted?: string | null;
    phoneNumberHash?: string | null;
    image: string | null;
    passwordHash?: string;
    passwordChangedAt?: Date;
  } = {
    name: parsed.data.name,
    image: normalizedProfileImage,
  };
  if (parsed.data.email) {
    updatePayload.emailEncrypted = encryptUserPii(normalizedEmail);
    updatePayload.emailHash = emailHash;
  } else {
    const isPrimaryEmailStillStored = existingUser.emailHash === getUserPiiHash(normalizeEmail(existingUser.loginId));

    if (!isPrimaryEmailStillStored) {
      updatePayload.emailEncrypted = null;
      updatePayload.emailHash = null;
    }
  }

  if (parsed.data.phoneNumber) {
    updatePayload.phoneNumberEncrypted = encryptUserPii(normalizedPhoneNumber);
    updatePayload.phoneNumberHash = getUserPiiHash(normalizedPhoneNumber);
  } else {
    updatePayload.phoneNumberEncrypted = null;
    updatePayload.phoneNumberHash = null;
  }

  if (parsed.data.newPassword.length > 0) {
    updatePayload.passwordHash = await hashPassword(parsed.data.newPassword);
    updatePayload.passwordChangedAt = new Date();
  }

  await prisma.user.update({
    where: {
      id: user.id,
    },
    data: updatePayload,
  });

  redirect("/profile?success=1");
}
