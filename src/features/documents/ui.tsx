"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, Loader2, Pencil, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { ConfirmAction, Modal, SubmitButton, useResultToast } from "@/components/ui/client";
import { uploadFile } from "@/features/files/client";
import { CONFIDENTIALITY, DOCUMENT_TYPE, options } from "@/lib/labels";
import { createDocument, deleteDocument, setArchived, updateDocument } from "./actions";
import type { DocType } from "./rules";

export type DocItem = {
  id: string;
  title: string;
  type: DocType;
  confidentiality: keyof typeof CONFIDENTIALITY;
  reference: string | null;
  description: string | null;
  document_date: string | null;
  is_archived: boolean;
};

function MetaFields({ doc, types, fe }: { doc?: DocItem; types: DocType[]; fe?: Record<string, string> }) {
  return (
    <>
      <Field label="Titre" htmlFor="d-title" error={fe?.title} required className="sm:col-span-2">
        <Input id="d-title" name="title" defaultValue={doc?.title ?? ""} />
      </Field>
      <Field label="Type" htmlFor="d-type" error={fe?.type} required>
        <Select id="d-type" name="type" defaultValue={doc?.type ?? types[0]}>
          {options(DOCUMENT_TYPE)
            .filter((o) => types.includes(o.value))
            .map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
        </Select>
      </Field>
      <Field label="Confidentialité" htmlFor="d-conf" hint="Restreint : direction + rôle concerné. Confidentiel : administration et direction.">
        <Select id="d-conf" name="confidentiality" defaultValue={doc?.confidentiality ?? "interne"}>
          {options(CONFIDENTIALITY).map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Select>
      </Field>
      <Field label="Référence" htmlFor="d-ref">
        <Input id="d-ref" name="reference" defaultValue={doc?.reference ?? ""} placeholder="Ex. FILF/DIR/2026/014" />
      </Field>
      <Field label="Date du document" htmlFor="d-date" error={fe?.document_date}>
        <Input id="d-date" name="document_date" type="date" defaultValue={doc?.document_date ?? ""} />
      </Field>
      <Field label="Description" htmlFor="d-desc" className="sm:col-span-2">
        <Textarea id="d-desc" name="description" rows={2} defaultValue={doc?.description ?? ""} />
      </Field>
    </>
  );
}

export function UploadDocumentButton({ editionId, types }: { editionId: string; types: DocType[] }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [fe, setFe] = useState<Record<string, string> | undefined>();
  const router = useRouter();
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Upload /> Ajouter un document
      </Button>
      <Modal open={open} onClose={() => !busy && setOpen(false)} title="Nouveau document" size="lg">
        <form
          className="grid gap-4 sm:grid-cols-2"
          noValidate
          action={async (form) => {
            if (!file) return void toast.error("Choisissez un fichier.");
            if (file.size > 50 * 1024 * 1024) return void toast.error("50 Mo maximum.");
            setBusy(true);
            try {
              const up = await uploadFile("documents", editionId, "documents", file);
              const meta = Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
              const r = await createDocument(meta, { path: up.path, name: up.name, size: up.size, mime: up.mime });
              if (r.ok) {
                toast.success(r.message);
                setOpen(false);
                setFile(null);
                setFe(undefined);
                router.refresh();
              } else {
                setFe(r.fieldErrors);
                toast.error(r.error);
              }
            } catch (e) {
              toast.error(e instanceof Error ? e.message : "Envoi impossible.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border-2 border-dashed border-line p-5 text-center text-[13.5px] hover:bg-surface sm:col-span-2">
            <Upload className="size-5 text-muted" />
            {file ? <b className="break-all">{file.name}</b> : "Choisir le fichier (PDF, Word, Excel, image…)"}
            <span className="text-[12px] text-muted">50 Mo maximum</span>
            <input type="file" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} disabled={busy} />
          </label>
          <MetaFields types={types} fe={fe} />
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={busy}>Annuler</Button>
            <Button type="submit" disabled={busy || !file}>
              {busy && <Loader2 className="animate-spin" />}
              {busy ? "Envoi…" : "Enregistrer"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

function EditForm({ doc, types, onClose }: { doc: DocItem; types: DocType[]; onClose: () => void }) {
  const router = useRouter();
  const [state, action] = useActionState(updateDocument, null);
  useResultToast(state, () => {
    onClose();
    router.refresh();
  });
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      <input type="hidden" name="id" value={doc.id} />
      <MetaFields doc={doc} types={types} fe={state && !state.ok ? state.fieldErrors : undefined} />
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" onClick={onClose}>Annuler</Button>
        <SubmitButton>Enregistrer</SubmitButton>
      </div>
    </form>
  );
}

export function DocumentActions({ doc, types, canEdit, canDelete }: { doc: DocItem; types: DocType[]; canEdit: boolean; canDelete: boolean }) {
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <span className="flex items-center gap-0.5">
      {canEdit && (
        <>
          <button type="button" onClick={() => setEditing(true)} className="rounded p-1.5 text-muted hover:text-ink" aria-label={`Modifier ${doc.title}`} title="Modifier">
            <Pencil className="size-4" />
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await setArchived(doc.id, !doc.is_archived);
                if (r.ok) toast.success(r.message);
                else toast.error(r.error);
                router.refresh();
              })
            }
            className="rounded p-1.5 text-muted hover:text-ink"
            aria-label={doc.is_archived ? `Restaurer ${doc.title}` : `Archiver ${doc.title}`}
            title={doc.is_archived ? "Restaurer" : "Archiver"}
          >
            {doc.is_archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
          </button>
        </>
      )}
      {canDelete && (
        <ConfirmAction
          title="Supprimer le document"
          message={<>Supprimer définitivement <b>{doc.title}</b> et son fichier ? Préférez l&apos;archivage pour conserver une trace.</>}
          confirmLabel="Supprimer"
          action={async () => {
            const r = await deleteDocument(doc.id);
            if (r.ok) router.refresh();
            return r;
          }}
          trigger={(o) => (
            <button type="button" onClick={o} className="rounded p-1.5 text-muted hover:text-danger" aria-label={`Supprimer ${doc.title}`} title="Supprimer">
              <Trash2 className="size-4" />
            </button>
          )}
        />
      )}
      <Modal open={editing} onClose={() => setEditing(false)} title="Modifier le document" size="lg">
        {editing && <EditForm doc={doc} types={types.includes(doc.type) ? types : [doc.type, ...types]} onClose={() => setEditing(false)} />}
      </Modal>
    </span>
  );
}
