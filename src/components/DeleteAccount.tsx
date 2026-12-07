"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";

export default function DeleteAccount({ userId }: { userId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/delete-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Please try again.");
        setLoading(false);
        return;
      }
      router.replace("/login?deleted=1");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  return (
    <section className="mx-auto max-w-lg space-y-3 rounded-2xl bg-surface p-6 shadow-sm ring-1 ring-line md:p-8">
      <h3 className="font-display text-lg font-semibold text-ink">Delete account and data</h3>
      <p className="text-sm text-ink-soft">
        This erases your account and all your scores, results, test papers, streaks and badges.
        You can&apos;t undo it. To use the site again you would start from scratch with a new account.
      </p>

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl border border-bad px-5 py-2.5 text-sm font-semibold text-bad hover:bg-bad-soft"
        >
          <Trash2 size={15} />
          Delete my account
        </button>
      ) : (
        <form onSubmit={handleDelete} className="space-y-3 rounded-xl bg-bad-soft p-4">
          <label className="block text-sm font-medium text-ink">
            Enter the password for {userId} to confirm
            <input
              required
              autoFocus
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft"
            />
          </label>

          {error && <p className="text-sm font-medium text-bad">{error}</p>}

          <div className="flex flex-col-reverse gap-3 sm:flex-row">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setOpen(false);
                setPassword("");
                setError(null);
              }}
              className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink-soft hover:bg-paper sm:flex-1"
            >
              Keep my account
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center justify-center gap-2 rounded-xl bg-bad px-4 py-2.5 text-sm font-semibold text-white hover:bg-bad/90 disabled:opacity-70 sm:flex-1"
            >
              {loading && <Loader2 size={15} className="animate-spin" />}
              Delete everything
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
