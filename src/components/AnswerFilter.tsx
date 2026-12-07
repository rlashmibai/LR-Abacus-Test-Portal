"use client";

import { useState, type ReactNode } from "react";

/** Lets a student hide the answers they got right. Cards that were right
 * carry data-right="true". */
export default function AnswerFilter({
  missed,
  total,
  children,
}: {
  missed: number;
  total: number;
  children: ReactNode;
}) {
  const [onlyMissed, setOnlyMissed] = useState(false);

  return (
    <div className={onlyMissed ? "[&_[data-right=true]]:hidden" : undefined}>
      {/* Pointless when everything was right, or nothing was. */}
      {missed > 0 && missed < total && (
        <button
          type="button"
          onClick={() => setOnlyMissed((v) => !v)}
          aria-pressed={onlyMissed}
          className="mb-4 w-full rounded-xl border border-brand/40 bg-brand-soft px-4 py-2.5 text-sm font-semibold text-brand hover:bg-brand-soft/70 sm:w-auto"
        >
          {onlyMissed ? "Show all answers" : `Show wrong and skipped (${missed})`}
        </button>
      )}
      {children}
    </div>
  );
}
