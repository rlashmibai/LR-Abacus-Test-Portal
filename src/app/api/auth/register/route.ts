import { NextRequest, NextResponse } from "next/server";
import { isUserIdTaken, saveStudent, nextStudentId } from "@/lib/store";
import {
  encodeSession,
  hashPassword,
  SESSION_COOKIE,
  SESSION_COOKIE_OPTIONS,
} from "@/lib/auth";
import { asText, readBody, newAccountProblem } from "@/lib/accountRules";
import type { Student } from "@/lib/types";

export async function POST(req: NextRequest) {
  const body = await readBody(req);
  const userId = asText(body.userId).trim();
  const name = asText(body.name).trim();
  const password = asText(body.password);

  const problem = newAccountProblem(userId, name, password);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  if (await isUserIdTaken(userId)) {
    return NextResponse.json(
      { error: "That User ID is already registered." },
      { status: 409 }
    );
  }

  const student: Student = {
    id: await nextStudentId(),
    userId,
    name,
    centerName: "Demo Center", // stored with every account; not shown or used
    level: "LEVEL 3", // not shown or used anywhere - tests are picked by operation/difficulty, not level
    passwordHash: hashPassword(password),
  };

  await saveStudent(student);

  const res = NextResponse.json({ ok: true });
  res.cookies.set(
    SESSION_COOKIE,
    encodeSession({ kind: "student", studentId: student.id }),
    SESSION_COOKIE_OPTIONS
  );
  return res;
}
