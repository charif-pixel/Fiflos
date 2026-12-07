"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button, Card, CardHeader, Field, Input, Select } from "@/components/ui";
import { ConfirmAction, Modal, SubmitButton, useResultToast } from "@/components/ui/client";
import { ATTENDANCE, INVITATION_STATUS, options } from "@/lib/labels";
import { GuestForm, type Guest } from "./guest-form";
import { addCompanion, deleteCompanion, deleteGuest, setGuestStatus } from "./actions";

export function GuestActions({ guest, photoUrl, canEdit, canDelete }: { guest: Guest; photoUrl: string | null; canEdit: boolean; canDelete: boolean }) {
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
          title="Supprimer l'invité"
          message={
            <>
              La fiche de <b>{`${guest.first_name} ${guest.last_name}`.trim()}</b>, ses accompagnateurs et sa fiche protocolaire seront définitivement supprimés.
            </>
          }
          confirmLabel="Supprimer"
          action={async () => {
            const res = await deleteGuest(guest.id);
            if (res.ok) router.push("/invites");
            return res;
          }}
          trigger={(open) => (
            <Button variant="secondary" onClick={open} className="text-danger">
              <Trash2 /> Supprimer
            </Button>
          )}
        />
      )}
      <Modal open={editing} onClose={() => setEditing(false)} title="Modifier la fiche" size="lg">
        {editing && <GuestForm editionId={guest.edition_id} guest={guest} photoUrl={photoUrl} onClose={() => setEditing(false)} />}
      </Modal>
    </>
  );
}

export function QuickStatus({ id, invitation, attendance }: { id: string; invitation: Guest["invitation_status"]; attendance: Guest["attendance"] }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const update = (field: "attendance" | "invitation_status", value: string) =>
    start(async () => {
      const res = await setGuestStatus(id, field, value);
      if (res.ok) {
        toast.success(res.message);
        router.refresh();
      } else toast.error(res.error);
    });
  return (
    <Card>
      <CardHeader title="Suivi" />
      <div className="flex flex-col gap-4 p-5">
        <Field label="Statut d'invitation" htmlFor="qs-inv">
          <Select id="qs-inv" defaultValue={invitation} disabled={pending} onChange={(e) => update("invitation_status", e.target.value)}>
            {options(INVITATION_STATUS).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Confirmation de présence" htmlFor="qs-att">
          <Select id="qs-att" defaultValue={attendance} disabled={pending} onChange={(e) => update("attendance", e.target.value)}>
            {options(ATTENDANCE).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </Card>
  );
}

type Companion = { id: string; full_name: string; role: string | null; phone: string | null };

function CompanionForm({ guestId, onDone }: { guestId: string; onDone: () => void }) {
  const router = useRouter();
  const [state, action] = useActionState(addCompanion, null);
  useResultToast(state, () => {
    onDone();
    router.refresh();
  });
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <input type="hidden" name="guest_id" value={guestId} />
      <Field label="Nom complet" htmlFor="c-name" error={fe?.full_name} required>
        <Input id="c-name" name="full_name" autoFocus />
      </Field>
      <Field label="Qualité" htmlFor="c-role">
        <Input id="c-role" name="role" placeholder="Ex. Conseiller, garde du corps…" />
      </Field>
      <Field label="Téléphone" htmlFor="c-phone">
        <Input id="c-phone" name="phone" type="tel" />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>
          Annuler
        </Button>
        <SubmitButton>Ajouter</SubmitButton>
      </div>
    </form>
  );
}

export function CompanionsCard({ guestId, companions, canEdit }: { guestId: string; companions: Companion[]; canEdit: boolean }) {
  const [adding, setAdding] = useState(false);
  return (
    <Card>
      <CardHeader
        title={`Accompagnateurs (${companions.length})`}
        actions={
          canEdit && (
            <Button variant="ghost" size="sm" onClick={() => setAdding(true)}>
              <Plus /> Ajouter
            </Button>
          )
        }
      />
      {companions.length === 0 ? (
        <p className="p-5 text-[13.5px] text-muted">Aucun accompagnateur.</p>
      ) : (
        <ul className="divide-y divide-line">
          {companions.map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-5 py-3">
              <UserRound className="size-4 text-muted" />
              <div className="min-w-0 flex-1 text-[13.5px]">
                <div className="font-medium">{c.full_name}</div>
                <div className="text-[12px] text-muted">{[c.role, c.phone].filter(Boolean).join(" · ") || "—"}</div>
              </div>
              {canEdit && (
                <ConfirmAction
                  title="Retirer l'accompagnateur"
                  message={<>Retirer <b>{c.full_name}</b> ?</>}
                  confirmLabel="Retirer"
                  action={() => deleteCompanion(c.id, guestId)}
                  trigger={(open) => (
                    <button type="button" onClick={open} className="rounded p-1.5 text-muted hover:text-danger" aria-label={`Retirer ${c.full_name}`}>
                      <Trash2 className="size-4" />
                    </button>
                  )}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      <Modal open={adding} onClose={() => setAdding(false)} title="Nouvel accompagnateur">
        {adding && <CompanionForm guestId={guestId} onDone={() => setAdding(false)} />}
      </Modal>
    </Card>
  );
}
