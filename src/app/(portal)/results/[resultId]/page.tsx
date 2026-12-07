import Link from "next/link";
import { notFound } from "next/navigation";
import { User, FileText } from "lucide-react";
import { getResult } from "@/lib/store";
import { requireSessionOrRedirect } from "@/lib/auth";
import AbacusIllustration from "@/components/AbacusIllustration";
import AnswerFilter from "@/components/AnswerFilter";
import { formatDateTime } from "@/lib/dates";
import { formatRow } from "@/lib/formatRow";

function formatClock(totalSeconds: number) {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export default async function ResultDetailPage({
  params,
}: {
  params: Promise<{ resultId: string }>;
}) {
  const student = await requireSessionOrRedirect();
  const { resultId } = await params;
  const result = await getResult(resultId);
  if (!result || result.studentId !== student.id) notFound();

  const ringColor =
    result.scorePercent >= 70
      ? "var(--good)"
      : result.scorePercent >= 40
      ? "var(--gold)"
      : "var(--bad)";

  return (
    <div className="w-full space-y-6">
      <section className="relative overflow-hidden rounded-3xl bg-brand-soft p-6 sm:p-8">
        <div className="relative flex items-center justify-between gap-6 max-sm:flex-col max-sm:text-center">
          <div className="flex min-w-0 items-center gap-5">
          <AbacusIllustration className="hidden h-28 w-28 shrink-0 opacity-60 lg:block" />
          <div className="min-w-0">
            <span className="inline-block rounded-full bg-white px-3 py-1 text-xs font-bold tracking-wide text-brand">
              RESULT DETAILS
            </span>
            <h2 className="mt-3 font-display text-3xl font-semibold text-ink">
              Test Result
            </h2>
            <p className="mt-1 text-ink-soft">
              {result.studentName} · {result.operationLabel ?? result.level}
            </p>
          </div>
          </div>

          <div className="flex shrink-0 flex-col items-center">
            <div
              className="flex h-28 w-28 items-center justify-center rounded-full"
              style={{
                background: `conic-gradient(${ringColor} ${result.scorePercent * 3.6}deg, var(--line) 0deg)`,
              }}
            >
              <div className="flex h-[88px] w-[88px] flex-col items-center justify-center rounded-full bg-surface">
                <span className="text-2xl font-extrabold text-ink">
                  {result.score}
                </span>
                <span className="text-xs text-ink-soft">
                  /{result.totalMarks}
                </span>
              </div>
            </div>
            <p className="mt-2 text-sm font-semibold" style={{ color: ringColor }}>
              {result.scorePercent}% Score
            </p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Stat label="Total Questions" value={result.totalQuestions} tone="brand" />
        <Stat label="Answered" value={result.answered} tone="good" />
        <Stat label="Unanswered" value={result.unanswered} tone="gold" />
        <Stat label="Correct" value={result.correct} tone="brand" />
        <Stat
          label="Time Taken"
          value={formatClock(result.timeTakenSeconds)}
          tone="good"
          className="max-lg:col-span-2"
        />
      </section>

      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <InfoCard icon={<User size={18} />} title="Student Information">
          <Row label="Student Name" value={result.studentName} />
          <Row label="User ID" value={result.userId} />
          <Row label="Student ID" value={result.studentIdNumber} />
        </InfoCard>

        <InfoCard icon={<FileText size={18} />} title="Test Information">
          <Row label="Test Type" value={result.operationLabel ?? result.level} />
          <Row label="Mode" value={result.mode === "practice" ? "Practice (Untimed)" : "Exam (Timed)"} />
          <Row label="Status" value={result.status} />
          <Row label="Total Marks" value={String(result.totalMarks)} />
          <Row label="Marks Taken" value={result.answered > 0 ? String(result.score) : "-"} />
          <Row label="Submitted" value={formatDateTime(result.submittedAt)} />
        </InfoCard>
      </section>

      <section className="rounded-2xl bg-surface p-4 shadow-sm ring-1 ring-line sm:p-6 md:p-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-lg font-semibold text-ink">Questions &amp; Answers</h3>
          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
            <span className="flex items-center gap-1 text-good">✓ Correct</span>
            <span className="flex items-center gap-1 text-bad">✗ Wrong</span>
            <span className="flex items-center gap-1 text-ink-faint">- Skipped</span>
          </div>
        </div>
        <AnswerFilter
          missed={result.breakdown.filter((b) => !b.isCorrect).length}
          total={result.breakdown.length}
        >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] sm:gap-4 xl:grid-cols-6">
          {result.breakdown.map((b) => {
            const skipped = b.givenAnswer === null;
            return (
              <div
                key={b.qNo}
                data-right={b.isCorrect}
                className={`flex flex-col rounded-xl border p-3 text-sm sm:px-2.5 ${
                  b.isCorrect || skipped
                    ? "border-line bg-white"
                    : "border-bad bg-bad-soft"
                }`}
              >
                <p className="mb-2 font-bold text-brand">Q.{b.qNo}</p>
                <div className="mb-3 space-y-1 text-right font-mono font-semibold text-ink max-sm:mx-auto max-sm:w-fit">
                  {b.values.map((v, i) => (
                    <div key={i} className="whitespace-nowrap">{formatRow(b.opKind ?? result.operation, v, i, b.signs[i])}</div>
                  ))}
                </div>
                <div className="mt-auto space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-x-1 gap-y-1">
                    <span className={`whitespace-nowrap ${skipped ? "text-ink-faint" : b.isCorrect ? "text-ink-soft" : "text-bad"}`}>
                      {!skipped && !b.isCorrect ? "✗ You" : "You"}
                    </span>
                    <span
                      className={`ml-auto rounded-md px-1.5 py-1 font-bold ${
                        skipped
                          ? "bg-paper text-ink-faint"
                          : b.isCorrect
                          ? "bg-good-soft text-good"
                          : "bg-bad text-white"
                      }`}
                    >
                      {skipped ? "-" : b.givenAnswer}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-1 gap-y-1">
                    <span className={`whitespace-nowrap ${skipped ? "text-ink-faint" : b.isCorrect ? "text-good" : "text-ink-soft"}`}>
                      {skipped ? "- Skipped" : b.isCorrect ? "✓ Correct" : "Correct"}
                    </span>
                    <span className="ml-auto rounded-md bg-good-soft px-1.5 py-1 font-bold text-good">
                      {b.correctAnswer}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        </AnswerFilter>
      </section>

      <div className="flex flex-col gap-3 pb-6 sm:flex-row sm:justify-center">
        <Link
          href="/test-setup"
          className="rounded-xl bg-brand px-6 py-2.5 text-center text-sm font-semibold text-white hover:bg-brand-dark"
        >
          Try another test
        </Link>
        <Link
          href="/results"
          className="rounded-xl bg-paper px-6 py-2.5 text-center text-sm font-semibold text-ink-soft ring-1 ring-line hover:bg-brand-soft hover:text-brand"
        >
          Back to Results
        </Link>
      </div>
    </div>
  );
}

const TONES: Record<string, string> = {
  brand: "bg-brand-soft text-brand",
  good: "bg-good-soft text-good",
  gold: "bg-gold-soft text-ink",
};

function Stat({
  label,
  value,
  tone,
  className = "",
}: {
  label: string;
  value: string | number;
  tone: keyof typeof TONES;
  className?: string;
}) {
  return (
    <div className={`rounded-2xl p-4 text-center shadow-sm ring-1 ring-line ${TONES[tone]} ${className}`}>
      <p className="text-xs font-semibold uppercase tracking-wide opacity-80">
        {label}
      </p>
      <p className="mt-1 text-xl font-extrabold">{value}</p>
    </div>
  );
}

function InfoCard({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-2xl bg-surface p-5 shadow-sm ring-1 ring-line sm:p-6">
      <div className="mb-4 flex items-center gap-3">
        <div className="rounded-xl bg-brand-soft p-2 text-brand">{icon}</div>
        <h3 className="font-display text-base font-semibold text-ink">{title}</h3>
      </div>
      <dl className="divide-y divide-line">{children}</dl>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 text-sm">
      <dt className="shrink-0 text-ink-soft">{label}</dt>
      <dd className="min-w-0 break-words text-right font-semibold text-ink">{value}</dd>
    </div>
  );
}
