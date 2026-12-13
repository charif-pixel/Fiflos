"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Film, FolderPlus, Loader2, Maximize2, Pencil, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Field, Input, Select, Textarea } from "@/components/ui";
import { ConfirmAction, Modal, SubmitButton, useResultToast } from "@/components/ui/client";
import { FileButton, formatSize, uploadFile } from "@/features/files/client";
import { signedUrl } from "@/features/files/actions";
import { MEDIA_CATEGORY, MEDIA_VISIBILITY, options } from "@/lib/labels";
import { formatDate } from "@/lib/format";
import { deleteFolder, deleteMedia, registerMedia, saveFolder, updateMedia } from "./actions";

type Opt = { id: string; label: string };
export type MediaItem = {
  id: string;
  title: string;
  description: string | null;
  category: keyof typeof MEDIA_CATEGORY;
  visibility: keyof typeof MEDIA_VISIBILITY;
  folder_id: string | null;
  tags: string[];
  file_path: string;
  file_name: string;
  mime_type: string | null;
  size: number | null;
  created_at: string;
  thumb: string | null;
  author: string;
};

const guessCategory = (mime: string, name: string) => {
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("image/")) return /logo/i.test(name) ? "logo" : /affiche|poster/i.test(name) ? "affiche" : "photo";
  if (/presentation|powerpoint/.test(mime) || /\.pptx?$/i.test(name)) return "presentation";
  return "autre";
};

export function UploadMediaButton({ editionId, folders, defaultFolder, canRestrictDirection }: { editionId: string; folders: Opt[]; defaultFolder: string; canRestrictDirection: boolean }) {
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const router = useRouter();
  const submit = async (form: FormData) => {
    if (!files.length) return void toast.error("Choisissez au moins un fichier.");
    setBusy(true);
    setDone(0);
    let ok = 0;
    for (const file of files) {
      if (file.size > 50 * 1024 * 1024) {
        toast.error(`${file.name} : 50 Mo maximum.`);
        continue;
      }
      try {
        const up = await uploadFile("media", editionId, "mediatheque", file);
        const category = (form.get("category") as string) || guessCategory(file.type, file.name);
        const title = files.length === 1 && form.get("title") ? (form.get("title") as string) : file.name.replace(/\.[^.]+$/, "");
        const r = await registerMedia(
          { path: up.path, name: up.name, size: up.size, mime: up.mime },
          { title, category, visibility: form.get("visibility") as string, folder_id: form.get("folder_id") as string, tags: form.get("tags") as string, description: form.get("description") as string },
        );
        if (r.ok) ok++;
        else toast.error(`${file.name} : ${r.error}`);
      } catch (e) {
        toast.error(`${file.name} : ${e instanceof Error ? e.message : "envoi impossible"}`);
      }
      setDone((d) => d + 1);
    }
    setBusy(false);
    if (ok) {
      toast.success(ok > 1 ? `${ok} fichiers ajoutés.` : "Fichier ajouté.");
      setOpen(false);
      setFiles([]);
      router.refresh();
    }
  };
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Upload /> Ajouter des fichiers
      </Button>
      <Modal open={open} onClose={() => !busy && setOpen(false)} title="Ajouter à la médiathèque" size="lg">
        <form action={submit} className="grid gap-4 sm:grid-cols-2">
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-line p-6 text-center text-[13.5px] hover:bg-surface sm:col-span-2">
            <Upload className="size-6 text-muted" />
            {files.length ? <b>{files.length} fichier(s) sélectionné(s)</b> : "Cliquez pour choisir photos, vidéos, affiches, logos, présentations…"}
            <span className="text-[12px] text-muted">50 Mo maximum par fichier</span>
            <input type="file" multiple className="sr-only" onChange={(e) => setFiles([...(e.target.files ?? [])])} disabled={busy} />
          </label>
          {files.length === 1 && (
            <Field label="Titre" htmlFor="m-title" className="sm:col-span-2">
              <Input id="m-title" name="title" defaultValue={files[0].name.replace(/\.[^.]+$/, "")} />
            </Field>
          )}
          <Field label="Catégorie" htmlFor="m-cat" hint="Vide : déterminée selon le type de fichier.">
            <Select id="m-cat" name="category" defaultValue="">
              <option value="">Automatique</option>
              {options(MEDIA_CATEGORY).map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Visibilité" htmlFor="m-vis">
            <Select id="m-vis" name="visibility" defaultValue="tous">
              {options(MEDIA_VISIBILITY)
                .filter((o) => canRestrictDirection || o.value !== "direction")
                .map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
            </Select>
          </Field>
          <Field label="Dossier" htmlFor="m-folder">
            <Select id="m-folder" name="folder_id" defaultValue={defaultFolder}>
              <option value="">— Aucun —</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>{f.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Mots-clés" htmlFor="m-tags" hint="Séparés par des virgules">
            <Input id="m-tags" name="tags" placeholder="ouverture, ministre, presse" />
          </Field>
          <Field label="Description" htmlFor="m-desc" className="sm:col-span-2">
            <Textarea id="m-desc" name="description" rows={2} />
          </Field>
          <div className="flex items-center justify-end gap-2 sm:col-span-2">
            {busy && (
              <span className="mr-auto inline-flex items-center gap-2 text-[13px] text-muted">
                <Loader2 className="size-4 animate-spin" /> {done} / {files.length}
              </span>
            )}
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={busy}>Annuler</Button>
            <Button type="submit" disabled={busy || !files.length}>
              {busy ? "Envoi…" : "Envoyer"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

function EditMedia({ item, folders, onClose, canRestrictDirection }: { item: MediaItem; folders: Opt[]; onClose: () => void; canRestrictDirection: boolean }) {
  const router = useRouter();
  const [state, action] = useActionState(updateMedia, null);
  useResultToast(state, () => {
    onClose();
    router.refresh();
  });
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      <input type="hidden" name="id" value={item.id} />
      <Field label="Titre" htmlFor="em-title" error={fe?.title} required className="sm:col-span-2">
        <Input id="em-title" name="title" defaultValue={item.title} />
      </Field>
      <Field label="Catégorie" htmlFor="em-cat">
        <Select id="em-cat" name="category" defaultValue={item.category}>
          {options(MEDIA_CATEGORY).map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Select>
      </Field>
      <Field label="Visibilité" htmlFor="em-vis">
        <Select id="em-vis" name="visibility" defaultValue={item.visibility}>
          {options(MEDIA_VISIBILITY)
            .filter((o) => canRestrictDirection || o.value !== "direction" || item.visibility === "direction")
            .map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
        </Select>
      </Field>
      <Field label="Dossier" htmlFor="em-folder">
        <Select id="em-folder" name="folder_id" defaultValue={item.folder_id ?? ""}>
          <option value="">— Aucun —</option>
          {folders.map((f) => (
            <option key={f.id} value={f.id}>{f.label}</option>
          ))}
        </Select>
      </Field>
      <Field label="Mots-clés" htmlFor="em-tags">
        <Input id="em-tags" name="tags" defaultValue={item.tags.join(", ")} />
      </Field>
      <Field label="Description" htmlFor="em-desc" className="sm:col-span-2">
        <Textarea id="em-desc" name="description" rows={2} defaultValue={item.description ?? ""} />
      </Field>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" onClick={onClose}>Annuler</Button>
        <SubmitButton>Enregistrer</SubmitButton>
      </div>
    </form>
  );
}

export function MediaCard({ item, folders, canEdit, canRestrictDirection }: { item: MediaItem; folders: Opt[]; canEdit: boolean; canRestrictDirection: boolean }) {
  const [editing, setEditing] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const router = useRouter();
  const isImage = item.mime_type?.startsWith("image/");
  const isVideo = item.mime_type?.startsWith("video/");
  const openPreview = async () => {
    const r = await signedUrl("media", item.file_path);
    if (r.ok && r.data) setPreview(r.data.url);
    else toast.error(r.ok ? "Aperçu indisponible." : r.error);
  };
  return (
    <li className="flex flex-col overflow-hidden rounded-xl border border-line bg-white">
      <button type="button" onClick={isImage || isVideo ? openPreview : undefined} className="group relative grid aspect-[4/3] place-items-center bg-surface" aria-label={`Aperçu de ${item.title}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {isImage && item.thumb ? <img src={item.thumb} alt="" className="size-full object-cover" loading="lazy" /> : isVideo ? <Film className="size-9 text-muted" /> : <FileText className="size-9 text-muted" />}
        {(isImage || isVideo) && <Maximize2 className="absolute top-2 right-2 size-4 text-white opacity-0 drop-shadow group-hover:opacity-100" />}
      </button>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <p className="line-clamp-2 text-[13.5px] font-medium" title={item.title}>{item.title}</p>
        <div className="flex flex-wrap gap-1">
          <Badge tone={MEDIA_CATEGORY[item.category].tone}>{MEDIA_CATEGORY[item.category].label}</Badge>
          {item.visibility !== "tous" && <Badge tone={MEDIA_VISIBILITY[item.visibility].tone}>{MEDIA_VISIBILITY[item.visibility].label}</Badge>}
        </div>
        {item.tags.length > 0 && <p className="truncate text-[11.5px] text-muted">#{item.tags.join(" #")}</p>}
        <p className="mt-auto text-[11.5px] text-muted">
          {formatSize(item.size)} · {formatDate(item.created_at, { day: "numeric", month: "short" })} · {item.author}
        </p>
        <div className="flex items-center gap-1 border-t border-line pt-2">
          <FileButton bucket="media" path={item.file_path} name={item.file_name}>Télécharger</FileButton>
          {canEdit && (
            <>
              <button type="button" onClick={() => setEditing(true)} className="ml-auto rounded p-1.5 text-muted hover:text-ink" aria-label={`Modifier ${item.title}`}>
                <Pencil className="size-4" />
              </button>
              <ConfirmAction
                title="Supprimer le fichier"
                message={<>Supprimer définitivement <b>{item.title}</b> de la médiathèque ?</>}
                confirmLabel="Supprimer"
                action={async () => {
                  const r = await deleteMedia(item.id);
                  if (r.ok) router.refresh();
                  return r;
                }}
                trigger={(o) => (
                  <button type="button" onClick={o} className="rounded p-1.5 text-muted hover:text-danger" aria-label={`Supprimer ${item.title}`}>
                    <Trash2 className="size-4" />
                  </button>
                )}
              />
            </>
          )}
        </div>
      </div>
      <Modal open={editing} onClose={() => setEditing(false)} title="Modifier le fichier" size="lg">
        {editing && <EditMedia item={item} folders={folders} onClose={() => setEditing(false)} canRestrictDirection={canRestrictDirection} />}
      </Modal>
      <Modal open={!!preview} onClose={() => setPreview(null)} title={item.title} size="lg">
        {preview &&
          (isVideo ? (
            <video src={preview} controls className="max-h-[65vh] w-full rounded-lg bg-black" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt={item.title} className="max-h-[65vh] w-full rounded-lg object-contain" />
          ))}
        {item.description && <p className="mt-3 text-[13.5px] text-[#344054]">{item.description}</p>}
      </Modal>
    </li>
  );
}

export function FolderManager({ folders, canEdit }: { folders: (Opt & { count: number })[]; canEdit: boolean }) {
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<Opt | null>(null);
  const router = useRouter();
  const [state, action] = useActionState(saveFolder, null);
  useResultToast(state, () => {
    setAdding(false);
    setRenaming(null);
    router.refresh();
  });
  if (!canEdit) return null;
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setAdding(true)}>
        <FolderPlus /> Nouveau dossier
      </Button>
      {folders.length > 0 && (
        <Button variant="ghost" size="sm" onClick={() => setRenaming({ id: "", label: "" })}>
          Gérer les dossiers
        </Button>
      )}
      <Modal open={adding} onClose={() => setAdding(false)} title="Nouveau dossier">
        <form action={action} className="flex flex-col gap-3">
          <Field label="Nom du dossier" htmlFor="f-name" error={state && !state.ok ? state.fieldErrors?.name : undefined}>
            <Input id="f-name" name="name" autoFocus placeholder="Ex. Cérémonie d'ouverture" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAdding(false)}>Annuler</Button>
            <SubmitButton>Créer</SubmitButton>
          </div>
        </form>
      </Modal>
      <Modal open={!!renaming} onClose={() => setRenaming(null)} title="Dossiers">
        <ul className="divide-y divide-line">
          {folders.map((f) => (
            <li key={f.id} className="flex items-center gap-2 py-2">
              {renaming?.id === f.id ? (
                <form action={action} className="flex flex-1 gap-2">
                  <input type="hidden" name="id" value={f.id} />
                  <Input name="name" defaultValue={f.label} aria-label="Nouveau nom" autoFocus />
                  <SubmitButton>OK</SubmitButton>
                </form>
              ) : (
                <>
                  <span className="flex-1 text-[13.5px]">
                    {f.label} <span className="text-muted">({f.count})</span>
                  </span>
                  <button type="button" onClick={() => setRenaming(f)} className="rounded p-1.5 text-muted hover:text-ink" aria-label={`Renommer ${f.label}`}>
                    <Pencil className="size-4" />
                  </button>
                  <ConfirmAction
                    title="Supprimer le dossier"
                    message={<>Supprimer le dossier <b>{f.label}</b> ? Ses {f.count} fichier(s) restent dans la médiathèque, hors dossier.</>}
                    confirmLabel="Supprimer"
                    action={async () => {
                      const r = await deleteFolder(f.id);
                      if (r.ok) router.refresh();
                      return r;
                    }}
                    trigger={(o) => (
                      <button type="button" onClick={o} className="rounded p-1.5 text-muted hover:text-danger" aria-label={`Supprimer ${f.label}`}>
                        <Trash2 className="size-4" />
                      </button>
                    )}
                  />
                </>
              )}
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}
