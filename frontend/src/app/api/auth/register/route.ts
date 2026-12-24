import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/auth/password";
import { registerSchema } from "@/lib/auth/validation";
import { prisma } from "@/lib/db/prisma";
import { encryptUserPii, getUserPiiHash, normalizeEmail } from "@/lib/security/user-pii-crypto.mjs";
import { buildVerificationUrl, createVerificationToken, sendVerificationEmail } from "@/lib/auth/email-verification";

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

export async function POST(request: Request) {
  const requireEmailVerification = process.env.EMAIL_VERIFICATION_REQUIRED === "true";
  const body = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);

  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return fieldError(String(issue?.path[0] ?? "form"), issue?.message ?? "입력값을 확인하세요.");
  }

  const normalizedEmail = normalizeEmail(parsed.data.loginId);
  const emailHash = getUserPiiHash(normalizedEmail);
  const createdAt = new Date();

  try {
    await prisma.user.create({
      data: {
        loginId: parsed.data.loginId,
        passwordHash: await hashPassword(parsed.data.password),
        name: parsed.data.name,
        phoneNumberEncrypted: null,
        phoneNumberHash: null,
        emailEncrypted: encryptUserPii(normalizedEmail),
        emailHash,
        emailVerified: requireEmailVerification ? null : createdAt,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return fieldError("loginId", "이미 가입된 아이디입니다.");
    }

    throw error;
  }

  if (!requireEmailVerification) {
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  const { token } = await createVerificationToken(parsed.data.loginId);
  const sendResult = await sendVerificationEmail(parsed.data.loginId, buildVerificationUrl(token));

  if (!sendResult.ok) {
    await prisma.$transaction([
      prisma.user.delete({
        where: {
          loginId: parsed.data.loginId,
        },
      }),
      prisma.verificationToken.deleteMany({
        where: {
          identifier: parsed.data.loginId,
        },
      }),
    ]);

    return fieldError("form", sendResult.message ?? "이메일 인증 메일 발송에 실패했습니다.");
  }

  return NextResponse.json(
    {
      ok: true,
      message: "인증 메일을 보냈습니다. 메일함의 링크를 눌러 회원가입을 완료해주세요.",
    },
    { status: 201 },
  );
}
