import { NextRequest, NextResponse } from "next/server";
import { getSessionStudent } from "@/lib/auth";
import { getStudentById, saveStudent } from "@/lib/store";
import { asText, readBody, MAX_NAME_LENGTH } from "@/lib/accountRules";

export async function POST(req: NextRequest) {
  const student = await getSessionStudent();
  if (!student) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  if (student.isGuest) {
    return NextResponse.json(
      { error: "Guest sessions don't have a profile to edit." },
      { status: 400 }
    );
  }

  const body = await readBody(req);
  const name = asText(body.name).trim();

  if (!name) {
    return NextResponse.json({ error: "Name is required." }, { status: 400 });
  }

  if (name.length > MAX_NAME_LENGTH) {
    return NextResponse.json(
      { error: `Name can be at most ${MAX_NAME_LENGTH} characters.` },
      { status: 400 }
    );
  }

  const existing = await getStudentById(student.id);
  if (!existing) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  await saveStudent({
    ...existing,
    name,
  });

  return NextResponse.json({ ok: true });
}
