"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProfile, requireRole } from "@/lib/auth/session";
import { ACCESS } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { dbError, str, zodError, type ActionResult } from "@/lib/actions";
import { opt, optDate } from "@/lib/zod";
import { canEditType } from "./rules";

const TYPES = ["invitation", "lettre_officielle", "courrier", "contrat", "convention", "rapport", "note_interne", "document_protocolaire", "autre"] as const;
const CONF = ["interne", "restreint", "confidentiel"] as const;
const reval = () => revalidatePath("/documents", "layout");

const metaSchema = z.object({
  title: z.string().min(2, { error: "Titre requis." }).max(200),
  type: z.enum(TYPES, { error: "Type invalide." }),
  confidentiality: z.enum(CONF, { error: "Niveau invalide." }),
  reference: opt(120),
  description: opt(4000),
  document_date: optDate,
});
const fileSchema = z.object({ path: z.string().regex(/^[0-9a-f-]{36}\/[\w./-]+$/).max(400), name: z.string().min(1).max(200), size: z.number().int().nonnegative(), mime: z.string().max(120) });

function readMeta(form: FormData) {
  return {
    title: str(form, "title"),
    type: str(form, "type"),
    confidentiality: str(form, "confidentiality") || "interne",
    reference: str(form, "reference"),
    description: str(form, "description"),
    document_date: str(form, "document_date"),
  };
}

export async function createDocument(meta: Record<string, string>, file: z.input<typeof fileSchema>): Promise<ActionResult> {
  const me = await requireRole(ACCESS.documents.edit);
  const m = metaSchema.safeParse(meta);
  const f = fileSchema.safeParse(file);
  if (!m.success) return zodError(m.error);
  if (!f.success) return { ok: false, error: "Fichier invalide." };
  const supabase = await createClient();
  if (!canEditType(me.role, m.data.type)) {
    await supabase.storage.from("documents").remove([f.data.path]);
    return { ok: false, error: "Votre rôle ne permet pas d'ajouter ce type de document." };
  }
  const { error } = await supabase.from("documents").insert({
    ...m.data,
    edition_id: f.data.path.split("/")[0],
    file_path: f.data.path,
    file_name: f.data.name,
    size: f.data.size,
    mime_type: f.data.mime || null,
    created_by: me.id,
  });
  if (error) {
    await supabase.storage.from("documents").remove([f.data.path]);
    return { ok: false, error: dbError(error, "Enregistrement refusé.") };
  }
  reval();
  return { ok: true, message: "Document ajouté." };
}

export async function updateDocument(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const me = await requireProfile();
  const id = str(form, "id");
  const m = metaSchema.safeParse(readMeta(form));
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Document invalide." };
  if (!m.success) return zodError(m.error);
  if (!canEditType(me.role, m.data.type)) return { ok: false, error: "Votre rôle ne permet pas d'attribuer ce type." };
  const supabase = await createClient();
  const { error, count } = await supabase.from("documents").update(m.data, { count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: dbError(error, "Modification refusée.") };
  reval();
  return { ok: true, message: "Document mis à jour." };
}

export async function setArchived(id: string, archived: boolean): Promise<ActionResult> {
  await requireProfile();
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Document invalide." };
  const supabase = await createClient();
  const { error, count } = await supabase.from("documents").update({ is_archived: archived }, { count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: dbError(error, "Modification refusée.") };
  reval();
  return { ok: true, message: archived ? "Document archivé." : "Document restauré." };
}

export async function deleteDocument(id: string): Promise<ActionResult> {
  await requireRole(ACCESS.documents.remove);
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Document invalide." };
  const supabase = await createClient();
  const { data } = await supabase.from("documents").select("file_path").eq("id", id).maybeSingle();
  const { error, count } = await supabase.from("documents").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: dbError(error, "Suppression refusée.") };
  if (data) await supabase.storage.from("documents").remove([data.file_path]);
  reval();
  return { ok: true, message: "Document supprimé." };
}
