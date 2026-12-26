import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { recordActivity } from "@/lib/activity-log";
import { prisma } from "@/lib/db";
import { loginSchema } from "@/lib/validators";
import { authConfig } from "@/auth.config";
import type { AppRole } from "@/lib/types";

declare module "next-auth" {
  interface User {
    role: AppRole;
    username: string;
  }
  interface Session {
    user: {
      id: string;
      username: string;
      name: string;
      role: AppRole;
    };
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    role: AppRole;
    username: string;
    checkedAt?: number;
  }
}

const JWT_REVERIFY_TTL_MS = 5 * 60 * 1000;

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await prisma.user.findUnique({
          where: { username: parsed.data.username.toLowerCase() },
          select: {
            id: true,
            name: true,
            username: true,
            role: true,
            active: true,
            passwordHash: true,
          },
        });
        if (!user || !user.active) return null;

        const valid = await bcrypt.compare(
          parsed.data.password,
          user.passwordHash,
        );
        if (!valid) return null;

        // Fire-and-forget so login latency is not blocked by an activity INSERT.
        void recordActivity({
          actorId: user.id,
          action: "login",
          summary: `Signed in as ${user.username}`,
        });

        return {
          id: user.id,
          name: user.name,
          username: user.username,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user, trigger, session }) {
      const now = Date.now();
      if (user) {
        token.id = user.id!;
        token.role = user.role as AppRole;
        token.username = user.username as string;
        token.checkedAt = now;
        if (user.name) token.name = user.name;
      }
      if (trigger === "update" && session && typeof session.name === "string") {
        token.name = session.name;
      }

      // Periodically re-bind by username (e.g. after DB reset or role change)
      // instead of hitting PostgreSQL on every single auth() call.
      const needsReverify =
        !token.id ||
        !token.checkedAt ||
        now - token.checkedAt > JWT_REVERIFY_TTL_MS;
      if (token.username && needsReverify) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { username: String(token.username).toLowerCase() },
            select: { id: true, role: true, name: true, active: true },
          });
          if (dbUser?.active) {
            token.id = dbUser.id;
            token.role = dbUser.role as AppRole;
            if (dbUser.name) token.name = dbUser.name;
          }
          token.checkedAt = now;
        } catch {
          /* ignore — middleware/edge must stay resilient */
        }
      }

      return token;
    },
  },
});
