import { z } from "zod";

/** Texte facultatif : chaîne vide → null. */
export const opt = (max: number) => z.string().max(max, { error: `${max} caractères maximum.` }).optional().transform((v) => (v ? v : null));
export const optEmail = z
  .string()
  .max(200)
  .optional()
  .transform((v) => (v ? v.toLowerCase() : null))
  .refine((v) => v === null || z.email().safeParse(v).success, { error: "Adresse e-mail invalide." });
export const optUuid = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || z.uuid().safeParse(v).success, { error: "Sélection invalide." });
export const optDate = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), { error: "Date invalide." });
export const optInt = (min = 0, max = 1_000_000) =>
  z
    .string()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .refine((v) => v === null || (Number.isInteger(v) && v >= min && v <= max), { error: "Nombre invalide." });
/** Montant saisi « 1 250 000 » ou « 1250000,50 ». */
export const amount = z
  .string()
  .transform((v) => Number(v.replace(/[\s  ]/g, "").replace(",", ".")))
  .refine((v) => Number.isFinite(v) && v >= 0 && v < 1e14, { error: "Montant invalide." });
export const uuid = z.uuid({ error: "Identifiant invalide." });
