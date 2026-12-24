import { NextResponse } from "next/server";
import { findLoginIdSchema } from "@/lib/auth/validation";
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

function maskLoginId(loginId: string) {
  if (loginId.length <= 2) {
    return `${loginId[0] ?? ""}*`;
  }

  if (loginId.length <= 4) {
    return `${loginId.slice(0, 1)}${"*".repeat(loginId.length - 1)}`;
  }

  return `${loginId.slice(0, 2)}${"*".repeat(Math.max(2, loginId.length - 4))}${loginId.slice(-2)}`;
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

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = findLoginIdSchema.safeParse(body);

  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return fieldError(String(issue?.path[0] ?? "form"), issue?.message ?? "입력값을 확인하세요.");
  }

  const user = await prisma.user.findFirst({
    where: {
      name: parsed.data.name,
      OR: buildIdentityConditions(parsed.data.phoneNumber, parsed.data.email),
    },
    select: {
      loginId: true,
    },
  });

  if (!user) {
    return NextResponse.json(
      {
        found: false,
        message: "입력한 정보와 일치하는 계정을 찾을 수 없습니다.",
      },
      { status: 200 },
    );
  }

  return NextResponse.json({
    found: true,
    maskedLoginId: maskLoginId(user.loginId),
  });
}
