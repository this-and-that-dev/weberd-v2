import { getServerSession } from "next-auth";
import { getToken } from "next-auth/jwt";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { authOptions } from "@/lib/auth/options";
import { shouldInvalidateSessionForPasswordChange } from "@/lib/auth/session-validity";
import { prisma } from "@/lib/db/prisma";

export async function getCurrentSession() {
  return getServerSession(authOptions);
}

export async function requireUser(callbackUrl = "/") {
  const session = await getCurrentSession();

  if (!session?.user?.id) {
    redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }

  return session.user;
}

export async function getApiUserId(request: NextRequest) {
  const token = await getToken({ req: request });
  const userId = token?.id ? String(token.id) : null;

  if (!userId) {
    return null;
  }

  const users = await prisma.$queryRaw<{ passwordChangedAt: Date | null }[]>`
    SELECT "passwordChangedAt"
    FROM "User"
    WHERE id = ${userId}
    LIMIT 1
  `;
  const passwordChangedAt = users[0]?.passwordChangedAt;

  if (!users[0] || shouldInvalidateSessionForPasswordChange(passwordChangedAt, token?.iat)) {
    return null;
  }

  return userId;
}
