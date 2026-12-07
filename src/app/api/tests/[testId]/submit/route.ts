import { NextRequest, NextResponse } from "next/server";
import { getSession, saveResult, getResultForTest } from "@/lib/store";
import { getSessionStudent } from "@/lib/auth";
import { readBody } from "@/lib/accountRules";
import { markAnswers, recordedSeconds } from "@/lib/marking";
import type { TestResult } from "@/lib/types";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
) {
  const student = await getSessionStudent();
  if (!student) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const { testId } = await params;
  const session = await getSession(testId);
  if (!session || session.studentId !== student.id) {
    return NextResponse.json({ error: "Test not found" }, { status: 404 });
  }

  // A test is marked once. Sending it again returns that first result.
  const earlier = await getResultForTest(student.id, session.id);
  if (earlier) return NextResponse.json({ resultId: earlier.id });

  const body = await readBody(req);
  const timeTakenSeconds = recordedSeconds(body.timeTakenSeconds, session);
  const autoSubmitted = Boolean(body.autoSubmitted);
  const breakdown = markAnswers(session.questions, body.answers);

  const answered = breakdown.filter((b) => b.givenAnswer !== null).length;
  const correct = breakdown.filter((b) => b.isCorrect).length;
  const unanswered = session.totalQuestions - answered;
  const score = correct; // 1 mark per question, no negative marking
  const scorePercent = Math.round((score / session.totalMarks) * 100);

  const result: TestResult = {
    id: `res_${session.id}`, // fixed per test, so it can only be saved once
    testId: session.id,
    studentId: session.studentId,
    studentName: session.studentName,
    userId: session.userId,
    studentIdNumber: session.studentIdNumber,
    centerName: session.centerName,
    level: session.level,
    operation: session.operation,
    operationLabel: session.operationLabel,
    variant: session.variant,
    mode: session.mode,
    totalQuestions: session.totalQuestions,
    totalMarks: session.totalMarks,
    answered,
    unanswered,
    correct,
    score,
    scorePercent,
    timeTakenSeconds,
    status: autoSubmitted ? "Auto-Submitted" : "Completed",
    submittedAt: new Date().toISOString(),
    breakdown,
  };

  await saveResult(result);

  return NextResponse.json({ resultId: result.id });
}
