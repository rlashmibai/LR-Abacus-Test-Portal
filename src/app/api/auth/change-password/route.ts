import { NextRequest, NextResponse } from "next/server";
import { getStudentByUserId, saveStudent } from "@/lib/store";
import { asText, readBody, passwordProblem } from "@/lib/accountRules";
import { hashPassword } from "@/lib/auth";

// "Forgot password": a student gives their User ID and a new password - no
// current password needed. Because nothing proves who is asking, the site's
// admin account is deliberately excluded (it can see everyone's data), and
// the response never reveals anything beyond whether the ID exists.
export async function POST(req: NextRequest) {
  const body = await readBody(req);
  const userId = asText(body.userId).trim();
  const newPassword = asText(body.newPassword);

  if (!userId || !newPassword) {
    return NextResponse.json(
      { error: "User ID and new password are required." },
      { status: 400 }
    );
  }
  const problem = passwordProblem(newPassword, "New password");
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  const adminUserId = process.env.ADMIN_USER_ID;
  if (adminUserId && userId.toLowerCase() === adminUserId.toLowerCase()) {
    return NextResponse.json(
      { error: "This account's password can't be reset here. Please contact the site owner." },
      { status: 403 }
    );
  }

  const existing = await getStudentByUserId(userId);

  if (!existing) {
    return NextResponse.json(
      { error: "No account found with that User ID." },
      { status: 404 }
    );
  }

  await saveStudent({
    ...existing,
    passwordHash: hashPassword(newPassword),
  });

  return NextResponse.json({ ok: true });
}
