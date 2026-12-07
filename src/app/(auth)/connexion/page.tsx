import type { Metadata } from "next";
import { LoginForm } from "@/features/auth/forms";

export const metadata: Metadata = { title: "Connexion" };

const NOTICES: Record<string, string> = {
  compte: "Votre compte est désactivé ou introuvable. Contactez l'administrateur.",
  lien: "Ce lien est invalide ou a expiré. Demandez-en un nouveau.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ suite?: string; erreur?: string }> }) {
  const { suite, erreur } = await searchParams;
  return (
    <>
      <h1 className="font-serif text-[34px] font-bold text-navy-900">Connexion</h1>
      <p className="mt-1 mb-7 text-muted">Saisissez vos identifiants pour accéder à votre espace.</p>
      <LoginForm next={suite} notice={erreur ? NOTICES[erreur] : undefined} />
    </>
  );
}
