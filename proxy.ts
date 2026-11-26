import { type NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/middleware";

// En Next.js 16 el antiguo "middleware" se llama "proxy".
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|brand/|icons/|manifest.webmanifest|api/auth/login).*)",
  ],
};
