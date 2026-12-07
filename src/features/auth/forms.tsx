"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Eye, EyeOff, Lock, Mail, ShieldCheck } from "lucide-react";
import { Alert, Field, Input } from "@/components/ui";
import { SubmitButton } from "@/components/ui/client";
import { requestPasswordReset, setNewPassword, signIn } from "./actions";

function PasswordInput({ id, name, invalid, autoComplete }: { id: string; name: string; invalid?: boolean; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
      <Input id={id} name={name} type={show ? "text" : "password"} required autoComplete={autoComplete} aria-invalid={invalid} className="pr-10 pl-9" />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted hover:text-ink"
        aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, action] = useActionState(signIn, null);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="next" value={next ?? ""} />
      {notice && <Alert tone="warning">{notice}</Alert>}
      {state && !state.ok && !fe && <Alert>{state.error}</Alert>}
      <Field label="Adresse e-mail" htmlFor="email" error={fe?.email}>
        <div className="relative">
          <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <Input id="email" name="email" type="email" required autoComplete="email" aria-invalid={!!fe?.email} className="pl-9" />
        </div>
      </Field>
      <Field label="Mot de passe" htmlFor="password" error={fe?.password}>
        <PasswordInput id="password" name="password" invalid={!!fe?.password} autoComplete="current-password" />
      </Field>
      <div className="flex justify-end">
        <Link href="/mot-de-passe-oublie" className="text-[13px] font-medium text-navy-900 hover:underline">
          Mot de passe oublié ?
        </Link>
      </div>
      <SubmitButton pendingLabel="Connexion…" className="h-11 w-full text-[14.5px]">
        Se connecter
      </SubmitButton>
      <p className="mt-2 flex gap-2 rounded-lg bg-surface px-3.5 py-3 text-[12.5px] leading-snug text-muted">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-gold-500" />
        Aucune inscription libre. Pour obtenir un accès, contactez l&apos;administrateur.
      </p>
    </form>
  );
}

export function ForgotForm() {
  const [state, action] = useActionState(requestPasswordReset, null);
  if (state?.ok) return <Alert tone="success">{state.message}</Alert>;
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field label="Adresse e-mail de votre compte" htmlFor="email" error={fe?.email}>
        <Input id="email" name="email" type="email" required autoComplete="email" aria-invalid={!!fe?.email} />
      </Field>
      <SubmitButton pendingLabel="Envoi…" className="h-11 w-full">
        Recevoir le lien de réinitialisation
      </SubmitButton>
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action] = useActionState(setNewPassword, null);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state && !state.ok && !fe && <Alert>{state.error}</Alert>}
      <Field label="Nouveau mot de passe" htmlFor="password" error={fe?.password} hint="10 caractères minimum, avec au moins une lettre et un chiffre.">
        <PasswordInput id="password" name="password" invalid={!!fe?.password} autoComplete="new-password" />
      </Field>
      <Field label="Confirmer le mot de passe" htmlFor="confirm" error={fe?.confirm}>
        <PasswordInput id="confirm" name="confirm" invalid={!!fe?.confirm} autoComplete="new-password" />
      </Field>
      <SubmitButton className="h-11 w-full">Enregistrer le mot de passe</SubmitButton>
    </form>
  );
}
