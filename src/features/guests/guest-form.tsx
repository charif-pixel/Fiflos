"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { SubmitButton, useResultToast } from "@/components/ui/client";
import { PhotoField } from "@/features/files/photo-field";
import { ATTENDANCE, GUEST_CATEGORY, INVITATION_STATUS, options } from "@/lib/labels";
import type { Database } from "@/types/database";
import { saveGuest } from "./actions";

export type Guest = Database["public"]["Tables"]["guests"]["Row"];

export function GuestForm({ editionId, guest, photoUrl, onClose, goToDetail }: { editionId: string; guest?: Guest; photoUrl?: string | null; onClose: () => void; goToDetail?: boolean }) {
  const router = useRouter();
  const [state, action] = useActionState(saveGuest, null);
  useResultToast(state, () => {
    onClose();
    if (goToDetail && state?.ok && state.data) router.push(`/invites/${state.data.id}`);
    else router.refresh();
  });
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      {guest && <input type="hidden" name="id" value={guest.id} />}
      <div className="sm:col-span-2">
        <PhotoField editionId={editionId} folder="invites" initialPath={guest?.photo_path} initialUrl={photoUrl} />
      </div>
      <Field label="Prénom" htmlFor="first_name" error={fe?.first_name}>
        <Input id="first_name" name="first_name" defaultValue={guest?.first_name ?? ""} autoFocus />
      </Field>
      <Field label="Nom" htmlFor="last_name" error={fe?.last_name} required>
        <Input id="last_name" name="last_name" defaultValue={guest?.last_name ?? ""} required />
      </Field>
      <Field label="Fonction" htmlFor="title_function" error={fe?.title_function}>
        <Input id="title_function" name="title_function" defaultValue={guest?.title_function ?? ""} />
      </Field>
      <Field label="Organisation" htmlFor="organization" error={fe?.organization}>
        <Input id="organization" name="organization" defaultValue={guest?.organization ?? ""} />
      </Field>
      <Field label="Pays" htmlFor="country" error={fe?.country}>
        <Input id="country" name="country" defaultValue={guest?.country ?? ""} />
      </Field>
      <Field label="Catégorie" htmlFor="category" error={fe?.category} required>
        <Select id="category" name="category" defaultValue={guest?.category ?? "participant"}>
          {options(GUEST_CATEGORY).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Adresse e-mail" htmlFor="email" error={fe?.email}>
        <Input id="email" name="email" type="email" defaultValue={guest?.email ?? ""} />
      </Field>
      <Field label="Téléphone" htmlFor="phone" error={fe?.phone}>
        <Input id="phone" name="phone" type="tel" defaultValue={guest?.phone ?? ""} />
      </Field>
      <Field label="Statut d'invitation" htmlFor="invitation_status" error={fe?.invitation_status}>
        <Select id="invitation_status" name="invitation_status" defaultValue={guest?.invitation_status ?? "a_inviter"}>
          {options(INVITATION_STATUS).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Confirmation de présence" htmlFor="attendance" error={fe?.attendance}>
        <Select id="attendance" name="attendance" defaultValue={guest?.attendance ?? "en_attente"}>
          {options(ATTENDANCE).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Observations" htmlFor="notes" error={fe?.notes} className="sm:col-span-2">
        <Textarea id="notes" name="notes" defaultValue={guest?.notes ?? ""} />
      </Field>
      <label className="flex items-start gap-2.5 text-[13.5px] sm:col-span-2">
        <input type="checkbox" name="is_vip" defaultChecked={guest?.is_vip ?? false} className="mt-0.5 size-4 accent-navy-900" />
        <span>
          <b className="font-medium">Personnalité (suivi protocolaire)</b>
          <span className="block text-[12.5px] text-muted">L&apos;invité apparaîtra dans le module Protocole.</span>
        </span>
      </label>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" onClick={onClose}>
          Annuler
        </Button>
        <SubmitButton>{guest ? "Enregistrer" : "Ajouter l'invité"}</SubmitButton>
      </div>
    </form>
  );
}
