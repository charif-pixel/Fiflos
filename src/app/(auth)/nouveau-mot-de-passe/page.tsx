import type { Metadata } from "next";
import { NewPasswordForm } from "@/features/auth/forms";
import { requireProfile } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Nouveau mot de passe" };

export default async function NewPasswordPage() {
  const profile = await requireProfile();
  return (
    <>
      <h1 className="font-serif text-[34px] font-bold text-navy-900">Choisissez votre mot de passe</h1>
      <p className="mt-1 mb-7 text-muted">
        {profile.must_change_password
          ? "Pour des raisons de sécurité, remplacez le mot de passe provisoire qui vous a été communiqué."
          : "Définissez le mot de passe de votre compte."}
        <span className="mt-1 block text-[13px]">Compte : {profile.email}</span>
      </p>
      <NewPasswordForm />
    </>
  );
}
