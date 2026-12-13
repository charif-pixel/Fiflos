"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProfile } from "@/lib/auth/session";
import { getActiveEdition } from "@/lib/editions";
import { createClient } from "@/lib/supabase/server";
import { dbError, str, zodError, type ActionResult } from "@/lib/actions";
import { opt, optDate, optUuid } from "@/lib/zod";

const STATUS = ["a_faire", "en_cours", "en_attente", "termine", "annule"] as const;
const PRIORITY = ["basse", "normale", "haute", "urgente"] as const;

const reval = () => {
  revalidatePath("/taches", "layout");
  revalidatePath("/preparatifs", "layout");
  revalidatePath("/tableau-de-bord");
};

const schema = z
  .object({
    title: z.string().min(2, { error: "Titre requis (2 caractères minimum)." }).max(200),
    description: opt(6000),
    assignee_id: optUuid,
    commission_id: optUuid,
    due_date: optDate,
    priority: z.enum(PRIORITY, { error: "Priorité invalide." }),
    status: z.enum(STATUS, { error: "Statut invalide." }),
    is_blocked: z.boolean(),
    blocked_reason: opt(1000),
  })
  .refine((v) => !v.is_blocked || !!v.blocked_reason, { error: "Indiquez la raison du blocage.", path: ["blocked_reason"] });

export async function saveTask(_: ActionResult<{ id: string }> | null, form: FormData): Promise<ActionResult<{ id: string }>> {
  const me = await requireProfile();
  const parsed = schema.safeParse({
    title: str(form, "title"),
    description: str(form, "description"),
    assignee_id: str(form, "assignee_id"),
    commission_id: str(form, "commission_id"),
    due_date: str(form, "due_date"),
    priority: str(form, "priority") || "normale",
    status: str(form, "status") || "a_faire",
    is_blocked: form.get("is_blocked") === "on",
    blocked_reason: str(form, "blocked_reason"),
  });
  if (!parsed.success) return zodError(parsed.error);
  const data = { ...parsed.data, blocked_reason: parsed.data.is_blocked ? parsed.data.blocked_reason : null };
  const supabase = await createClient();
  const id = str(form, "id");
  if (id) {
    if (!z.uuid().safeParse(id).success) return { ok: false, error: "Tâche invalide." };
    const { error, count } = await supabase.from("tasks").update(data, { count: "exact" }).eq("id", id);
    if (error || !count) return { ok: false, error: dbError(error, "Modification refusée : vous ne gérez pas cette tâche.") };
    reval();
    return { ok: true, message: "Tâche mise à jour.", data: { id } };
  }
  const edition = await getActiveEdition();
  if (!edition) return { ok: false, error: "Aucune édition sélectionnée." };
  const { data: row, error } = await supabase
    .from("tasks")
    .insert({ ...data, edition_id: edition.id, created_by: me.id, position: Date.now() })
    .select("id")
    .single();
  if (error || !row)
    return {
      ok: false,
      error: error?.code === "42501" ? "Seuls l'administration, la direction et les responsables de commission (pour leur commission) peuvent créer des tâches." : dbError(error, "Création impossible."),
    };
  reval();
  return { ok: true, message: "Tâche créée.", data: { id: row.id } };
}

/** Avancement : autorisé au responsable de la tâche comme aux gestionnaires. */
export async function updateProgress(id: string, patch: { status?: string; is_blocked?: boolean; blocked_reason?: string }): Promise<ActionResult> {
  await requireProfile();
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Tâche invalide." };
  const update: { status?: (typeof STATUS)[number]; is_blocked?: boolean; blocked_reason?: string | null } = {};
  if (patch.status !== undefined) {
    const s = z.enum(STATUS).safeParse(patch.status);
    if (!s.success) return { ok: false, error: "Statut invalide." };
    update.status = s.data;
  }
  if (patch.is_blocked !== undefined) {
    update.is_blocked = patch.is_blocked;
    const reason = (patch.blocked_reason ?? "").trim().slice(0, 1000);
    if (patch.is_blocked && !reason) return { ok: false, error: "Indiquez la raison du blocage." };
    update.blocked_reason = patch.is_blocked ? reason : null;
  }
  const supabase = await createClient();
  const { error, count } = await supabase.from("tasks").update(update, { count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: dbError(error, "Mise à jour refusée.") };
  reval();
  return { ok: true, message: update.status ? "Statut mis à jour." : update.is_blocked ? "Tâche signalée comme bloquée." : "Blocage levé." };
}

export async function deleteTask(id: string): Promise<ActionResult> {
  await requireProfile();
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Tâche invalide." };
  const supabase = await createClient();
  const { data: files } = await supabase.from("task_attachments").select("file_path").eq("task_id", id);
  const { error, count } = await supabase.from("tasks").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: dbError(error, "Suppression refusée.") };
  if (files?.length) await supabase.storage.from("attachments").remove(files.map((f) => f.file_path));
  reval();
  return { ok: true, message: "Tâche supprimée." };
}

export async function addComment(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const me = await requireProfile();
  const taskId = str(form, "task_id");
  const body = str(form, "body");
  if (!z.uuid().safeParse(taskId).success) return { ok: false, error: "Tâche invalide." };
  if (!body) return { ok: false, error: "Commentaire vide.", fieldErrors: { body: "Saisissez un commentaire." } };
  if (body.length > 4000) return { ok: false, error: "4 000 caractères maximum.", fieldErrors: { body: "4 000 caractères maximum." } };
  const supabase = await createClient();
  const { error } = await supabase.from("task_comments").insert({ task_id: taskId, author_id: me.id, body });
  if (error) return { ok: false, error: dbError(error, "Commentaire refusé.") };
  revalidatePath("/taches", "layout");
  return { ok: true, message: "Commentaire ajouté." };
}

export async function deleteComment(id: string): Promise<ActionResult> {
  await requireProfile();
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Commentaire invalide." };
  const supabase = await createClient();
  const { error, count } = await supabase.from("task_comments").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: "Suppression refusée." };
  revalidatePath("/taches", "layout");
  return { ok: true, message: "Commentaire supprimé." };
}
