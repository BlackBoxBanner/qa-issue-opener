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
  }
}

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
        });
        if (!user || !user.active) return null;

        const valid = await bcrypt.compare(
          parsed.data.password,
          user.passwordHash,
        );
        if (!valid) return null;

        await recordActivity({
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
      if (user) {
        token.id = user.id!;
        token.role = user.role as AppRole;
        token.username = user.username as string;
        if (user.name) token.name = user.name;
      }
      if (trigger === "update" && session && typeof session.name === "string") {
        token.name = session.name;
      }

      // After a DB reset, JWT may still hold a deleted user id. Re-bind by username.
      if (token.username) {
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
        } catch {
          /* ignore — middleware/edge must stay resilient */
        }
      }

      return token;
    },
  },
});
