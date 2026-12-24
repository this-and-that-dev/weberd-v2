import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { verifyPassword } from "@/lib/auth/password";
import { shouldInvalidateSessionForPasswordChange } from "@/lib/auth/session-validity";
import { prisma } from "@/lib/db/prisma";

export const authOptions: NextAuthOptions = {
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "아이디 로그인",
      credentials: {
        loginId: { label: "아이디", type: "text" },
        password: { label: "비밀번호", type: "password" },
      },
      async authorize(credentials) {
        const loginId = credentials?.loginId?.trim().toLowerCase();
        const password = credentials?.password;
        const requireEmailVerification = process.env.EMAIL_VERIFICATION_REQUIRED === "true";

        if (!loginId || !password) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: {
            loginId,
          },
          select: {
            id: true,
            image: true,
            name: true,
            loginId: true,
            passwordHash: true,
            emailVerified: true,
          },
        });

        if (!user || !(await verifyPassword(password, user.passwordHash))) {
          return null;
        }

        if (requireEmailVerification && !user.emailVerified) {
          return null;
        }

        return {
          id: user.id,
          image: user.image,
          name: user.name,
          email: user.loginId,
        };
      },
    }),
  ],
  session: {
    strategy: "jwt",
    maxAge: 7 * 24 * 60 * 60,
  },
  jwt: {
    maxAge: 7 * 24 * 60 * 60,
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
      }

      if (token.id && !user) {
        const users = await prisma.$queryRaw<{ passwordChangedAt: Date | null }[]>`
          SELECT "passwordChangedAt"
          FROM "User"
          WHERE id = ${String(token.id)}
          LIMIT 1
        `;
        const passwordChangedAt = users[0]?.passwordChangedAt;

        if (shouldInvalidateSessionForPasswordChange(passwordChangedAt, token.iat)) {
          delete token.id;
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (!token.id) {
        return {
          ...session,
          user: undefined,
        };
      }

      if (session.user) {
        const users = await prisma.$queryRaw<{ image: string | null; name: string | null; loginId: string }[]>`
          SELECT image, name, "loginId"
          FROM "User"
          WHERE id = ${String(token.id)}
          LIMIT 1
        `;
        const user = users[0];
        session.user.id = String(token.id);
        session.user.image = user?.image ?? null;
        session.user.name = user?.name ?? session.user.name;
        session.user.email = user?.loginId ?? session.user.email;
      }

      return session;
    },
  },
};
