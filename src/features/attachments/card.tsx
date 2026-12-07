"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Paperclip, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Card, CardHeader } from "@/components/ui";
import { ConfirmAction } from "@/components/ui/client";
import { FileButton, formatSize, uploadFile } from "@/features/files/client";
import { formatDate } from "@/lib/format";
import { addAttachment, removeAttachment, type AttachmentKind } from "./actions";

export type AttachmentItem = { id: string; file_path: string; file_name: string; size: number | null; created_at: string; created_by?: string | null };

const BUCKET = { speaker: "attachments", task: "attachments", expense: "receipts" } as const;
const FOLDER = { speaker: "intervenants", task: "taches", expense: "depenses" } as const;

export function AttachmentList({
  kind,
  parentId,
  editionId,
  items,
  canAdd,
  canRemoveAll,
  meId,
  maxMb = 50,
  accept,
}: {
  kind: AttachmentKind;
  parentId: string;
  editionId: string;
  items: AttachmentItem[];
  canAdd: boolean;
  canRemoveAll: boolean;
  meId: string;
  maxMb?: number;
  accept?: string;
}) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <div>
      {items.length === 0 ? (
        <p className="py-2 text-[13px] text-muted">Aucun fichier.</p>
      ) : (
        <ul className="divide-y divide-line">
          {items.map((it) => (
            <li key={it.id} className="flex items-center gap-2 py-2">
              <Paperclip className="size-4 shrink-0 text-muted" />
              <FileButton bucket={BUCKET[kind]} path={it.file_path} name={it.file_name} className="min-w-0 flex-1 truncate text-left text-[13px] font-medium text-navy-700 hover:underline">
                {it.file_name}
              </FileButton>
              <span className="text-[12px] whitespace-nowrap text-muted">
                {formatSize(it.size)} · {formatDate(it.created_at, { month: "short" })}
              </span>
              {(canRemoveAll || it.created_by === meId) && (
                <ConfirmAction
                  title="Supprimer le fichier"
                  message={<>Supprimer définitivement <b>{it.file_name}</b> ?</>}
                  confirmLabel="Supprimer"
                  action={async () => {
                    const r = await removeAttachment(kind, it.id);
                    if (r.ok) router.refresh();
                    return r;
                  }}
                  trigger={(open) => (
                    <button type="button" onClick={open} className="rounded p-1 text-muted hover:text-danger" aria-label={`Supprimer ${it.file_name}`}>
                      <Trash2 className="size-4" />
                    </button>
                  )}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {canAdd && (
        <label className="mt-2 inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-line bg-white px-3 text-[13px] font-medium hover:bg-surface">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
          {busy ? "Envoi en cours…" : "Ajouter des fichiers"}
          <input
            type="file"
            multiple
            accept={accept}
            className="sr-only"
            disabled={busy}
            onChange={async (e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = "";
              if (!files.length) return;
              setBusy(true);
              let ok = 0;
              for (const file of files) {
                if (file.size > maxMb * 1024 * 1024) {
                  toast.error(`${file.name} : ${maxMb} Mo maximum.`);
                  continue;
                }
                try {
                  const up = await uploadFile(BUCKET[kind], editionId, `${FOLDER[kind]}/${parentId}`, file);
                  const r = await addAttachment(kind, parentId, { path: up.path, name: up.name, size: up.size });
                  if (r.ok) ok++;
                  else toast.error(r.error);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Envoi impossible.");
                }
              }
              setBusy(false);
              if (ok) {
                toast.success(ok > 1 ? `${ok} fichiers ajoutés.` : "Fichier ajouté.");
                router.refresh();
              }
            }}
          />
        </label>
      )}
    </div>
  );
}

export function AttachmentsCard(props: Parameters<typeof AttachmentList>[0] & { title?: string }) {
  return (
    <Card>
      <CardHeader title={props.title ?? `Fichiers (${props.items.length})`} />
      <div className="px-5 py-3">
        <AttachmentList {...props} />
      </div>
    </Card>
  );
}
