import { NextResponse } from "next/server";
import { getResultsByStudentId } from "@/lib/store";
import { getSessionStudent } from "@/lib/auth";
import { hideCentreFields } from "@/lib/levels";

export async function GET() {
  const student = await getSessionStudent();
  if (!student) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const results = await getResultsByStudentId(student.id);
  return NextResponse.json(results.map(hideCentreFields));
}
