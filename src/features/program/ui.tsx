"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, DoorOpen, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { ConfirmAction, Modal, SubmitButton, useResultToast } from "@/components/ui/client";
import { SESSION_STATUS, SESSION_TYPE, options } from "@/lib/labels";
import { deleteRoom, deleteSession, saveRoom, saveSession } from "./actions";

type Room = { id: string; name: string; capacity: number | null; location: string | null };
type SpeakerOpt = { id: string; label: string };
export type SessionInput = {
  id: string;
  title: string;
  type: string;
  status: string;
  description: string | null;
  room_id: string | null;
  starts_at: string;
  ends_at: string;
  speakers: { speaker_id: string; role: "intervenant" | "moderateur" }[];
};

function SessionForm({ session, rooms, speakers, defaultDay, onClose }: { session?: SessionInput; rooms: Room[]; speakers: SpeakerOpt[]; defaultDay: string; onClose: () => void }) {
  const router = useRouter();
  const [state, action] = useActionState(saveSession, null);
  useResultToast(state, () => {
    onClose();
    router.refresh();
  });
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  const [list, setList] = useState(session?.speakers ?? []);
  const [pick, setPick] = useState("");
  const name = (id: string) => speakers.find((s) => s.id === id)?.label ?? "Intervenant";
  const move = (i: number, d: number) =>
    setList((l) => {
      const n = [...l];
      const [x] = n.splice(i, 1);
      n.splice(i + d, 0, x);
      return n;
    });
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      {session && <input type="hidden" name="id" value={session.id} />}
      <input type="hidden" name="speakers" value={JSON.stringify(list)} />
      <Field label="Titre" htmlFor="title" error={fe?.title} required className="sm:col-span-2">
        <Input id="title" name="title" defaultValue={session?.title ?? ""} autoFocus />
      </Field>
      <Field label="Type" htmlFor="type">
        <Select id="type" name="type" defaultValue={session?.type ?? "panel"}>
          {options(SESSION_TYPE).map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Select>
      </Field>
      <Field label="Statut" htmlFor="status">
        <Select id="status" name="status" defaultValue={session?.status ?? "prevu"}>
          {options(SESSION_STATUS).map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Select>
      </Field>
      <Field label="Date" htmlFor="day" error={fe?.day} required>
        <Input id="day" name="day" type="date" defaultValue={session?.starts_at.slice(0, 10) ?? defaultDay} />
      </Field>
      <Field label="Salle" htmlFor="room_id" error={fe?.room_id}>
        <Select id="room_id" name="room_id" defaultValue={session?.room_id ?? ""}>
          <option value="">— Non définie —</option>
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </Select>
      </Field>
      <Field label="Début (GMT)" htmlFor="start" error={fe?.start} required>
        <Input id="start" name="start" type="time" defaultValue={session?.starts_at.slice(11, 16) ?? "09:00"} />
      </Field>
      <Field label="Fin (GMT)" htmlFor="end" error={fe?.end} required>
        <Input id="end" name="end" type="time" defaultValue={session?.ends_at.slice(11, 16) ?? "10:00"} />
      </Field>
      <Field label="Description" htmlFor="description" className="sm:col-span-2">
        <Textarea id="description" name="description" rows={3} defaultValue={session?.description ?? ""} />
      </Field>
      <div className="sm:col-span-2">
        <p className="text-[13px] font-medium">Intervenants et ordre de passage</p>
        {fe?.speakers && <p className="mt-1 text-[12.5px] text-danger">{fe.speakers}</p>}
        <ol className="mt-2 flex flex-col gap-1.5">
          {list.map((s, i) => (
            <li key={s.speaker_id} className="flex items-center gap-2 rounded-lg border border-line px-2 py-1.5 text-[13px]">
              <span className="tabular w-5 text-center text-muted">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate">{name(s.speaker_id)}</span>
              <Select
                aria-label="Rôle"
                value={s.role}
                onChange={(e) => setList((l) => l.map((x, j) => (j === i ? { ...x, role: e.target.value as "intervenant" | "moderateur" } : x)))}
                className="h-8 w-36 text-[12.5px]"
              >
                <option value="intervenant">Intervenant</option>
                <option value="moderateur">Modérateur</option>
              </Select>
              <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="rounded p-1 text-muted hover:text-ink disabled:opacity-30" aria-label="Monter">
                <ArrowUp className="size-4" />
              </button>
              <button type="button" disabled={i === list.length - 1} onClick={() => move(i, 1)} className="rounded p-1 text-muted hover:text-ink disabled:opacity-30" aria-label="Descendre">
                <ArrowDown className="size-4" />
              </button>
              <button type="button" onClick={() => setList((l) => l.filter((_, j) => j !== i))} className="rounded p-1 text-muted hover:text-danger" aria-label="Retirer">
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ol>
        {speakers.length === 0 ? (
          <p className="mt-2 text-[12.5px] text-muted">Ajoutez d&apos;abord des intervenants dans le module Intervenants.</p>
        ) : (
          <div className="mt-2 flex gap-2">
            <Select aria-label="Ajouter un intervenant" value={pick} onChange={(e) => setPick(e.target.value)} className="flex-1">
              <option value="">Choisir un intervenant…</option>
              {speakers
                .filter((s) => !list.some((x) => x.speaker_id === s.id))
                .map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
            </Select>
            <Button
              variant="secondary"
              disabled={!pick}
              onClick={() => {
                setList((l) => [...l, { speaker_id: pick, role: "intervenant" }]);
                setPick("");
              }}
            >
              <Plus /> Ajouter
            </Button>
          </div>
        )}
      </div>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" onClick={onClose}>Annuler</Button>
        <SubmitButton>{session ? "Enregistrer" : "Ajouter la session"}</SubmitButton>
      </div>
    </form>
  );
}

export function NewSessionButton(props: { rooms: Room[]; speakers: SpeakerOpt[]; defaultDay: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus /> Ajouter une session
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Nouvelle session" size="lg">
        {open && <SessionForm {...props} onClose={() => setOpen(false)} />}
      </Modal>
    </>
  );
}

export function SessionActions({ session, rooms, speakers }: { session: SessionInput; rooms: Room[]; speakers: SpeakerOpt[] }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <div className="flex items-center gap-1">
      <button type="button" onClick={() => setOpen(true)} className="rounded p-1.5 text-muted hover:bg-surface hover:text-ink" aria-label={`Modifier ${session.title}`}>
        <Pencil className="size-4" />
      </button>
      <ConfirmAction
        title="Supprimer la session"
        message={<>Supprimer <b>{session.title}</b> du programme ? Les participants concernés seront notifiés du changement.</>}
        confirmLabel="Supprimer"
        action={async () => {
          const r = await deleteSession(session.id);
          if (r.ok) router.refresh();
          return r;
        }}
        trigger={(o) => (
          <button type="button" onClick={o} className="rounded p-1.5 text-muted hover:bg-surface hover:text-danger" aria-label={`Supprimer ${session.title}`}>
            <Trash2 className="size-4" />
          </button>
        )}
      />
      <Modal open={open} onClose={() => setOpen(false)} title="Modifier la session" size="lg">
        {open && <SessionForm session={session} rooms={rooms} speakers={speakers} defaultDay={session.starts_at.slice(0, 10)} onClose={() => setOpen(false)} />}
      </Modal>
    </div>
  );
}

function RoomForm({ room, onDone }: { room?: Room; onDone: () => void }) {
  const router = useRouter();
  const [state, action] = useActionState(saveRoom, null);
  useResultToast(state, () => {
    onDone();
    router.refresh();
  });
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_110px_1fr_auto] sm:items-end" noValidate>
      {room && <input type="hidden" name="id" value={room.id} />}
      <Field label="Nom de la salle" htmlFor={`rn-${room?.id ?? "new"}`} error={fe?.name}>
        <Input id={`rn-${room?.id ?? "new"}`} name="name" defaultValue={room?.name ?? ""} />
      </Field>
      <Field label="Capacité" htmlFor={`rc-${room?.id ?? "new"}`} error={fe?.capacity}>
        <Input id={`rc-${room?.id ?? "new"}`} name="capacity" type="number" min={0} defaultValue={room?.capacity ?? ""} />
      </Field>
      <Field label="Emplacement" htmlFor={`rl-${room?.id ?? "new"}`}>
        <Input id={`rl-${room?.id ?? "new"}`} name="location" defaultValue={room?.location ?? ""} />
      </Field>
      <SubmitButton>{room ? "Enregistrer" : "Ajouter"}</SubmitButton>
    </form>
  );
}

export function RoomsButton({ rooms }: { rooms: Room[] }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  const router = useRouter();
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <DoorOpen /> Salles ({rooms.length})
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Salles et lieux" size="lg">
        <div className="flex flex-col gap-4">
          {rooms.length > 0 && (
            <ul className="divide-y divide-line rounded-lg border border-line">
              {rooms.map((r) => (
                <li key={r.id} className="px-3 py-2.5">
                  {editing === r.id ? (
                    <RoomForm room={r} onDone={() => setEditing(null)} />
                  ) : (
                    <div className="flex items-center gap-2 text-[13.5px]">
                      <span className="flex-1">
                        <b className="font-medium">{r.name}</b>
                        <span className="text-muted">{[r.capacity != null ? `${r.capacity} places` : null, r.location].filter(Boolean).map((x) => ` · ${x}`)}</span>
                      </span>
                      <button type="button" onClick={() => setEditing(r.id)} className="rounded p-1.5 text-muted hover:text-ink" aria-label={`Modifier ${r.name}`}>
                        <Pencil className="size-4" />
                      </button>
                      <ConfirmAction
                        title="Supprimer la salle"
                        message={<>Supprimer <b>{r.name}</b> ? Les sessions de cette salle resteront au programme sans salle.</>}
                        confirmLabel="Supprimer"
                        action={async () => {
                          const res = await deleteRoom(r.id);
                          if (res.ok) router.refresh();
                          return res;
                        }}
                        trigger={(o) => (
                          <button type="button" onClick={o} className="rounded p-1.5 text-muted hover:text-danger" aria-label={`Supprimer ${r.name}`}>
                            <Trash2 className="size-4" />
                          </button>
                        )}
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div>
            <p className="mb-2 text-[13px] font-medium">Nouvelle salle</p>
            <RoomForm onDone={() => setFormKey((k) => k + 1)} key={formKey} />
          </div>
        </div>
      </Modal>
    </>
  );
}
