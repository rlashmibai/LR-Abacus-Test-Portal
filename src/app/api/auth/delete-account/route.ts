import { NextRequest, NextResponse } from "next/server";
import { getSessionStudent, isAdmin, verifyPassword, SESSION_COOKIE } from "@/lib/auth";
import { deleteStudentAndData } from "@/lib/store";
import { asText, readBody } from "@/lib/accountRules";

// Permanently removes the signed-in account, its results and its test papers.
// Only ever the caller's own account, and only after their password again.
export async function POST(req: NextRequest) {
  const student = await getSessionStudent();
  if (!student) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  if (student.isGuest) {
    return NextResponse.json({ error: "Guest sessions have no account to delete." }, { status: 400 });
  }
  // If the admin account were deleted, anyone could register that User ID
  // again and see everyone's data.
  if (isAdmin(student)) {
    return NextResponse.json({ error: "The site owner's account can't be deleted here." }, { status: 403 });
  }

  const body = await readBody(req);
  if (!verifyPassword(asText(body.password), student.passwordHash)) {
    return NextResponse.json({ error: "That password isn't right." }, { status: 403 });
  }

  await deleteStudentAndData(student.id);

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}
