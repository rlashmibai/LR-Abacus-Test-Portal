import { redirect } from "next/navigation";
import { requireSessionOrRedirect } from "@/lib/auth";
import { getResultForTest } from "@/lib/store";
import TestRunner from "@/components/TestRunner";

export default async function TestPage({
  params,
}: {
  params: Promise<{ testId: string }>;
}) {
  const student = await requireSessionOrRedirect();
  const { testId } = await params;
  const done = await getResultForTest(student.id, testId);
  if (done) redirect(`/results/${done.id}`); // already submitted
  return <TestRunner testId={testId} />;
}
