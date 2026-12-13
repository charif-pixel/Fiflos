"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { ConfirmAction, Modal, SubmitButton, useResultToast } from "@/components/ui/client";
import { PhotoField } from "@/features/files/photo-field";
import { CONFIRMATION, options } from "@/lib/labels";
import type { Database } from "@/types/database";
import { deleteSpeaker, saveSpeaker, setSpeakerStatus } from "./actions";

export type Speaker = Database["public"]["Tables"]["speakers"]["Row"];

function SpeakerForm({ editionId, speaker, photoUrl, guests, onClose, goToDetail }: { editionId: string; speaker?: Speaker; photoUrl?: string | null; guests: { id: string; label: string }[]; onClose: () => void; goToDetail?: boolean }) {
  const router = useRouter();
  const [state, action] = useActionState(saveSpeaker, null);
  useResultToast(state, () => {
    onClose();
    if (goToDetail && state?.ok && state.data) router.push(`/intervenants/${state.data.id}`);
    else router.refresh();
  });
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  const v = (k: keyof Speaker) => (speaker?.[k] as string | null) ?? "";
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      {speaker && <input type="hidden" name="id" value={speaker.id} />}
      <div className="sm:col-span-2">
        <PhotoField editionId={editionId} folder="intervenants" initialPath={speaker?.photo_path} initialUrl={photoUrl} />
      </div>
      <Field label="Nom complet" htmlFor="full_name" error={fe?.full_name} required className="sm:col-span-2">
        <Input id="full_name" name="full_name" defaultValue={v("full_name")} autoFocus />
      </Field>
      <Field label="Fonction" htmlFor="title_function" error={fe?.title_function}>
        <Input id="title_function" name="title_function" defaultValue={v("title_function")} />
      </Field>
      <Field label="Institution" htmlFor="institution" error={fe?.institution}>
        <Input id="institution" name="institution" defaultValue={v("institution")} />
      </Field>
      <Field label="Pays" htmlFor="country" error={fe?.country}>
        <Input id="country" name="country" defaultValue={v("country")} />
      </Field>
      <Field label="Statut de confirmation" htmlFor="confirmation_status">
        <Select id="confirmation_status" name="confirmation_status" defaultValue={speaker?.confirmation_status ?? "pressenti"}>
          {options(CONFIRMATION).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Thème d'intervention" htmlFor="topic" error={fe?.topic} className="sm:col-span-2">
        <Input id="topic" name="topic" defaultValue={v("topic")} />
      </Field>
      <Field label="Adresse e-mail" htmlFor="email" error={fe?.email}>
        <Input id="email" name="email" type="email" defaultValue={v("email")} />
      </Field>
      <Field label="Téléphone" htmlFor="phone" error={fe?.phone}>
        <Input id="phone" name="phone" type="tel" defaultValue={v("phone")} />
      </Field>
      {guests.length > 0 && (
        <Field label="Lien avec la liste des invités" htmlFor="guest_id" error={fe?.guest_id} className="sm:col-span-2" hint="Facultatif : relie l'intervenant à sa fiche invité.">
          <Select id="guest_id" name="guest_id" defaultValue={speaker?.guest_id ?? ""}>
            <option value="">— Aucun —</option>
            {guests.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Field label="Biographie" htmlFor="bio" error={fe?.bio} className="sm:col-span-2">
        <Textarea id="bio" name="bio" rows={6} defaultValue={v("bio")} />
      </Field>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" onClick={onClose}>
          Annuler
        </Button>
        <SubmitButton>{speaker ? "Enregistrer" : "Ajouter l'intervenant"}</SubmitButton>
      </div>
    </form>
  );
}

export function NewSpeakerButton({ editionId, guests }: { editionId: string; guests: { id: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus /> Ajouter un intervenant
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Nouvel intervenant" size="lg">
        {open && <SpeakerForm editionId={editionId} guests={guests} onClose={() => setOpen(false)} goToDetail />}
      </Modal>
    </>
  );
}

export function SpeakerActions({ speaker, photoUrl, guests, canEdit, canDelete }: { speaker: Speaker; photoUrl: string | null; guests: { id: string; label: string }[]; canEdit: boolean; canDelete: boolean }) {
  const [editing, setEditing] = useState(false);
  const router = useRouter();
  return (
    <>
      {canEdit && (
        <Button variant="secondary" onClick={() => setEditing(true)}>
          <Pencil /> Modifier
        </Button>
      )}
      {canDelete && (
        <ConfirmAction
          title="Supprimer l'intervenant"
          message={<>La fiche de <b>{speaker.full_name}</b>, ses documents et sa participation aux sessions seront supprimés.</>}
          confirmLabel="Supprimer"
          action={async () => {
            const r = await deleteSpeaker(speaker.id);
            if (r.ok) router.push("/intervenants");
            return r;
          }}
          trigger={(open) => (
            <Button variant="secondary" onClick={open} className="text-danger">
              <Trash2 /> Supprimer
            </Button>
          )}
        />
      )}
      <Modal open={editing} onClose={() => setEditing(false)} title="Modifier l'intervenant" size="lg">
        {editing && <SpeakerForm editionId={speaker.edition_id} speaker={speaker} photoUrl={photoUrl} guests={guests} onClose={() => setEditing(false)} />}
      </Modal>
    </>
  );
}

export function SpeakerStatusSelect({ id, value }: { id: string; value: Speaker["confirmation_status"] }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Select
      aria-label="Statut de confirmation"
      defaultValue={value}
      disabled={pending}
      className="h-9 w-44"
      onChange={(e) =>
        start(async () => {
          const r = await setSpeakerStatus(id, e.target.value);
          if (r.ok) {
            toast.success(r.message);
            router.refresh();
          } else toast.error(r.error);
        })
      }
    >
      {options(CONFIRMATION).map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </Select>
  );
}
