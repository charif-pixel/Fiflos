"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { Button, Card, CardHeader, Field, Input, Select, Textarea } from "@/components/ui";
import { ConfirmAction, Modal, SubmitButton, useResultToast } from "@/components/ui/client";
import { RECEPTION, options } from "@/lib/labels";
import { toLocalInput } from "@/lib/format";
import type { Database } from "@/types/database";
import { addDelegate, removeDelegate, saveProtocol, setReception } from "./actions";

type PP = Database["public"]["Tables"]["protocol_profiles"]["Row"];

export function ReceptionSelect({ guestId, value, disabled }: { guestId: string; value: PP["reception_status"]; disabled?: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Select
      aria-label="Statut d'accueil"
      defaultValue={value}
      disabled={disabled || pending}
      className="h-8 min-w-32 text-[12.5px]"
      onChange={(e) =>
        start(async () => {
          const res = await setReception(guestId, e.target.value);
          if (res.ok) {
            toast.success(res.message);
            router.refresh();
          } else toast.error(res.error);
        })
      }
    >
      {options(RECEPTION).map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </Select>
  );
}

export function ProtocolForm({ guestId, pp, readOnly }: { guestId: string; pp: PP | null; readOnly: boolean }) {
  const router = useRouter();
  const [state, action] = useActionState(saveProtocol, null);
  useResultToast(state, () => router.refresh());
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  const f = (k: keyof PP) => (pp?.[k] as string | number | null | undefined) ?? "";
  const section = "sm:col-span-2 mt-2 border-t border-line pt-4 text-[12.5px] font-semibold tracking-wide text-muted uppercase";
  return (
    <form action={action} className="grid gap-4 p-5 sm:grid-cols-2" noValidate>
      <fieldset disabled={readOnly} className="contents">
        <input type="hidden" name="guest_id" value={guestId} />
        <Field label="Titre officiel" htmlFor="official_title" error={fe?.official_title} className="sm:col-span-2">
          <Input id="official_title" name="official_title" defaultValue={f("official_title")} placeholder="Ex. Son Excellence Madame la Ministre…" />
        </Field>
        <Field label="Ordre protocolaire (rang)" htmlFor="precedence_rank" error={fe?.precedence_rank} hint="1 = rang le plus élevé">
          <Input id="precedence_rank" name="precedence_rank" type="number" min={0} defaultValue={f("precedence_rank")} />
        </Field>
        <Field label="Délégation" htmlFor="delegation_name" error={fe?.delegation_name}>
          <Input id="delegation_name" name="delegation_name" defaultValue={f("delegation_name")} />
        </Field>
        <p className={section}>Arrivée et départ (heure GMT)</p>
        <Field label="Arrivée" htmlFor="arrival_at" error={fe?.arrival_at}>
          <Input id="arrival_at" name="arrival_at" type="datetime-local" defaultValue={toLocalInput(pp?.arrival_at)} />
        </Field>
        <Field label="Lieu d'arrivée" htmlFor="arrival_place" error={fe?.arrival_place}>
          <Input id="arrival_place" name="arrival_place" defaultValue={f("arrival_place")} placeholder="Ex. Aéroport, vol…" />
        </Field>
        <Field label="Départ" htmlFor="departure_at" error={fe?.departure_at}>
          <Input id="departure_at" name="departure_at" type="datetime-local" defaultValue={toLocalInput(pp?.departure_at)} />
        </Field>
        <Field label="Statut d'accueil" htmlFor="reception_status">
          <Select id="reception_status" name="reception_status" defaultValue={pp?.reception_status ?? "prevu"}>
            {options(RECEPTION).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <p className={section}>Transport</p>
        <Field label="Mode de transport" htmlFor="transport_mode">
          <Input id="transport_mode" name="transport_mode" defaultValue={f("transport_mode")} />
        </Field>
        <Field label="Véhicule" htmlFor="vehicle">
          <Input id="vehicle" name="vehicle" defaultValue={f("vehicle")} />
        </Field>
        <Field label="Chauffeur" htmlFor="driver_name">
          <Input id="driver_name" name="driver_name" defaultValue={f("driver_name")} />
        </Field>
        <Field label="Téléphone du chauffeur" htmlFor="driver_phone">
          <Input id="driver_phone" name="driver_phone" type="tel" defaultValue={f("driver_phone")} />
        </Field>
        <p className={section}>Hébergement et placement</p>
        <Field label="Hébergement" htmlFor="accommodation">
          <Input id="accommodation" name="accommodation" defaultValue={f("accommodation")} />
        </Field>
        <Field label="Chambre / détails" htmlFor="room_details">
          <Input id="room_details" name="room_details" defaultValue={f("room_details")} />
        </Field>
        <Field label="Zone de placement" htmlFor="seating_zone">
          <Input id="seating_zone" name="seating_zone" defaultValue={f("seating_zone")} placeholder="Ex. Tribune officielle" />
        </Field>
        <Field label="Siège" htmlFor="seat_number">
          <Input id="seat_number" name="seat_number" defaultValue={f("seat_number")} />
        </Field>
        <Field label="Instructions particulières" htmlFor="special_instructions" className="sm:col-span-2">
          <Textarea id="special_instructions" name="special_instructions" defaultValue={f("special_instructions")} />
        </Field>
        {!readOnly && (
          <div className="flex justify-end sm:col-span-2">
            <SubmitButton>Enregistrer la fiche protocolaire</SubmitButton>
          </div>
        )}
      </fieldset>
    </form>
  );
}

type Delegate = { id: string; full_name: string; title: string | null; role: string | null };

function DelegateForm({ guestId, onDone }: { guestId: string; onDone: () => void }) {
  const router = useRouter();
  const [state, action] = useActionState(addDelegate, null);
  useResultToast(state, () => {
    onDone();
    router.refresh();
  });
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <input type="hidden" name="guest_id" value={guestId} />
      <Field label="Nom complet" htmlFor="d-name" error={fe?.full_name} required>
        <Input id="d-name" name="full_name" autoFocus />
      </Field>
      <Field label="Titre / fonction" htmlFor="d-title">
        <Input id="d-title" name="title" />
      </Field>
      <Field label="Rôle dans la délégation" htmlFor="d-role">
        <Input id="d-role" name="role" />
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

export function DelegationCard({ guestId, members, canEdit }: { guestId: string; members: Delegate[]; canEdit: boolean }) {
  const [adding, setAdding] = useState(false);
  return (
    <Card>
      <CardHeader
        title={`Composition de la délégation (${members.length})`}
        actions={
          canEdit && (
            <Button variant="ghost" size="sm" onClick={() => setAdding(true)}>
              <Plus /> Ajouter
            </Button>
          )
        }
      />
      {members.length === 0 ? (
        <p className="p-5 text-[13.5px] text-muted">Aucun membre enregistré.</p>
      ) : (
        <ul className="divide-y divide-line">
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-3 px-5 py-3">
              <UsersRound className="size-4 text-muted" />
              <div className="min-w-0 flex-1 text-[13.5px]">
                <div className="font-medium">{m.full_name}</div>
                <div className="text-[12px] text-muted">{[m.title, m.role].filter(Boolean).join(" · ") || "—"}</div>
              </div>
              {canEdit && (
                <ConfirmAction
                  title="Retirer de la délégation"
                  message={<>Retirer <b>{m.full_name}</b> ?</>}
                  confirmLabel="Retirer"
                  action={() => removeDelegate(m.id, guestId)}
                  trigger={(open) => (
                    <button type="button" onClick={open} className="rounded p-1.5 text-muted hover:text-danger" aria-label={`Retirer ${m.full_name}`}>
                      <Trash2 className="size-4" />
                    </button>
                  )}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      <Modal open={adding} onClose={() => setAdding(false)} title="Membre de la délégation">
        {adding && <DelegateForm guestId={guestId} onDone={() => setAdding(false)} />}
      </Modal>
    </Card>
  );
}
