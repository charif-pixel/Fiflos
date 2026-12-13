"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProfile } from "@/lib/auth/session";
import { getActiveEdition } from "@/lib/editions";
import { createClient } from "@/lib/supabase/server";
import { dbError, str, zodError, type ActionResult } from "@/lib/actions";
import { opt, optUuid } from "@/lib/zod";

const reval = () => {
  revalidatePath("/preparatifs", "layout");
  revalidatePath("/tableau-de-bord");
};

const schema = z.object({
  title: z.string().min(2, { error: "Titre requis." }).max(200),
  description: opt(4000),
  severity: z.enum(["moyenne", "haute", "critique"], { error: "Gravité invalide." }),
  assignee_id: optUuid,
  commission_id: optUuid,
  task_id: optUuid,
});

export async function reportIncident(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const me = await requireProfile();
  const parsed = schema.safeParse({
    title: str(form, "title"),
    description: str(form, "description"),
    severity: str(form, "severity") || "haute",
    assignee_id: str(form, "assignee_id"),
    commission_id: str(form, "commission_id"),
    task_id: str(form, "task_id"),
  });
  if (!parsed.success) return zodError(parsed.error);
  const edition = await getActiveEdition();
  if (!edition) return { ok: false, error: "Aucune édition sélectionnée." };
  const supabase = await createClient();
  const { error } = await supabase.from("incidents").insert({ ...parsed.data, edition_id: edition.id, reported_by: me.id });
  if (error) return { ok: false, error: dbError(error, "Signalement impossible (édition archivée ?).") };
  reval();
  return { ok: true, message: "Urgence signalée. Le responsable et la direction sont notifiés." };
}

export async function updateIncident(id: string, status: string, resolution?: string): Promise<ActionResult> {
  await requireProfile();
  const s = z.enum(["ouvert", "en_traitement", "resolu"]).safeParse(status);
  if (!z.uuid().safeParse(id).success || !s.success) return { ok: false, error: "Valeur invalide." };
  const res = (resolution ?? "").trim().slice(0, 4000);
  if (s.data === "resolu" && !res) return { ok: false, error: "Décrivez la résolution." };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("incidents")
    .update({ status: s.data, ...(s.data === "resolu" ? { resolution: res } : {}) }, { count: "exact" })
    .eq("id", id);
  if (error || !count) return { ok: false, error: dbError(error, "Seuls la direction et le responsable désigné peuvent traiter cette urgence.") };
  reval();
  return { ok: true, message: s.data === "resolu" ? "Urgence résolue." : "Statut mis à jour." };
}

export async function deleteIncident(id: string): Promise<ActionResult> {
  await requireProfile();
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Urgence invalide." };
  const supabase = await createClient();
  const { error, count } = await supabase.from("incidents").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: dbError(error, "Suppression refusée.") };
  reval();
  return { ok: true, message: "Urgence supprimée." };
}
