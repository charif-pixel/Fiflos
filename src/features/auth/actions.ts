"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { zodError, type ActionResult } from "@/lib/actions";
import { requireProfile } from "@/lib/auth/session";

const loginSchema = z.object({
  email: z.email({ error: "Adresse e-mail invalide." }),
  password: z.string().min(1, { error: "Mot de passe requis." }),
  next: z.string().optional(),
});

function safeNext(next: string | undefined) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/tableau-de-bord";
}

export async function signIn(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse({
    email: String(form.get("email") ?? "").trim().toLowerCase(),
    password: String(form.get("password") ?? ""),
    next: String(form.get("next") ?? ""),
  });
  if (!parsed.success) return zodError(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error || !data.user) {
    if (error?.code === "user_banned") return { ok: false, error: "Ce compte est désactivé. Contactez l'administrateur." };
    return { ok: false, error: "Adresse e-mail ou mot de passe incorrect." };
  }

  const { data: profile } = await supabase.from("profiles").select("is_active, must_change_password").eq("id", data.user.id).maybeSingle();
  if (!profile?.is_active) {
    await supabase.auth.signOut();
    return { ok: false, error: "Ce compte est désactivé. Contactez l'administrateur." };
  }
  redirect(profile.must_change_password ? "/nouveau-mot-de-passe" : safeNext(parsed.data.next));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/connexion");
}

export async function requestPasswordReset(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const parsed = z.email({ error: "Adresse e-mail invalide." }).safeParse(String(form.get("email") ?? "").trim().toLowerCase());
  if (!parsed.success) return { ok: false, error: "Adresse e-mail invalide.", fieldErrors: { email: "Adresse e-mail invalide." } };
  const origin = await appOrigin();
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data, { redirectTo: `${origin}/auth/confirm?next=/nouveau-mot-de-passe` });
  // Réponse identique que le compte existe ou non (évite de révéler les adresses enregistrées).
  return { ok: true, message: "Si un compte correspond à cette adresse, un e-mail de réinitialisation vient d'être envoyé." };
}

const passwordSchema = z
  .object({
    password: z
      .string()
      .min(10, { error: "10 caractères minimum." })
      .regex(/[a-zA-Z]/, { error: "Au moins une lettre." })
      .regex(/[0-9]/, { error: "Au moins un chiffre." }),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { error: "Les deux mots de passe ne correspondent pas.", path: ["confirm"] });

export async function setNewPassword(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const profile = await requireProfile();
  const parsed = passwordSchema.safeParse({ password: String(form.get("password") ?? ""), confirm: String(form.get("confirm") ?? "") });
  if (!parsed.success) return zodError(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") return { ok: false, error: "Le nouveau mot de passe doit être différent de l'ancien." };
    if (error.code === "weak_password") return { ok: false, error: "Mot de passe trop faible. Choisissez-en un plus long et plus varié." };
    return { ok: false, error: "Impossible de modifier le mot de passe. Réessayez." };
  }
  if (profile.must_change_password) {
    await supabase.from("profiles").update({ must_change_password: false }).eq("id", profile.id);
  }
  redirect("/tableau-de-bord?motdepasse=ok");
}

async function appOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return process.env.NEXT_PUBLIC_SITE_URL ?? `${proto}://${host}`;
}
