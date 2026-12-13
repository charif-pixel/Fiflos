"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { ACCESS } from "@/lib/access";
import { getActiveEdition } from "@/lib/editions";
import { createClient } from "@/lib/supabase/server";
import { dbError, str, zodError, type ActionResult } from "@/lib/actions";
import { opt, optUuid } from "@/lib/zod";

const CATS = ["photo", "video", "affiche", "logo", "visuel_panel", "communique", "discours", "presentation", "autre"] as const;
const VIS = ["tous", "communication", "direction"] as const;
const reval = () => revalidatePath("/mediatheque", "layout");

export async function saveFolder(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const me = await requireRole(ACCESS.media.edit);
  const name = str(form, "name");
  if (!name || name.length > 120) return { ok: false, error: "Nom invalide.", fieldErrors: { name: "Nom requis (120 caractères max.)." } };
  const supabase = await createClient();
  const id = str(form, "id");
  if (id) {
    const { error } = await supabase.from("media_folders").update({ name }).eq("id", id);
    if (error) return { ok: false, error: dbError(error, "Renommage impossible.") };
  } else {
    const edition = await getActiveEdition();
    if (!edition) return { ok: false, error: "Aucune édition sélectionnée." };
    const { error } = await supabase.from("media_folders").insert({ name, edition_id: edition.id, created_by: me.id });
    if (error) return { ok: false, error: dbError(error, "Création impossible.") };
  }
  reval();
  return { ok: true, message: id ? "Dossier renommé." : "Dossier créé." };
}

export async function deleteFolder(id: string): Promise<ActionResult> {
  await requireRole(ACCESS.media.edit);
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Dossier invalide." };
  const supabase = await createClient();
  const { error, count } = await supabase.from("media_folders").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: dbError(error, "Suppression impossible.") };
  reval();
  return { ok: true, message: "Dossier supprimé. Ses fichiers sont conservés hors dossier." };
}

const fileSchema = z.object({
  path: z.string().regex(/^[0-9a-f-]{36}\/[\w./-]+$/).max(400),
  name: z.string().min(1).max(200),
  size: z.number().int().nonnegative(),
  mime: z.string().max(120),
});
const metaSchema = z.object({
  title: z.string().min(1, { error: "Titre requis." }).max(200),
  description: opt(2000),
  category: z.enum(CATS, { error: "Catégorie invalide." }),
  visibility: z.enum(VIS, { error: "Visibilité invalide." }),
  folder_id: optUuid,
  tags: z
    .string()
    .optional()
    .transform((v) => [...new Set((v ?? "").split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 20)),
});

export async function registerMedia(file: z.input<typeof fileSchema>, meta: { title: string; category: string; visibility: string; folder_id: string; tags: string; description?: string }): Promise<ActionResult> {
  const me = await requireRole(ACCESS.media.edit);
  const f = fileSchema.safeParse(file);
  const m = metaSchema.safeParse(meta);
  if (!f.success) return { ok: false, error: "Fichier invalide." };
  if (!m.success) return zodError(m.error);
  const editionId = f.data.path.split("/")[0];
  const supabase = await createClient();
  const { error } = await supabase.from("media_files").insert({
    ...m.data,
    edition_id: editionId,
    file_path: f.data.path,
    file_name: f.data.name,
    size: f.data.size,
    mime_type: f.data.mime || null,
    created_by: me.id,
  });
  if (error) {
    await supabase.storage.from("media").remove([f.data.path]);
    return { ok: false, error: dbError(error, "Enregistrement refusé.") };
  }
  reval();
  return { ok: true };
}

export async function updateMedia(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireRole(ACCESS.media.edit);
  const id = str(form, "id");
  const m = metaSchema.safeParse({
    title: str(form, "title"),
    description: str(form, "description"),
    category: str(form, "category"),
    visibility: str(form, "visibility"),
    folder_id: str(form, "folder_id"),
    tags: str(form, "tags"),
  });
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Fichier invalide." };
  if (!m.success) return zodError(m.error);
  const supabase = await createClient();
  const { error, count } = await supabase.from("media_files").update(m.data, { count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: dbError(error, "Modification refusée.") };
  reval();
  return { ok: true, message: "Fichier mis à jour." };
}

export async function deleteMedia(id: string): Promise<ActionResult> {
  await requireRole(ACCESS.media.edit);
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Fichier invalide." };
  const supabase = await createClient();
  const { data } = await supabase.from("media_files").select("file_path").eq("id", id).maybeSingle();
  const { error, count } = await supabase.from("media_files").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: dbError(error, "Suppression refusée.") };
  if (data) await supabase.storage.from("media").remove([data.file_path]);
  reval();
  return { ok: true, message: "Fichier supprimé." };
}
