import { isAdmin, requireSessionOrRedirect } from "@/lib/auth";
import DeleteAccount from "@/components/DeleteAccount";
import ProfileForm from "@/components/ProfileForm";

export default async function ProfilePage() {
  const student = await requireSessionOrRedirect();

  if (student.isGuest) {
    return (
      <div className="mx-auto max-w-lg space-y-4 rounded-2xl bg-surface p-8 text-center shadow-sm ring-1 ring-line">
        <h2 className="font-display text-xl font-semibold text-ink">
          No Profile to Edit
        </h2>
        <p className="text-sm text-ink-soft">
          Guest sessions have no account, so there&apos;s no profile to update.
          Register for a free account to keep your name and results together.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ProfileForm
        userId={student.userId}
        studentId={student.id}
        initialName={student.name}
      />
      {!isAdmin(student) && <DeleteAccount userId={student.userId} />}
    </div>
  );
}
