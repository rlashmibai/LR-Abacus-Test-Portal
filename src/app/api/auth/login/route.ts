import { NextRequest, NextResponse } from "next/server";
import { getStudentById, getStudentByUserId } from "@/lib/store";
import { asText, readBody } from "@/lib/accountRules";
import {
  encodeSession,
  verifyPassword,
  SESSION_COOKIE,
  SESSION_COOKIE_OPTIONS,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  const body = await readBody(req);
  const userId = asText(body.userId).trim();
  const password = asText(body.password);

  if (!userId || !password) {
    return NextResponse.json(
      { error: "User ID and password are required." },
      { status: 400 }
    );
  }

  // The chosen User ID first; the Student ID shown on the portal also works.
  const student = (await getStudentByUserId(userId)) ?? (await getStudentById(userId));

  if (student && verifyPassword(password, student.passwordHash)) {
    const res = NextResponse.json({ ok: true });
    res.cookies.set(
      SESSION_COOKIE,
      encodeSession({ kind: "student", studentId: student.id }),
      SESSION_COOKIE_OPTIONS
    );
    return res;
  }

  return NextResponse.json(
    { error: "Incorrect User ID or password." },
    { status: 401 }
  );
}
