import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap, ArrowLeft, ShieldCheck } from "lucide-react";
import { BRAND_SHORT, BRAND_NAME } from "@/lib/brand";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: `Privacy Policy | ${BRAND_NAME}`,
};

export default function PrivacyPolicyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 md:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
              <GraduationCap size={18} />
            </div>
            <span className="font-display text-base font-semibold text-brand sm:text-lg">
              {BRAND_SHORT}
            </span>
          </Link>
          <Link
            href="/"
            className="-my-2.5 flex items-center gap-1.5 py-2.5 text-sm font-semibold text-ink-soft hover:text-brand"
          >
            <ArrowLeft size={15} />
            Back home
          </Link>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto max-w-3xl px-4 py-16 md:px-8">
          <div className="overflow-hidden rounded-3xl bg-surface shadow-sm ring-1 ring-line">
            <div className="flex items-center justify-center gap-2.5 bg-brand px-6 py-5 text-white">
              <ShieldCheck size={20} />
              <h1 className="font-display text-xl font-semibold sm:text-2xl">
                Privacy Policy
              </h1>
            </div>
            <div className="space-y-6 p-6 text-sm leading-relaxed text-ink-soft md:p-10">
              <div>
                <h2 className="font-display text-base font-semibold text-ink">
                  What you need to create an account
                </h2>
                <p className="mt-2">
                  Just three things: a name, a User ID you choose, and a
                  password. Your password is never stored as plain text -
                  it&apos;s protected before it ever reaches the database.
                </p>
                <p className="mt-2">
                  If you use the site as a guest, you don&apos;t give a name or a
                  password. The tests you take as a guest (the questions, your
                  answers and your scores) are still saved, under a numbered
                  guest ID such as GUEST_001 that doesn&apos;t say who you are.
                </p>
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-ink">
                  Delete your account and data anytime
                </h2>
                <p className="mt-2">
                  If you sign in with a User ID, you can delete your account
                  whenever you like: open Profile and choose &ldquo;Delete my
                  account&rdquo;. It erases your account, results, scores and
                  test papers straight away and can&apos;t be undone. The
                  database company may keep backup copies for a short while.
                </p>
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-ink">
                  Why do you need a User ID?
                </h2>
                <p className="mt-2">
                  Your User ID is your login name. It is how the site knows
                  which test history, scores, streaks, and badges belong to
                  you, so you can log back in any time and pick up where you
                  left off. Every User ID is unique, which is why no two
                  students can share one. That&apos;s the only reason it
                  exists.
                </p>
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-ink">
                  What I don&apos;t do
                </h2>
                <p className="mt-2">
                  No ads. No third-party analytics or tracking scripts of any
                  kind. Your data is never sold or rented. Creating an account
                  needs no email address, phone number, or birthdate.
                </p>
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-ink">
                  Other services involved
                </h2>
                <p className="mt-2">
                  The site is hosted by Netlify, and accounts and test results
                  are stored in a database run by Neon. The Contact form asks for
                  your name, email and message so I can reply, and sends them to
                  my inbox through a form service called FormSubmit. These
                  companies handle that information only to provide their
                  service.
                </p>
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-ink">
                  Since this is built for children
                </h2>
                <p className="mt-2">
                  I&apos;d encourage a parent or guardian to be involved when
                  creating an account. I&apos;ve deliberately kept the
                  information collected to the bare minimum needed for the
                  site to work, and nothing more.
                </p>
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-ink">
                  Your data, your control
                </h2>
                <p className="mt-2">
                  Want to see, change, or delete what&apos;s stored about
                  you or your child? Reach out anytime via the{" "}
                  <Link href="/contact" className="font-medium text-brand hover:underline">
                    Contact page
                  </Link>{" "}
                  and I&apos;ll take care of it directly.
                </p>
                <p className="mt-2">
                  You can delete an account yourself from Profile. If you
                  can&apos;t sign in, or want guest results removed, send me the
                  User ID or guest ID and an email address I can reply to.
                  I&apos;ll confirm with you first, then delete the data,
                  normally within 30 days.
                </p>
              </div>
              <p className="text-xs text-ink-faint">Last updated: December 2026.</p>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
