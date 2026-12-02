import { NextRequest, NextResponse } from "next/server";
import { getStudents, saveStudents } from "@/lib/store";
import { hashPassword } from "@/lib/auth";

// "Forgot password": a student gives their User ID and a new password - no
// current password needed. Because nothing proves who is asking, the site's
// admin account is deliberately excluded (it can see everyone's data), and
// the response never reveals anything beyond whether the ID exists.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const userId: string = (body.userId ?? "").trim();
  const newPassword: string = body.newPassword ?? "";

  if (!userId || !newPassword) {
    return NextResponse.json(
      { error: "User ID and new password are required." },
      { status: 400 }
    );
  }
  if (newPassword.length < 4) {
    return NextResponse.json(
      { error: "New password must be at least 4 characters." },
      { status: 400 }
    );
  }

  const adminUserId = process.env.ADMIN_USER_ID;
  if (adminUserId && userId.toLowerCase() === adminUserId.toLowerCase()) {
    return NextResponse.json(
      { error: "This account's password can't be reset here. Please contact the site owner." },
      { status: 403 }
    );
  }

  const students = await getStudents();
  const needle = userId.toLowerCase();
  const idx = students.findIndex((s) => s.userId.toLowerCase() === needle);

  if (idx === -1) {
    return NextResponse.json(
      { error: "No account found with that User ID." },
      { status: 404 }
    );
  }

  // The student chose this password, so any recoverable copy a centre kept
  // for its credentials sheet is now wrong - drop it.
  students[idx] = {
    ...students[idx],
    passwordHash: hashPassword(newPassword),
    passwordEnc: undefined,
  };
  await saveStudents(students);

  return NextResponse.json({ ok: true });
}
