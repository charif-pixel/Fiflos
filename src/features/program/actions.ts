"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { ACCESS } from "@/lib/access";
import { getActiveEdition } from "@/lib/editions";
import { createClient } from "@/lib/supabase/server";
import { dbError, str, zodError, type ActionResult } from "@/lib/actions";
import { opt, optInt, optUuid } from "@/lib/zod";

const reval = () => {
  revalidatePath("/programme", "layout");
  revalidatePath("/intervenants", "layout");
};

const roomSchema = z.object({ name: z.string().min(1, { error: "Nom requis." }).max(120), capacity: optInt(0, 100000), location: opt(200) });

export async function saveRoom(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireRole(ACCESS.program.edit);
  const parsed = roomSchema.safeParse({ name: str(form, "name"), capacity: str(form, "capacity"), location: str(form, "location") });
  if (!parsed.success) return zodError(parsed.error);
  const supabase = await createClient();
  const id = str(form, "id");
  if (id) {
    const { error } = await supabase.from("rooms").update(parsed.data).eq("id", id);
    if (error) return { ok: false, error: dbError(error, "Enregistrement impossible.") };
  } else {
    const edition = await getActiveEdition();
    if (!edition) return { ok: false, error: "Aucune édition sélectionnée." };
    const { error } = await supabase.from("rooms").insert({ ...parsed.data, edition_id: edition.id });
    if (error) return { ok: false, error: error.code === "23505" ? "Une salle porte déjà ce nom." : dbError(error, "Ajout impossible.") };
  }
  reval();
  return { ok: true, message: id ? "Salle mise à jour." : "Salle ajoutée." };
}

export async function deleteRoom(id: string): Promise<ActionResult> {
  await requireRole(ACCESS.program.edit);
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Salle invalide." };
  const supabase = await createClient();
  const { error, count } = await supabase.from("rooms").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: dbError(error, "Suppression impossible.") };
  reval();
  return { ok: true, message: "Salle supprimée. Les sessions concernées n'ont plus de salle." };
}

const TYPES = ["ceremonie", "conference", "panel", "atelier", "pause", "autre"] as const;
const STATUSES = ["prevu", "confirme", "reporte", "annule"] as const;

const sessionSchema = z
  .object({
    title: z.string().min(2, { error: "Titre requis." }).max(200),
    type: z.enum(TYPES, { error: "Type invalide." }),
    status: z.enum(STATUSES, { error: "Statut invalide." }),
    description: opt(4000),
    room_id: optUuid,
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Date requise." }),
    start: z.string().regex(/^\d{2}:\d{2}$/, { error: "Heure requise." }),
    end: z.string().regex(/^\d{2}:\d{2}$/, { error: "Heure requise." }),
    speakers: z
      .array(z.object({ speaker_id: z.uuid(), role: z.enum(["intervenant", "moderateur"]) }))
      .max(40)
      .refine((l) => new Set(l.map((x) => x.speaker_id)).size === l.length, { error: "Un intervenant est sélectionné deux fois." }),
  })
  .refine((v) => v.end > v.start, { error: "L'heure de fin doit suivre l'heure de début.", path: ["end"] });

export async function saveSession(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const me = await requireRole(ACCESS.program.edit);
  let speakers: unknown = [];
  try {
    speakers = JSON.parse(str(form, "speakers") || "[]");
  } catch {
    return { ok: false, error: "Liste d'intervenants invalide." };
  }
  const parsed = sessionSchema.safeParse({
    title: str(form, "title"),
    type: str(form, "type") || "panel",
    status: str(form, "status") || "prevu",
    description: str(form, "description"),
    room_id: str(form, "room_id"),
    day: str(form, "day"),
    start: str(form, "start"),
    end: str(form, "end"),
    speakers,
  });
  if (!parsed.success) return zodError(parsed.error);
  const { day, start, end, speakers: list, ...rest } = parsed.data;
  const row = { ...rest, starts_at: `${day}T${start}:00Z`, ends_at: `${day}T${end}:00Z` };
  const supabase = await createClient();
  let id = str(form, "id");
  if (id) {
    if (!z.uuid().safeParse(id).success) return { ok: false, error: "Session invalide." };
    const { error } = await supabase.from("sessions").update(row).eq("id", id);
    if (error) return { ok: false, error: dbError(error, "Enregistrement impossible.") };
    const del = await supabase.from("session_speakers").delete().eq("session_id", id);
    if (del.error) return { ok: false, error: dbError(del.error, "Mise à jour des intervenants impossible.") };
  } else {
    const edition = await getActiveEdition();
    if (!edition) return { ok: false, error: "Aucune édition sélectionnée." };
    const { data, error } = await supabase.from("sessions").insert({ ...row, edition_id: edition.id, created_by: me.id }).select("id").single();
    if (error || !data) return { ok: false, error: dbError(error, "Ajout impossible (édition archivée ?).") };
    id = data.id;
  }
  if (list.length) {
    const { error } = await supabase.from("session_speakers").insert(list.map((s, i) => ({ session_id: id, speaker_id: s.speaker_id, role: s.role, speaking_order: i + 1 })));
    if (error) return { ok: false, error: dbError(error, "Session enregistrée, mais les intervenants n'ont pas pu être associés.") };
  }
  reval();
  return { ok: true, message: str(form, "id") ? "Session mise à jour." : "Session ajoutée au programme." };
}

export async function deleteSession(id: string): Promise<ActionResult> {
  await requireRole(ACCESS.program.edit);
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Session invalide." };
  const supabase = await createClient();
  const { error, count } = await supabase.from("sessions").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: dbError(error, "Suppression impossible.") };
  reval();
  return { ok: true, message: "Session supprimée du programme." };
}
