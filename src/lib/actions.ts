import type { z } from "zod";

export type ActionResult<T = undefined> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export function zodError(error: z.ZodError): { ok: false; error: string; fieldErrors: Record<string, string> } {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { ok: false, error: "Certains champs sont invalides.", fieldErrors };
}

/** Traduit les erreurs PostgreSQL / Supabase les plus courantes en messages lisibles. */
export function dbError(err: { code?: string; message?: string } | null | undefined, fallback = "Une erreur est survenue.") {
  if (!err) return fallback;
  if (err.code === "23505") return "Cet élément existe déjà.";
  if (err.code === "42501") return "Action non autorisée pour votre rôle.";
  if (err.code === "23503") return "Cet élément est encore utilisé ailleurs.";
  if (err.code === "P0001" && err.message) return err.message;
  return fallback;
}

export function str(form: FormData, key: string) {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
}
