import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ForgotForm } from "@/features/auth/forms";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default function ForgotPage() {
  return (
    <>
      <Link href="/connexion" className="mb-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-navy-900 hover:underline">
        <ArrowLeft className="size-4" /> Retour à la connexion
      </Link>
      <h1 className="font-serif text-[34px] font-bold text-navy-900">Mot de passe oublié</h1>
      <p className="mt-1 mb-7 text-muted">Vous recevrez un lien par e-mail pour choisir un nouveau mot de passe.</p>
      <ForgotForm />
    </>
  );
}
