import Link from "next/link";
import { ListChecks, Award, Trophy, ArrowRight, Flame } from "lucide-react";
import { getResultsByStudentId } from "@/lib/store";
import { requireSessionOrRedirect } from "@/lib/auth";
import AbacusIllustration from "@/components/AbacusIllustration";
import { pickQuote, todaySeed } from "@/lib/quotes";
import { computeStreakInfo } from "@/lib/streak";

const DAY_INITIALS = ["S", "M", "T", "W", "T", "F", "S"];

export default async function DashboardPage() {
  const student = await requireSessionOrRedirect();
  const studentResults = await getResultsByStudentId(student.id);
  const lastResult = studentResults[0];
  const streak = computeStreakInfo(studentResults);
  const bestPercent = studentResults.length
    ? Math.max(...studentResults.map((r) => r.scorePercent))
    : null;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-brand-soft p-8 md:p-10">
        <div className="min-w-0 max-w-xl break-words">
          <h2 className="font-display text-3xl font-semibold text-ink md:text-4xl">
            Hi {student.name}{" "}👋
          </h2>
          <p className="mt-3 text-ink-soft">
            Ready for some practice? Pick a test and begin.
          </p>
          <p className="mt-3 font-display text-sm italic text-ink-soft">
            &ldquo;{pickQuote(todaySeed())}&rdquo;
          </p>
          <Link
            href="/test-setup"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-white transition hover:bg-brand-dark"
          >
            Choose your test
            <ArrowRight size={16} />
          </Link>
        </div>
        <AbacusIllustration className="pointer-events-none absolute right-2 top-1/2 hidden h-56 w-56 -translate-y-1/2 lg:block" />
      </section>

      {/* Quick stats */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          icon={<ListChecks size={18} />}
          label="Tests Taken"
          value={String(studentResults.length)}
        />
        <StatCard
          icon={<Trophy size={18} />}
          label="Best Score"
          value={bestPercent === null ? "-" : `${bestPercent}%`}
        />
        <StatCard
          icon={<Award size={18} />}
          label="Last Score"
          value={
            lastResult ? `${lastResult.score}/${lastResult.totalMarks}` : "-"
          }
        />
      </section>

      {/* Streak */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-surface p-5 shadow-sm ring-1 ring-line">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold-soft text-gold">
            <Flame size={20} />
          </div>
          <div>
            <p className="text-base font-bold text-ink">
              {streak.currentStreak > 0
                ? `${streak.currentStreak}-day streak`
                : "No streak yet"}
            </p>
            <p className="text-xs text-ink-soft">
              {streak.currentStreak > 0
                ? "Keep it going - practice today!"
                : "Complete a test today to start one"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {streak.last7Days.map((day, i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <span className="text-xs font-semibold uppercase text-ink-soft">
                {DAY_INITIALS[day.weekday]}
              </span>
              <div
                className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                  day.active
                    ? "bg-good text-white"
                    : day.isToday
                    ? "border-2 border-dashed border-brand/50 text-ink-faint"
                    : "bg-paper text-ink-faint"
                }`}
              >
                {day.active ? "✓" : ""}
              </div>
            </div>
          ))}
        </div>
      </section>

      {lastResult && (
        <section className="rounded-2xl bg-surface p-6 shadow-sm ring-1 ring-line">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm text-ink-soft">Your most recent test</p>
              <p className="text-base font-semibold text-ink">
                {lastResult.operationLabel ?? lastResult.level} · {lastResult.scorePercent}% score
              </p>
            </div>
            <Link
              href={`/results/${lastResult.id}`}
              className="inline-flex items-center gap-1 rounded-lg bg-paper px-4 py-2 text-sm font-semibold text-ink-soft hover:bg-brand-soft hover:text-brand"
            >
              View Result
              <ArrowRight size={14} />
            </Link>
          </div>
        </section>
      )}

      {/* Needed if someone asks for their data to be deleted. */}
      <p className="break-all text-center text-xs text-ink-soft">Student ID: {student.id}</p>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-surface p-5 shadow-sm ring-1 ring-line">
      <div className="rounded-xl bg-brand-soft p-2.5 text-brand">
        {icon}
      </div>
      <div>
        <p className="text-xs text-ink-soft">{label}</p>
        <p className="text-base font-bold text-ink">{value}</p>
      </div>
    </div>
  );
}
