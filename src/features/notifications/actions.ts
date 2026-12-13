"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProfile, requireRole } from "@/lib/auth/session";
import { ACCESS } from "@/lib/access";
import { getActiveEdition } from "@/lib/editions";
import { createClient } from "@/lib/supabase/server";
import { dbError, str, zodError, type ActionResult } from "@/lib/actions";
import { opt } from "@/lib/zod";

const reval = () => revalidatePath("/", "layout");

export async function markRead(ids: string[] | "all"): Promise<ActionResult> {
  const me = await requireProfile();
  const supabase = await createClient();
  let q = supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("recipient_id", me.id).is("read_at", null);
  if (ids !== "all") {
    if (!ids.length || ids.some((i) => !z.uuid().safeParse(i).success)) return { ok: false, error: "Notification invalide." };
    q = q.in("id", ids);
  }
  const { error } = await q;
  if (error) return { ok: false, error: "Mise à jour impossible." };
  reval();
  return { ok: true, message: ids === "all" ? "Toutes les notifications sont marquées comme lues." : "Marquée comme lue." };
}

export async function deleteNotifications(ids: string[] | "read"): Promise<ActionResult> {
  const me = await requireProfile();
  const supabase = await createClient();
  let q = supabase.from("notifications").delete().eq("recipient_id", me.id);
  if (ids === "read") q = q.not("read_at", "is", null);
  else {
    if (!ids.length || ids.some((i) => !z.uuid().safeParse(i).success)) return { ok: false, error: "Notification invalide." };
    q = q.in("id", ids);
  }
  const { error } = await q;
  if (error) return { ok: false, error: "Suppression impossible." };
  reval();
  return { ok: true, message: ids === "read" ? "Notifications lues supprimées." : "Notification supprimée." };
}

const KEYS = ["notify_task_assigned", "notify_task_updated", "notify_deadline", "notify_overdue", "notify_incident", "notify_program", "notify_announcement"] as const;

export async function savePreferences(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const me = await requireProfile();
  const days = Number(str(form, "reminder_days"));
  if (!Number.isInteger(days) || days < 0 || days > 30) return { ok: false, error: "Délai invalide.", fieldErrors: { reminder_days: "Entre 0 et 30 jours." } };
  const row: Record<string, boolean | number | string> = { profile_id: me.id, reminder_days: days };
  for (const k of KEYS) row[k] = form.get(k) === "on";
  const supabase = await createClient();
  const { error } = await supabase.from("notification_preferences").upsert(row as never, { onConflict: "profile_id" });
  if (error) return { ok: false, error: dbError(error, "Enregistrement impossible.") };
  revalidatePath("/notifications");
  return { ok: true, message: "Préférences enregistrées." };
}

const annSchema = z.object({ title: z.string().min(2, { error: "Titre requis." }).max(200), body: opt(4000) });

export async function publishAnnouncement(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const me = await requireRole(ACCESS.notifications.announce);
  const parsed = annSchema.safeParse({ title: str(form, "title"), body: str(form, "body") });
  if (!parsed.success) return zodError(parsed.error);
  const edition = await getActiveEdition();
  const supabase = await createClient();
  const { error } = await supabase.from("announcements").insert({ ...parsed.data, edition_id: edition?.id ?? null, created_by: me.id });
  if (error) return { ok: false, error: dbError(error, "Publication impossible.") };
  reval();
  return { ok: true, message: "Annonce publiée et envoyée à toute l'équipe." };
}

export async function deleteAnnouncement(id: string): Promise<ActionResult> {
  await requireRole(ACCESS.notifications.announce);
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Annonce invalide." };
  const supabase = await createClient();
  const { error, count } = await supabase.from("announcements").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: "Suppression impossible." };
  reval();
  return { ok: true, message: "Annonce supprimée." };
}
