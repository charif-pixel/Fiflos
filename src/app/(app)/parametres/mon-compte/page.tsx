import type { Metadata } from "next";
import { requireProfile } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { ChangePasswordForm, MyProfileForm } from "@/features/users/my-account";

export const metadata: Metadata = { title: "Mon compte" };

export default async function MyAccountPage() {
  const me = await requireProfile();
  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <MyProfileForm fullName={me.full_name} jobTitle={me.job_title ?? ""} phone={me.phone ?? ""} email={me.email} roleLabel={ROLE_LABELS[me.role]} />
      <ChangePasswordForm />
    </div>
  );
}
