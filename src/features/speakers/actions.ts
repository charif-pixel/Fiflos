"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { ACCESS } from "@/lib/access";
import { getActiveEdition } from "@/lib/editions";
import { createClient } from "@/lib/supabase/server";
import { dbError, str, zodError, type ActionResult } from "@/lib/actions";
import { opt, optEmail, optUuid } from "@/lib/zod";

const STATUS = ["pressenti", "invite", "confirme", "decline"] as const;

const schema = z.object({
  full_name: z.string().min(2, { error: "Nom requis (2 caractères minimum)." }).max(160),
  title_function: opt(200),
  institution: opt(200),
  country: opt(120),
  topic: opt(300),
  email: optEmail,
  phone: opt(60),
  bio: opt(6000),
  photo_path: opt(500),
  guest_id: optUuid,
  confirmation_status: z.enum(STATUS, { error: "Statut invalide." }),
});

export async function saveSpeaker(_: ActionResult<{ id: string }> | null, form: FormData): Promise<ActionResult<{ id: string }>> {
  const me = await requireRole(ACCESS.speakers.edit);
  const parsed = schema.safeParse({
    full_name: str(form, "full_name"),
    title_function: str(form, "title_function"),
    institution: str(form, "institution"),
    country: str(form, "country"),
    topic: str(form, "topic"),
    email: str(form, "email"),
    phone: str(form, "phone"),
    bio: str(form, "bio"),
    photo_path: str(form, "photo_path"),
    guest_id: str(form, "guest_id"),
    confirmation_status: str(form, "confirmation_status") || "pressenti",
  });
  if (!parsed.success) return zodError(parsed.error);
  const supabase = await createClient();
  const id = str(form, "id");
  if (id) {
    if (!z.uuid().safeParse(id).success) return { ok: false, error: "Intervenant invalide." };
    const { error } = await supabase.from("speakers").update(parsed.data).eq("id", id);
    if (error) return { ok: false, error: dbError(error, "Enregistrement impossible.") };
    revalidatePath("/intervenants", "layout");
    revalidatePath("/programme", "layout");
    return { ok: true, message: "Fiche mise à jour.", data: { id } };
  }
  const edition = await getActiveEdition();
  if (!edition) return { ok: false, error: "Aucune édition sélectionnée." };
  const { data, error } = await supabase
    .from("speakers")
    .insert({ ...parsed.data, edition_id: edition.id, created_by: me.id })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: dbError(error, "Ajout impossible (édition archivée ?).") };
  revalidatePath("/intervenants", "layout");
  return { ok: true, message: "Intervenant ajouté.", data: { id: data.id } };
}

export async function setSpeakerStatus(id: string, status: string): Promise<ActionResult> {
  await requireRole(ACCESS.speakers.edit);
  const s = z.enum(STATUS).safeParse(status);
  if (!z.uuid().safeParse(id).success || !s.success) return { ok: false, error: "Valeur invalide." };
  const supabase = await createClient();
  const { error } = await supabase.from("speakers").update({ confirmation_status: s.data }).eq("id", id);
  if (error) return { ok: false, error: dbError(error, "Mise à jour impossible.") };
  revalidatePath("/intervenants", "layout");
  return { ok: true, message: "Statut mis à jour." };
}

export async function deleteSpeaker(id: string): Promise<ActionResult> {
  await requireRole(ACCESS.speakers.remove);
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Intervenant invalide." };
  const supabase = await createClient();
  const { data: docs } = await supabase.from("speaker_documents").select("file_path").eq("speaker_id", id);
  const { error, count } = await supabase.from("speakers").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: dbError(error, "Suppression impossible.") };
  if (docs?.length) await supabase.storage.from("attachments").remove(docs.map((d) => d.file_path));
  revalidatePath("/intervenants", "layout");
  revalidatePath("/programme", "layout");
  return { ok: true, message: "Intervenant supprimé." };
}
