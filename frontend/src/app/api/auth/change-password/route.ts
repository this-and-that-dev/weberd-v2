import { NextResponse } from "next/server";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { changePasswordSchema } from "@/lib/auth/validation";
import { prisma } from "@/lib/db/prisma";
import {
  getUserPiiHash,
  normalizeEmail,
  normalizePhoneNumber,
} from "@/lib/security/user-pii-crypto.mjs";

export const runtime = "nodejs";

function fieldError(field: string, message: string) {
  return NextResponse.json(
    {
      fieldErrors: {
        [field]: message,
      },
    },
    { status: 400 },
  );
}

function buildIdentityConditions(phoneNumber?: string, email?: string) {
  const conditions = [];

  if (phoneNumber) {
    conditions.push({ phoneNumberHash: getUserPiiHash(normalizePhoneNumber(phoneNumber)) });
  }

  if (email) {
    conditions.push({ emailHash: getUserPiiHash(normalizeEmail(email)) });
  }

  return conditions;
}

const accountMismatchMessage = "입력한 정보와 일치하는 계정을 찾을 수 없습니다.";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = changePasswordSchema.safeParse(body);

  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return fieldError(String(issue?.path[0] ?? "form"), issue?.message ?? "입력값을 확인하세요.");
  }

  const user = await prisma.user.findFirst({
    where: {
      loginId: parsed.data.loginId,
      name: parsed.data.name,
      OR: buildIdentityConditions(parsed.data.phoneNumber, parsed.data.email),
    },
    select: {
      id: true,
      passwordHash: true,
    },
  });

  if (!user) {
    return fieldError("form", accountMismatchMessage);
  }

  if (await verifyPassword(parsed.data.newPassword, user.passwordHash)) {
    return fieldError("newPassword", "기존 비밀번호와 다른 새 비밀번호를 입력하세요.");
  }

  await prisma.$executeRaw`
    UPDATE "User"
    SET "passwordHash" = ${await hashPassword(parsed.data.newPassword)},
        "passwordChangedAt" = NOW(),
        "updatedAt" = NOW()
    WHERE id = ${user.id}
  `;

  return NextResponse.json({ ok: true });
}
