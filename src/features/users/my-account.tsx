"use client";

import { useActionState } from "react";
import { Card, CardHeader, Field, Input } from "@/components/ui";
import { SubmitButton, useResultToast } from "@/components/ui/client";
import { changeMyPassword, updateMyProfile } from "./actions";

export function MyProfileForm({ fullName, jobTitle, phone, email, roleLabel }: { fullName: string; jobTitle: string; phone: string; email: string; roleLabel: string }) {
  const [state, action] = useActionState(updateMyProfile, null);
  useResultToast(state);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <Card>
      <CardHeader title="Mon profil" description="Ces informations sont visibles par les membres de l'équipe." />
      <form action={action} className="grid gap-4 p-5 sm:grid-cols-2" noValidate>
        <Field label="Nom complet" htmlFor="full_name" error={fe?.full_name} required className="sm:col-span-2">
          <Input id="full_name" name="full_name" defaultValue={fullName} required />
        </Field>
        <Field label="Adresse e-mail" htmlFor="email_ro" hint="Pour la modifier, contactez un administrateur.">
          <Input id="email_ro" value={email} disabled readOnly />
        </Field>
        <Field label="Rôle" htmlFor="role_ro">
          <Input id="role_ro" value={roleLabel} disabled readOnly />
        </Field>
        <Field label="Fonction" htmlFor="job_title" error={fe?.job_title}>
          <Input id="job_title" name="job_title" defaultValue={jobTitle} />
        </Field>
        <Field label="Téléphone" htmlFor="phone" error={fe?.phone}>
          <Input id="phone" name="phone" type="tel" defaultValue={phone} />
        </Field>
        <div className="flex justify-end sm:col-span-2">
          <SubmitButton>Enregistrer</SubmitButton>
        </div>
      </form>
    </Card>
  );
}

export function ChangePasswordForm() {
  const [state, action] = useActionState(changeMyPassword, null);
  useResultToast(state);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <Card>
      <CardHeader title="Mot de passe" description="10 caractères minimum, avec au moins une lettre et un chiffre." />
      <form action={action} key={state?.ok ? "done" : "form"} className="grid gap-4 p-5 sm:grid-cols-3" noValidate>
        <Field label="Mot de passe actuel" htmlFor="current" error={fe?.current}>
          <Input id="current" name="current" type="password" autoComplete="current-password" required />
        </Field>
        <Field label="Nouveau mot de passe" htmlFor="password" error={fe?.password}>
          <Input id="password" name="password" type="password" autoComplete="new-password" required />
        </Field>
        <Field label="Confirmation" htmlFor="confirm" error={fe?.confirm}>
          <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
        </Field>
        <div className="flex justify-end sm:col-span-3">
          <SubmitButton>Changer le mot de passe</SubmitButton>
        </div>
      </form>
    </Card>
  );
}
