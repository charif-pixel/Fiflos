"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { EDITION_COOKIE } from "@/lib/editions";
import { dbError, str, zodError, type ActionResult } from "@/lib/actions";

const opt = (max: number) => z.string().max(max).optional().transform((v) => (v ? v : null));
const date = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), { error: "Date invalide." });

const editionSchema = z
  .object({
    name: z.string().min(2, { error: "Nom requis." }).max(120),
    year: z.coerce.number({ error: "Année invalide." }).int().min(2000, { error: "Année invalide." }).max(2100, { error: "Année invalide." }),
    theme: opt(300),
    city: opt(120),
    country: opt(120),
    venue: opt(200),
    start_date: date,
    end_date: date,
    status: z.enum(["preparation", "active", "archived"], { error: "Statut invalide." }),
    is_current: z.boolean(),
  })
  .refine((v) => !v.start_date || !v.end_date || v.end_date >= v.start_date, {
    error: "La date de fin doit suivre la date de début.",
    path: ["end_date"],
  });

function readForm(form: FormData) {
  return {
    name: str(form, "name"),
    year: str(form, "year"),
    theme: str(form, "theme"),
    city: str(form, "city"),
    country: str(form, "country"),
    venue: str(form, "venue"),
    start_date: str(form, "start_date"),
    end_date: str(form, "end_date"),
    status: str(form, "status") || "preparation",
    is_current: form.get("is_current") === "on",
  };
}

export async function createEdition(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const me = await requireRole(["admin"]);
  const parsed = editionSchema.safeParse(readForm(form));
  if (!parsed.success) return zodError(parsed.error);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("editions")
    .insert({ ...parsed.data, created_by: me.id })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: dbError(error, "Impossible de créer l'édition.") };

  if (form.get("default_commissions") === "on") {
    const { data: setting } = await supabase.from("app_settings").select("value").eq("key", "default_commissions").maybeSingle();
    const names = Array.isArray(setting?.value) ? (setting.value as unknown[]).filter((n): n is string => typeof n === "string") : [];
    if (names.length) {
      await supabase.from("commissions").insert(names.map((name) => ({ name, edition_id: data.id, created_by: me.id })));
    }
  }
  // l'auteur travaille ensuite sur l'édition qu'il vient de créer
  {
    (await cookies()).set(EDITION_COOKIE, data.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 31536000 });
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Édition créée." };
}

export async function updateEdition(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireRole(["admin"]);
  const id = str(form, "id");
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Édition invalide." };
  const parsed = editionSchema.safeParse(readForm(form));
  if (!parsed.success) return zodError(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.from("editions").update(parsed.data).eq("id", id);
  if (error) return { ok: false, error: dbError(error, "Impossible d'enregistrer l'édition.") };
  revalidatePath("/", "layout");
  return { ok: true, message: "Édition mise à jour." };
}

export async function setEditionStatus(id: string, status: "preparation" | "active" | "archived"): Promise<ActionResult> {
  await requireRole(["admin"]);
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Édition invalide." };
  const supabase = await createClient();
  const { error } = await supabase.from("editions").update({ status }).eq("id", id);
  if (error) return { ok: false, error: dbError(error, "Impossible de modifier le statut.") };
  revalidatePath("/", "layout");
  return { ok: true, message: status === "archived" ? "Édition archivée : elle est désormais en lecture seule." : "Statut mis à jour." };
}

export async function deleteEdition(id: string): Promise<ActionResult> {
  await requireRole(["admin"]);
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Édition invalide." };
  const supabase = await createClient();
  const files = await editionFiles(id);
  const { error, count } = await supabase.from("editions").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: dbError(error, "Impossible de supprimer l'édition.") };
  // Fichiers stockés de l'édition (chemins préfixés par son identifiant) : suppression côté serveur.
  const admin = createAdminClient();
  for (const [bucket, paths] of Object.entries(files)) {
    for (let i = 0; i < paths.length; i += 500) await admin.storage.from(bucket).remove(paths.slice(i, i + 500));
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Édition et fichiers associés supprimés." };
}

/** Liste les fichiers stockés rattachés à une édition (tous compartiments). */
async function editionFiles(editionId: string) {
  const admin = createAdminClient();
  const out: Record<string, string[]> = { photos: [], attachments: [], media: [], documents: [], receipts: [] };
  for (const bucket of Object.keys(out)) {
    const walk = async (prefix: string, depth: number): Promise<void> => {
      if (depth > 4) return;
      const { data } = await admin.storage.from(bucket).list(prefix, { limit: 1000 });
      for (const item of data ?? []) {
        const path = `${prefix}/${item.name}`;
        if (item.id) out[bucket].push(path);
        else await walk(path, depth + 1);
      }
    };
    await walk(editionId, 0);
  }
  return out;
}
