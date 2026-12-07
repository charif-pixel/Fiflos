"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { Loader2, Pencil, Plus, Search, Trash2, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { Alert, Avatar, Badge, Button, Card, EmptyState, Field, Input, Select, Textarea } from "@/components/ui";
import { ConfirmAction, Modal, SubmitButton, useResultToast } from "@/components/ui/client";
import { displayName, initials } from "@/lib/format";
import { deleteCommission, saveCommission, setCommissionMembers } from "./actions";

export type Person = { id: string; full_name: string; email: string; job_title: string | null };
export type CommissionRow = { id: string; name: string; description: string | null; lead_id: string | null; members: string[] };

function CommissionForm({ editionId, commission, people, onClose }: { editionId: string; commission?: CommissionRow; people: Person[]; onClose: () => void }) {
  const [state, action] = useActionState(saveCommission, null);
  useResultToast(state, onClose);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="edition_id" value={editionId} />
      {commission && <input type="hidden" name="id" value={commission.id} />}
      <Field label="Nom" htmlFor="name" error={fe?.name} required>
        <Input id="name" name="name" defaultValue={commission?.name ?? ""} required autoFocus />
      </Field>
      <Field label="Description" htmlFor="description" error={fe?.description}>
        <Textarea id="description" name="description" defaultValue={commission?.description ?? ""} />
      </Field>
      <Field label="Responsable" htmlFor="lead_id" error={fe?.lead_id} hint="Le responsable peut gérer les membres de sa commission.">
        <Select id="lead_id" name="lead_id" defaultValue={commission?.lead_id ?? ""}>
          <option value="">— Aucun —</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {displayName(p)}
            </option>
          ))}
        </Select>
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Annuler
        </Button>
        <SubmitButton>{commission ? "Enregistrer" : "Créer la commission"}</SubmitButton>
      </div>
    </form>
  );
}

function MembersForm({ commission, people, onClose }: { commission: CommissionRow; people: Person[]; onClose: () => void }) {
  const [selected, setSelected] = useState(new Set(commission.members));
  const [q, setQ] = useState("");
  const [pending, start] = useTransition();
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return people.filter((p) => !s || displayName(p).toLowerCase().includes(s) || p.email.toLowerCase().includes(s));
  }, [people, q]);
  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une personne…" className="pl-9" aria-label="Rechercher" />
      </div>
      <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-lg border border-line">
        {list.map((p) => (
          <li key={p.id}>
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-surface">
              <input
                type="checkbox"
                className="size-4 accent-navy-900"
                checked={selected.has(p.id)}
                onChange={(e) => {
                  const next = new Set(selected);
                  if (e.target.checked) next.add(p.id);
                  else next.delete(p.id);
                  setSelected(next);
                }}
              />
              <Avatar text={initials(p)} className="size-7 text-[10.5px]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-medium">{displayName(p)}</span>
                <span className="block truncate text-[12px] text-muted">{p.job_title ?? p.email}</span>
              </span>
              {p.id === commission.lead_id && <Badge tone="gold">Responsable</Badge>}
            </label>
          </li>
        ))}
        {list.length === 0 && <li className="px-3 py-6 text-center text-[13px] text-muted">Aucune personne trouvée.</li>}
      </ul>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12.5px] text-muted">{selected.size} membre(s) sélectionné(s)</span>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Annuler
          </Button>
          <Button
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await setCommissionMembers(commission.id, [...selected]);
                if (res.ok) {
                  toast.success(res.message);
                  onClose();
                } else toast.error(res.error);
              })
            }
          >
            {pending && <Loader2 className="animate-spin" />} Enregistrer
          </Button>
        </div>
      </div>
    </div>
  );
}

export function CommissionsManager({
  editionId,
  editionName,
  readOnly,
  canManage,
  meId,
  commissions,
  people,
}: {
  editionId: string;
  editionName: string;
  readOnly: boolean;
  canManage: boolean;
  meId: string;
  commissions: CommissionRow[];
  people: Person[];
}) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<CommissionRow | null>(null);
  const [members, setMembers] = useState<CommissionRow | null>(null);
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const writable = !readOnly && canManage;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13.5px] text-muted">
          Commissions de l&apos;édition <b className="text-ink">{editionName}</b>
        </p>
        {writable && (
          <Button onClick={() => setCreating(true)}>
            <Plus /> Nouvelle commission
          </Button>
        )}
      </div>
      {readOnly && <Alert tone="info">Cette édition est archivée : les commissions sont consultables en lecture seule.</Alert>}
      {commissions.length === 0 ? (
        <Card>
          <EmptyState
            icon={<UsersRound />}
            title="Aucune commission"
            description="Les commissions regroupent les membres de l'équipe et serviront à répartir les tâches."
            action={
              writable && (
                <Button onClick={() => setCreating(true)}>
                  <Plus /> Créer une commission
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {commissions.map((c) => {
            const lead = c.lead_id ? byId.get(c.lead_id) : undefined;
            const canEditMembers = !readOnly && (canManage || c.lead_id === meId);
            return (
              <Card key={c.id} className="flex flex-col p-5">
                <h3 className="text-[16px] font-semibold text-navy-900">{c.name}</h3>
                {c.description && <p className="mt-1 line-clamp-2 text-[13px] text-muted">{c.description}</p>}
                <div className="mt-4 text-[12px] tracking-wide text-muted uppercase">Responsable</div>
                <div className="mt-1 text-[13.5px]">{lead ? displayName(lead) : <span className="text-muted">Non désigné</span>}</div>
                <div className="mt-4 mb-5 flex items-center gap-2">
                  {c.members.length > 0 && <div className="flex -space-x-2">
                    {c.members.slice(0, 5).map((id) => {
                      const p = byId.get(id);
                      return p ? <Avatar key={id} text={initials(p)} className="size-7 border-2 border-white text-[10px]" /> : null;
                    })}
                  </div>}
                  <span className="text-[13px] text-muted">
                    {c.members.length} membre{c.members.length > 1 ? "s" : ""}
                  </span>
                </div>
                {(writable || canEditMembers) && (
                  <div className="mt-auto flex flex-nowrap gap-1 border-t border-line pt-3 [&_button]:px-2.5">
                    {canEditMembers && (
                      <Button variant="ghost" size="sm" onClick={() => setMembers(c)}>
                        <UsersRound /> Membres
                      </Button>
                    )}
                    {writable && (
                      <>
                        <Button variant="ghost" size="sm" onClick={() => setEditing(c)}>
                          <Pencil /> Modifier
                        </Button>
                        <ConfirmAction
                          title="Supprimer la commission"
                          message={
                            <>
                              La commission <b>{c.name}</b> et la liste de ses membres seront supprimées.
                            </>
                          }
                          confirmLabel="Supprimer"
                          action={() => deleteCommission(c.id)}
                          trigger={(open) => (
                            <Button variant="ghost" size="sm" onClick={open} className="ml-auto text-danger hover:bg-danger-bg">
                              <Trash2 /> Supprimer
                            </Button>
                          )}
                        />
                      </>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
      <Modal open={creating} onClose={() => setCreating(false)} title="Nouvelle commission">
        {creating && <CommissionForm editionId={editionId} people={people} onClose={() => setCreating(false)} />}
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Modifier la commission">
        {editing && <CommissionForm editionId={editionId} commission={editing} people={people} onClose={() => setEditing(null)} />}
      </Modal>
      <Modal open={!!members} onClose={() => setMembers(null)} title={`Membres — ${members?.name ?? ""}`}>
        {members && <MembersForm commission={members} people={people} onClose={() => setMembers(null)} />}
      </Modal>
    </>
  );
}
