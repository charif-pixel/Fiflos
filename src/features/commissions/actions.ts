"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProfile, requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { dbError, str, zodError, type ActionResult } from "@/lib/actions";

const schema = z.object({
  name: z.string().min(2, { error: "Nom requis (2 caractères minimum)." }).max(80),
  description: z.string().max(500).optional().transform((v) => (v ? v : null)),
  lead_id: z.union([z.uuid(), z.literal("")]).transform((v) => (v ? v : null)),
});

export async function saveCommission(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const me = await requireRole(["admin", "direction"]);
  const parsed = schema.safeParse({ name: str(form, "name"), description: str(form, "description"), lead_id: str(form, "lead_id") });
  if (!parsed.success) return zodError(parsed.error);
  const id = str(form, "id");
  const editionId = str(form, "edition_id");
  const supabase = await createClient();

  let commissionId = id;
  if (id) {
    if (!z.uuid().safeParse(id).success) return { ok: false, error: "Commission invalide." };
    const { error } = await supabase.from("commissions").update(parsed.data).eq("id", id);
    if (error) return { ok: false, error: dbError(error, "Impossible d'enregistrer la commission.") };
  } else {
    if (!z.uuid().safeParse(editionId).success) return { ok: false, error: "Édition invalide." };
    const { data, error } = await supabase
      .from("commissions")
      .insert({ ...parsed.data, edition_id: editionId, created_by: me.id })
      .select("id")
      .single();
    if (error || !data) return { ok: false, error: dbError(error, "Impossible de créer la commission (édition archivée ?).") };
    commissionId = data.id;
  }
  // Le responsable fait automatiquement partie des membres.
  if (parsed.data.lead_id) {
    await supabase.from("commission_members").upsert({ commission_id: commissionId, profile_id: parsed.data.lead_id }, { ignoreDuplicates: true });
  }
  revalidatePath("/", "layout");
  return { ok: true, message: id ? "Commission mise à jour." : "Commission créée." };
}

export async function deleteCommission(id: string): Promise<ActionResult> {
  await requireRole(["admin", "direction"]);
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Commission invalide." };
  const supabase = await createClient();
  const { error, count } = await supabase.from("commissions").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: dbError(error, "Impossible de supprimer la commission.") };
  revalidatePath("/", "layout");
  return { ok: true, message: "Commission supprimée." };
}

export async function setCommissionMembers(commissionId: string, memberIds: string[]): Promise<ActionResult> {
  await requireProfile(); // les droits fins (admin, direction ou responsable) sont appliqués par RLS
  const ids = z.array(z.uuid()).max(500).safeParse(memberIds);
  if (!z.uuid().safeParse(commissionId).success || !ids.success) return { ok: false, error: "Données invalides." };
  const supabase = await createClient();
  const { data: current, error: readErr } = await supabase.from("commission_members").select("profile_id").eq("commission_id", commissionId);
  if (readErr) return { ok: false, error: "Impossible de lire les membres." };
  const before = new Set((current ?? []).map((m) => m.profile_id));
  const after = new Set(ids.data);
  const toAdd = [...after].filter((id) => !before.has(id));
  const toRemove = [...before].filter((id) => !after.has(id));

  if (toAdd.length) {
    const { error } = await supabase.from("commission_members").insert(toAdd.map((profile_id) => ({ commission_id: commissionId, profile_id })));
    if (error) return { ok: false, error: dbError(error, "Vous n'avez pas le droit de modifier cette commission.") };
  }
  if (toRemove.length) {
    const { error, count } = await supabase
      .from("commission_members")
      .delete({ count: "exact" })
      .eq("commission_id", commissionId)
      .in("profile_id", toRemove);
    if (error || count !== toRemove.length) return { ok: false, error: "Vous n'avez pas le droit de modifier cette commission." };
  }
  revalidatePath("/parametres/commissions");
  return { ok: true, message: "Membres mis à jour." };
}
