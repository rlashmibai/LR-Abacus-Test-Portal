import Link from "next/link";
import { Lock, FileBadge, ArrowRight } from "lucide-react";
import { requireSessionOrRedirect } from "@/lib/auth";
import { getResultsByStudentId } from "@/lib/store";
import { formatDate } from "@/lib/dates";
import { computeAchievements, hasAnyMilestone } from "@/lib/achievements";

export default async function AchievementsPage() {
  const student = await requireSessionOrRedirect();
  const results = await getResultsByStudentId(student.id);
  const achievements = computeAchievements(results);
  const earnedCount = achievements.filter((a) => a.earned).length;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-ink">Achievements</h2>
        <p className="mt-1 text-ink-soft">
          {earnedCount} of {achievements.length} badges earned. Keep practicing to unlock the rest!
        </p>
      </div>

      {hasAnyMilestone(achievements) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand-soft p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand text-white">
              <FileBadge size={20} />
            </div>
            <div>
              <p className="font-semibold text-ink">You&apos;ve unlocked a certificate!</p>
              <p className="text-sm text-ink-soft">
                Download or print a certificate to celebrate your progress.
              </p>
            </div>
          </div>
          <Link
            href="/certificate"
            className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark"
          >
            View Certificate
            <ArrowRight size={16} />
          </Link>
        </div>
      )}

      {/* Two badges per row on a phone instead of fourteen full-width cards. */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {achievements.map((a) => (
          <div
            key={a.id}
            className={`rounded-2xl p-3 text-center shadow-sm ring-1 sm:p-5 ${
              a.earned
                ? "bg-surface ring-line [animation:badge-pop_0.5s_ease-out]"
                : "bg-paper ring-line"
            }`}
          >
            <div
              className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full text-3xl ${
                a.earned ? "bg-gold-soft" : "bg-line"
              }`}
            >
              {a.earned ? a.icon : <Lock size={22} className="text-ink-faint" />}
            </div>
            <p className={`mt-3 font-display text-base font-semibold ${a.earned ? "text-ink" : "text-ink-soft"}`}>
              {a.label}
            </p>
            <p className="mt-1 text-xs text-ink-soft">{a.description}</p>
            {a.earned && a.earnedAt && (
              <p className="mt-2 text-xs font-semibold text-good">
                Earned {formatDate(a.earnedAt)}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
