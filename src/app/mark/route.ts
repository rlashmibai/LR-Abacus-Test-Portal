import { NextRequest, NextResponse } from "next/server";
import {
  getSessionStudent,
  signWho,
  WHO_COOKIE,
  WHO_COOKIE_MAX_AGE,
  type WhoMarker,
} from "@/lib/auth";

// Labels this browser in the admin "Homepage Views" table:
//   /mark?as=claude  - views from this browser show as "Claude"
//   /mark?as=you     - views show as "You" (only works while signed in as the admin)
//   /mark?as=clear   - removes the label
// It only changes a label on the views table; it opens nothing up.
function text(message: string, status = 200): NextResponse {
  return new NextResponse(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function GET(req: NextRequest) {
  const as = req.nextUrl.searchParams.get("as");

  if (as === "clear") {
    const res = text("Marker removed. Views from this browser are labelled normally again.");
    res.cookies.set(WHO_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
    return res;
  }

  if (as !== "claude" && as !== "you") {
    return text("Use /mark?as=claude, /mark?as=you or /mark?as=clear", 400);
  }

  if (as === "you") {
    const student = await getSessionStudent();
    const adminUserId = process.env.ADMIN_USER_ID;
    const isAdmin =
      Boolean(student && !student.isGuest && adminUserId) &&
      student!.userId.toLowerCase() === adminUserId!.toLowerCase();
    if (!isAdmin) return text("Sign in as the admin first, then open this link again.", 403);
  }

  const who: WhoMarker = as;
  const res = text(
    `Done. Homepage views from this browser will now show as "${who === "you" ? "You" : "Claude"}".`
  );
  res.cookies.set(WHO_COOKIE, signWho(who), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: WHO_COOKIE_MAX_AGE,
  });
  return res;
}
