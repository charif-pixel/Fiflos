"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { ACCESS } from "@/lib/access";
import { getActiveEdition } from "@/lib/editions";
import { createClient } from "@/lib/supabase/server";
import { dbError, str, zodError, type ActionResult } from "@/lib/actions";
import { amount, opt, optDate, optEmail, optUuid } from "@/lib/zod";

const reval = () => {
  revalidatePath("/budget", "layout");
  revalidatePath("/tableau-de-bord");
};

async function editionId() {
  const e = await getActiveEdition();
  return e?.id ?? null;
}

const catSchema = z.object({ name: z.string().min(1, { error: "Nom requis." }).max(120), planned_amount: amount });

export async function saveCategory(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireRole(ACCESS.budget.edit);
  const parsed = catSchema.safeParse({ name: str(form, "name"), planned_amount: str(form, "planned_amount") || "0" });
  if (!parsed.success) return zodError(parsed.error);
  const supabase = await createClient();
  const id = str(form, "id");
  const res = id
    ? await supabase.from("budget_categories").update(parsed.data).eq("id", id)
    : await (async () => {
        const eid = await editionId();
        if (!eid) return { error: { message: "no edition" } as never };
        return supabase.from("budget_categories").insert({ ...parsed.data, edition_id: eid });
      })();
  if (res.error) return { ok: false, error: res.error.code === "23505" ? "Cette catégorie existe déjà." : dbError(res.error, "Enregistrement impossible.") };
  reval();
  return { ok: true, message: id ? "Catégorie mise à jour." : "Catégorie ajoutée." };
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  await requireRole(ACCESS.budget.edit);
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Catégorie invalide." };
  const supabase = await createClient();
  const { error, count } = await supabase.from("budget_categories").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: dbError(error, "Suppression impossible.") };
  reval();
  return { ok: true, message: "Catégorie supprimée. Ses dépenses sont désormais sans catégorie." };
}

const supSchema = z.object({
  name: z.string().min(1, { error: "Nom requis." }).max(160),
  contact_name: opt(160),
  email: optEmail,
  phone: opt(60),
  notes: opt(2000),
});

export async function saveSupplier(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireRole(ACCESS.budget.edit);
  const parsed = supSchema.safeParse({ name: str(form, "name"), contact_name: str(form, "contact_name"), email: str(form, "email"), phone: str(form, "phone"), notes: str(form, "notes") });
  if (!parsed.success) return zodError(parsed.error);
  const supabase = await createClient();
  const id = str(form, "id");
  const res = id
    ? await supabase.from("suppliers").update(parsed.data).eq("id", id)
    : await (async () => {
        const eid = await editionId();
        if (!eid) return { error: { message: "no edition" } as never };
        return supabase.from("suppliers").insert({ ...parsed.data, edition_id: eid });
      })();
  if (res.error) return { ok: false, error: res.error.code === "23505" ? "Ce fournisseur existe déjà." : dbError(res.error, "Enregistrement impossible.") };
  reval();
  return { ok: true, message: id ? "Fournisseur mis à jour." : "Fournisseur ajouté." };
}

export async function deleteSupplier(id: string): Promise<ActionResult> {
  await requireRole(ACCESS.budget.edit);
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Fournisseur invalide." };
  const supabase = await createClient();
  const { error, count } = await supabase.from("suppliers").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: dbError(error, "Suppression impossible.") };
  reval();
  return { ok: true, message: "Fournisseur supprimé." };
}

const expSchema = z
  .object({
    label: z.string().min(2, { error: "Libellé requis." }).max(200),
    amount,
    status: z.enum(["engagee", "payee", "en_attente", "annulee"], { error: "Statut invalide." }),
    category_id: optUuid,
    supplier_id: optUuid,
    responsible_id: optUuid,
    committed_at: optDate,
    paid_at: optDate,
    notes: opt(4000),
  })
  .refine((v) => v.status !== "payee" || !!v.paid_at, { error: "Indiquez la date de paiement.", path: ["paid_at"] });

export async function saveExpense(_: ActionResult<{ id: string }> | null, form: FormData): Promise<ActionResult<{ id: string }>> {
  const me = await requireRole(ACCESS.budget.edit);
  const parsed = expSchema.safeParse({
    label: str(form, "label"),
    amount: str(form, "amount"),
    status: str(form, "status") || "engagee",
    category_id: str(form, "category_id"),
    supplier_id: str(form, "supplier_id"),
    responsible_id: str(form, "responsible_id"),
    committed_at: str(form, "committed_at"),
    paid_at: str(form, "paid_at"),
    notes: str(form, "notes"),
  });
  if (!parsed.success) return zodError(parsed.error);
  const supabase = await createClient();
  const id = str(form, "id");
  if (id) {
    if (!z.uuid().safeParse(id).success) return { ok: false, error: "Dépense invalide." };
    const { error } = await supabase.from("expenses").update(parsed.data).eq("id", id);
    if (error) return { ok: false, error: dbError(error, "Enregistrement impossible.") };
    reval();
    return { ok: true, message: "Dépense mise à jour.", data: { id } };
  }
  const eid = await editionId();
  if (!eid) return { ok: false, error: "Aucune édition sélectionnée." };
  const { data, error } = await supabase.from("expenses").insert({ ...parsed.data, edition_id: eid, created_by: me.id }).select("id").single();
  if (error || !data) return { ok: false, error: dbError(error, "Ajout impossible (édition archivée ?).") };
  reval();
  return { ok: true, message: "Dépense enregistrée.", data: { id: data.id } };
}

export async function deleteExpense(id: string): Promise<ActionResult> {
  await requireRole(ACCESS.budget.edit);
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Dépense invalide." };
  const supabase = await createClient();
  const { data: files } = await supabase.from("expense_receipts").select("file_path").eq("expense_id", id);
  const { error, count } = await supabase.from("expenses").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: dbError(error, "Suppression impossible.") };
  if (files?.length) await supabase.storage.from("receipts").remove(files.map((f) => f.file_path));
  reval();
  return { ok: true, message: "Dépense supprimée." };
}
