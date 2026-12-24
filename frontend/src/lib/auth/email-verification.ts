import crypto from "node:crypto";

import { prisma } from "@/lib/db/prisma";

const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const DEV = process.env.NODE_ENV !== "production";

type SendResult = {
  ok: boolean;
  message?: string;
  verificationUrl?: string;
};

export function buildVerificationUrl(token: string) {
  const appUrl = process.env.NEXTAUTH_URL ?? "http://localhost:3000";
  const baseUrl = appUrl.replace(/\/$/, "");

  return `${baseUrl}/api/auth/verify-email?token=${encodeURIComponent(token)}`;
}

export function buildVerificationToken() {
  return crypto.randomBytes(32).toString("hex");
}

export async function createVerificationToken(identifier: string) {
  const token = buildVerificationToken();
  const expires = new Date(Date.now() + VERIFICATION_TTL_MS);

  await prisma.verificationToken.deleteMany({
    where: {
      identifier,
    },
  });

  await prisma.verificationToken.create({
    data: {
      identifier,
      token,
      expires,
    },
  });

  return { token, expires };
}

export async function consumeVerificationToken(token: string) {
  const matched = await prisma.verificationToken.findFirst({
    where: {
      token,
      expires: {
        gt: new Date(),
      },
    },
  });

  if (!matched) {
    return null;
  }

  await prisma.$transaction([
    prisma.user.updateMany({
      where: {
        loginId: matched.identifier,
      },
      data: {
        emailVerified: new Date(),
      },
    }),
    prisma.verificationToken.deleteMany({
      where: {
        identifier: matched.identifier,
      },
    }),
  ]);

  return matched;
}

export async function sendVerificationEmail(to: string, verificationUrl: string): Promise<SendResult> {
  const webhookUrl = process.env.EMAIL_VERIFICATION_WEBHOOK_URL;

  if (!webhookUrl) {
    if (DEV) {
      console.info(`[DEV] 이메일 인증 링크: ${verificationUrl}`);
      return {
        ok: true,
        message: "개발 모드에서는 콘솔에 인증 링크를 출력합니다.",
      };
    }

    return {
      ok: false,
      message: "이메일 발송 설정이 없습니다. EMAIL_VERIFICATION_WEBHOOK_URL을 설정하세요.",
    };
  }

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        to,
        verificationUrl,
        subject: "Web ERD 회원가입 이메일 인증",
      }),
    });

    if (!response.ok) {
      return {
        ok: false,
        message: `이메일 발송 요청이 실패했습니다. (${response.status})`,
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      message: "이메일 발송 중 오류가 발생했습니다.",
    };
  }
}
