"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProfile, requireRole } from "@/lib/auth/session";
import { ROLES } from "@/lib/auth/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { dbError, str, zodError, type ActionResult } from "@/lib/actions";

const roleSchema = z.enum(ROLES as [string, ...string[]], { error: "Rôle invalide." });
const nameSchema = z.string().min(2, { error: "Nom requis (2 caractères minimum)." }).max(120);
const optional = (max: number) => z.string().max(max).optional().transform((v) => (v ? v : null));

const createSchema = z.object({
  full_name: nameSchema,
  email: z.email({ error: "Adresse e-mail invalide." }),
  role: roleSchema,
  job_title: optional(120),
  phone: optional(40),
});

/** Mot de passe provisoire lisible (sans caractères ambigus). */
function temporaryPassword() {
  const letters = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
  const digits = "23456789";
  const all = letters + digits;
  let out = "";
  for (let i = 0; i < 12; i++) out += all[randomInt(all.length)];
  // garantit au moins une lettre et un chiffre
  return letters[randomInt(letters.length)] + out + digits[randomInt(digits.length)];
}

export async function createUser(_: ActionResult<{ email: string; password: string }> | null, form: FormData): Promise<ActionResult<{ email: string; password: string }>> {
  await requireRole(["admin"]);
  const parsed = createSchema.safeParse({
    full_name: str(form, "full_name"),
    email: str(form, "email").toLowerCase(),
    role: str(form, "role"),
    job_title: str(form, "job_title"),
    phone: str(form, "phone"),
  });
  if (!parsed.success) return zodError(parsed.error);
  const v = parsed.data;

  const admin = createAdminClient();
  const password = temporaryPassword();
  const { data, error } = await admin.auth.admin.createUser({
    email: v.email,
    password,
    email_confirm: true,
    user_metadata: { full_name: v.full_name },
    app_metadata: { role: v.role, must_change_password: true },
  });
  if (error || !data.user) {
    if (error?.code === "email_exists" || /already/i.test(error?.message ?? "")) {
      return { ok: false, error: "Un compte existe déjà avec cette adresse.", fieldErrors: { email: "Adresse déjà utilisée." } };
    }
    return { ok: false, error: "Impossible de créer le compte. Réessayez." };
  }
  // Le profil est créé par un trigger ; on y fixe explicitement le rôle et l'obligation de changer le mot de passe.
  const { error: profileErr } = await admin
    .from("profiles")
    .update({ role: v.role as (typeof ROLES)[number], must_change_password: true, full_name: v.full_name, job_title: v.job_title, phone: v.phone })
    .eq("id", data.user.id);
  if (profileErr) {
    await admin.auth.admin.deleteUser(data.user.id);
    return { ok: false, error: "Impossible d'enregistrer le profil du compte. Réessayez." };
  }
  revalidatePath("/parametres/utilisateurs");
  return { ok: true, message: "Compte créé.", data: { email: v.email, password } };
}

const updateSchema = z.object({
  id: z.uuid(),
  full_name: nameSchema,
  role: roleSchema,
  job_title: optional(120),
  phone: optional(40),
});

export async function updateUser(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const me = await requireRole(["admin"]);
  const parsed = updateSchema.safeParse({
    id: str(form, "id"),
    full_name: str(form, "full_name"),
    role: str(form, "role"),
    job_title: str(form, "job_title"),
    phone: str(form, "phone"),
  });
  if (!parsed.success) return zodError(parsed.error);
  const { id, ...values } = parsed.data;
  if (id === me.id && values.role !== "admin") {
    return { ok: false, error: "Vous ne pouvez pas retirer votre propre rôle d'administrateur." };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ ...values, role: values.role as (typeof ROLES)[number] })
    .eq("id", id);
  if (error) return { ok: false, error: dbError(error, "Impossible d'enregistrer les modifications.") };
  revalidatePath("/parametres", "layout");
  return { ok: true, message: "Utilisateur mis à jour." };
}

export async function setUserActive(id: string, active: boolean): Promise<ActionResult> {
  const me = await requireRole(["admin"]);
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Utilisateur invalide." };
  if (id === me.id) return { ok: false, error: "Vous ne pouvez pas désactiver votre propre compte." };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ is_active: active }).eq("id", id);
  if (error) return { ok: false, error: dbError(error, "Impossible de modifier le statut du compte.") };
  // Bloque aussi la connexion côté Auth (les sessions existantes ne pourront plus être renouvelées).
  const admin = createAdminClient();
  await admin.auth.admin.updateUserById(id, { ban_duration: active ? "none" : "876000h" });
  revalidatePath("/parametres/utilisateurs");
  return { ok: true, message: active ? "Compte réactivé." : "Compte désactivé." };
}

export async function resetUserPassword(id: string): Promise<ActionResult<{ email: string; password: string }>> {
  const me = await requireRole(["admin"]);
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Utilisateur invalide." };
  if (id === me.id) return { ok: false, error: "Modifiez votre propre mot de passe depuis « Mon compte »." };
  const admin = createAdminClient();
  const password = temporaryPassword();
  const { data, error } = await admin.auth.admin.updateUserById(id, { password });
  if (error || !data.user) return { ok: false, error: "Impossible de réinitialiser le mot de passe." };
  await admin.from("profiles").update({ must_change_password: true }).eq("id", id);
  return { ok: true, message: "Nouveau mot de passe provisoire généré.", data: { email: data.user.email ?? "", password } };
}

export async function deleteUser(id: string): Promise<ActionResult> {
  const me = await requireRole(["admin"]);
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Utilisateur invalide." };
  if (id === me.id) return { ok: false, error: "Vous ne pouvez pas supprimer votre propre compte." };
  const admin = createAdminClient();
  const { data: target } = await admin.from("profiles").select("role, is_active").eq("id", id).maybeSingle();
  if (target?.role === "admin" && target.is_active) {
    const { count } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin").eq("is_active", true);
    if ((count ?? 0) <= 1) return { ok: false, error: "Impossible : il doit rester au moins un administrateur actif." };
  }
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) return { ok: false, error: "Impossible de supprimer ce compte." };
  revalidatePath("/parametres/utilisateurs");
  return { ok: true, message: "Compte supprimé." };
}

const selfSchema = z.object({ full_name: nameSchema, job_title: optional(120), phone: optional(40) });

export async function updateMyProfile(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const me = await requireProfile();
  const parsed = selfSchema.safeParse({ full_name: str(form, "full_name"), job_title: str(form, "job_title"), phone: str(form, "phone") });
  if (!parsed.success) return zodError(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update(parsed.data).eq("id", me.id);
  if (error) return { ok: false, error: dbError(error, "Impossible d'enregistrer votre profil.") };
  revalidatePath("/", "layout");
  return { ok: true, message: "Profil enregistré." };
}

const changePwSchema = z
  .object({
    current: z.string().min(1, { error: "Mot de passe actuel requis." }),
    password: z
      .string()
      .min(10, { error: "10 caractères minimum." })
      .regex(/[a-zA-Z]/, { error: "Au moins une lettre." })
      .regex(/[0-9]/, { error: "Au moins un chiffre." }),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { error: "Les deux mots de passe ne correspondent pas.", path: ["confirm"] });

export async function changeMyPassword(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const me = await requireProfile();
  const parsed = changePwSchema.safeParse({
    current: String(form.get("current") ?? ""),
    password: String(form.get("password") ?? ""),
    confirm: String(form.get("confirm") ?? ""),
  });
  if (!parsed.success) return zodError(parsed.error);
  const supabase = await createClient();
  const { error: authErr } = await supabase.auth.signInWithPassword({ email: me.email, password: parsed.data.current });
  if (authErr) return { ok: false, error: "Mot de passe actuel incorrect.", fieldErrors: { current: "Mot de passe actuel incorrect." } };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") return { ok: false, error: "Le nouveau mot de passe doit être différent de l'ancien." };
    return { ok: false, error: "Impossible de modifier le mot de passe." };
  }
  return { ok: true, message: "Mot de passe modifié." };
}
