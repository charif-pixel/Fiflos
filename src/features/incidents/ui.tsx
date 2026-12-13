"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Siren, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Field, Input, Select, Textarea } from "@/components/ui";
import { ConfirmAction, Modal, SubmitButton, useResultToast } from "@/components/ui/client";
import { INCIDENT_STATUS, SEVERITY, options } from "@/lib/labels";
import { formatDateTime } from "@/lib/format";
import { deleteIncident, reportIncident, updateIncident } from "./actions";

type Opt = { id: string; label: string };

function IncidentForm({ people, commissions, onClose }: { people: Opt[]; commissions: Opt[]; onClose: () => void }) {
  const router = useRouter();
  const [state, action] = useActionState(reportIncident, null);
  useResultToast(state, () => {
    onClose();
    router.refresh();
  });
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="Objet" htmlFor="i-title" error={fe?.title} required className="sm:col-span-2">
        <Input id="i-title" name="title" autoFocus placeholder="Ex. Sonorisation de la salle plénière indisponible" />
      </Field>
      <Field label="Description" htmlFor="i-desc" className="sm:col-span-2">
        <Textarea id="i-desc" name="description" rows={3} />
      </Field>
      <Field label="Gravité" htmlFor="i-sev">
        <Select id="i-sev" name="severity" defaultValue="haute">
          {options(SEVERITY).map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Select>
      </Field>
      <Field label="Responsable désigné" htmlFor="i-ass">
        <Select id="i-ass" name="assignee_id" defaultValue="">
          <option value="">— À désigner par la direction —</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>{p.label}</option>
          ))}
        </Select>
      </Field>
      <Field label="Commission concernée" htmlFor="i-com" className="sm:col-span-2">
        <Select id="i-com" name="commission_id" defaultValue="">
          <option value="">— Aucune —</option>
          {commissions.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </Select>
      </Field>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" onClick={onClose}>Annuler</Button>
        <SubmitButton variant="danger">Signaler l&apos;urgence</SubmitButton>
      </div>
    </form>
  );
}

export function ReportIncidentButton(props: { people: Opt[]; commissions: Opt[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>
        <Siren /> Signaler une urgence
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Signaler une urgence" description="Le responsable désigné et la direction reçoivent une notification immédiate." size="lg">
        {open && <IncidentForm {...props} onClose={() => setOpen(false)} />}
      </Modal>
    </>
  );
}

export type IncidentItem = {
  id: string;
  title: string;
  description: string | null;
  severity: keyof typeof SEVERITY;
  status: keyof typeof INCIDENT_STATUS;
  created_at: string;
  resolved_at: string | null;
  resolution: string | null;
  reporter: string;
  assignee: string | null;
  commission: string | null;
  canHandle: boolean;
  canDelete: boolean;
};

export function IncidentRow({ i }: { i: IncidentItem }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [resolving, setResolving] = useState(false);
  const [text, setText] = useState("");
  const run = (status: string, resolution?: string) =>
    start(async () => {
      const r = await updateIncident(i.id, status, resolution);
      if (r.ok) {
        toast.success(r.message);
        setResolving(false);
        router.refresh();
      } else toast.error(r.error);
    });
  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={SEVERITY[i.severity].tone}>{SEVERITY[i.severity].label}</Badge>
        <h3 className="text-[14px] font-semibold">{i.title}</h3>
        <Badge tone={INCIDENT_STATUS[i.status].tone} className="ml-auto">{INCIDENT_STATUS[i.status].label}</Badge>
      </div>
      {i.description && <p className="mt-1 text-[13px] whitespace-pre-line text-[#344054]">{i.description}</p>}
      <p className="mt-1.5 text-[12px] text-muted">
        Signalée par {i.reporter} · {formatDateTime(i.created_at)}
        {i.assignee && ` · Responsable : ${i.assignee}`}
        {i.commission && ` · ${i.commission}`}
      </p>
      {i.status === "resolu" && i.resolution && (
        <p className="mt-2 rounded-lg bg-success-bg px-3 py-2 text-[13px] text-success">
          <b>Résolution{i.resolved_at ? ` (${formatDateTime(i.resolved_at)})` : ""} :</b> {i.resolution}
        </p>
      )}
      {i.canHandle && i.status !== "resolu" && (
        <div className="mt-3 flex flex-wrap gap-2">
          {resolving ? (
            <div className="flex w-full flex-col gap-2 sm:flex-row">
              <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Comment l'urgence a-t-elle été résolue ?" aria-label="Résolution" autoFocus />
              <Button disabled={pending || !text.trim()} onClick={() => run("resolu", text)}>Valider</Button>
              <Button variant="secondary" onClick={() => setResolving(false)}>Annuler</Button>
            </div>
          ) : (
            <>
              {i.status === "ouvert" && (
                <Button variant="secondary" size="sm" disabled={pending} onClick={() => run("en_traitement")}>
                  Prendre en charge
                </Button>
              )}
              <Button variant="secondary" size="sm" disabled={pending} onClick={() => setResolving(true)}>
                <CheckCircle2 /> Marquer résolue
              </Button>
            </>
          )}
        </div>
      )}
      {i.canDelete && (
        <div className="mt-2">
          <ConfirmAction
            title="Supprimer l'urgence"
            message={<>Supprimer définitivement <b>{i.title}</b> ?</>}
            confirmLabel="Supprimer"
            action={async () => {
              const r = await deleteIncident(i.id);
              if (r.ok) router.refresh();
              return r;
            }}
            trigger={(o) => (
              <button type="button" onClick={o} className="inline-flex items-center gap-1 text-[12px] text-muted hover:text-danger">
                <Trash2 className="size-3.5" /> Supprimer
              </button>
            )}
          />
        </div>
      )}
    </li>
  );
}
