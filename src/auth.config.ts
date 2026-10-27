import type { NextAuthConfig } from "next-auth";
import type { AppRole } from "@/lib/types";
import { homePathForRole } from "@/lib/home-path";

export const authConfig = {
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const isLoggedIn = !!auth?.user;
      const isPublic = pathname.startsWith("/login");
      const home = homePathForRole(auth?.user?.role ?? "DEVELOPER");

      if (pathname.startsWith("/api/auth")) return true;
      if (pathname.startsWith("/api/mcp")) return true;
      if (pathname.startsWith("/.well-known/")) return true;
      if (!isLoggedIn && !isPublic) return false;
      if (isLoggedIn && pathname === "/login") {
        return Response.redirect(new URL(home, request.nextUrl));
      }
      if (pathname.startsWith("/admin") && auth?.user?.role !== "ADMIN") {
        return Response.redirect(new URL(home, request.nextUrl));
      }
      if (pathname.startsWith("/report") && auth?.user?.role !== "QA") {
        return Response.redirect(new URL(home, request.nextUrl));
      }
      if (
        pathname.startsWith("/progress") &&
        auth?.user?.role !== "PM" &&
        auth?.user?.role !== "ADMIN"
      ) {
        return Response.redirect(new URL(home, request.nextUrl));
      }
      if (
        pathname.startsWith("/feature-requests") &&
        auth?.user?.role === "PM"
      ) {
        return Response.redirect(new URL(home, request.nextUrl));
      }
      if (pathname.startsWith("/dashboard") && auth?.user?.role === "QA") {
        return Response.redirect(new URL("/report", request.nextUrl));
      }
      return true;
    },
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
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as AppRole;
        session.user.username = token.username as string;
        if (token.name) session.user.name = token.name as string;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
