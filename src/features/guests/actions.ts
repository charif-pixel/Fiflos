"use server";

import { revalidatePath } from "next/cache";
import ExcelJS from "exceljs";
import Papa from "papaparse";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { ACCESS } from "@/lib/access";
import { getActiveEdition } from "@/lib/editions";
import { createClient } from "@/lib/supabase/server";
import { dbError, str, zodError, type ActionResult } from "@/lib/actions";
import { guestSchema, headerKey, matchAttendance, matchCategory, matchInvitation, type GuestInput } from "./schema";
import { VIP_CATEGORIES } from "@/lib/labels";

function readGuest(form: FormData) {
  return {
    first_name: str(form, "first_name"),
    last_name: str(form, "last_name"),
    title_function: str(form, "title_function"),
    organization: str(form, "organization"),
    country: str(form, "country"),
    category: str(form, "category") || "participant",
    email: str(form, "email"),
    phone: str(form, "phone"),
    invitation_status: str(form, "invitation_status") || "a_inviter",
    attendance: str(form, "attendance") || "en_attente",
    is_vip: form.get("is_vip") === "on",
    notes: str(form, "notes"),
    photo_path: str(form, "photo_path"),
  };
}

export async function saveGuest(_: ActionResult<{ id: string }> | null, form: FormData): Promise<ActionResult<{ id: string }>> {
  const me = await requireRole(ACCESS.guests.edit);
  const parsed = guestSchema.safeParse(readGuest(form));
  if (!parsed.success) return zodError(parsed.error);
  const id = str(form, "id");
  const supabase = await createClient();
  if (id) {
    if (!z.uuid().safeParse(id).success) return { ok: false, error: "Invité invalide." };
    const { error } = await supabase.from("guests").update(parsed.data).eq("id", id);
    if (error) return { ok: false, error: dbError(error, "Impossible d'enregistrer la fiche.") };
    revalidatePath("/invites", "layout");
    revalidatePath("/protocole", "layout");
    return { ok: true, message: "Fiche mise à jour.", data: { id } };
  }
  const edition = await getActiveEdition();
  if (!edition) return { ok: false, error: "Aucune édition sélectionnée." };
  const { data, error } = await supabase
    .from("guests")
    .insert({ ...parsed.data, edition_id: edition.id, created_by: me.id })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: dbError(error, "Impossible d'ajouter l'invité (édition archivée ?).") };
  revalidatePath("/invites", "layout");
  return { ok: true, message: "Invité ajouté.", data: { id: data.id } };
}

export async function deleteGuest(id: string): Promise<ActionResult> {
  await requireRole(ACCESS.guests.remove);
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Invité invalide." };
  const supabase = await createClient();
  const { error, count } = await supabase.from("guests").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: dbError(error, "Suppression impossible.") };
  revalidatePath("/invites", "layout");
  return { ok: true, message: "Invité supprimé." };
}

export async function setGuestStatus(id: string, field: "attendance" | "invitation_status", value: string): Promise<ActionResult> {
  await requireRole(ACCESS.guests.edit);
  const schema = field === "attendance" ? guestSchema.shape.attendance : guestSchema.shape.invitation_status;
  const v = schema.safeParse(value);
  if (!z.uuid().safeParse(id).success || !v.success) return { ok: false, error: "Valeur invalide." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("guests")
    .update(field === "attendance" ? { attendance: v.data as GuestInput["attendance"] } : { invitation_status: v.data as GuestInput["invitation_status"] })
    .eq("id", id);
  if (error) return { ok: false, error: dbError(error, "Mise à jour impossible.") };
  revalidatePath("/invites", "layout");
  return { ok: true, message: "Statut mis à jour." };
}

const companionSchema = z.object({
  full_name: z.string().min(1, { error: "Nom requis." }).max(160),
  role: z.string().max(120).optional().transform((v) => (v ? v : null)),
  phone: z.string().max(60).optional().transform((v) => (v ? v : null)),
});

export async function addCompanion(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireRole(ACCESS.guests.edit);
  const guestId = str(form, "guest_id");
  const parsed = companionSchema.safeParse({ full_name: str(form, "full_name"), role: str(form, "role"), phone: str(form, "phone") });
  if (!parsed.success) return zodError(parsed.error);
  if (!z.uuid().safeParse(guestId).success) return { ok: false, error: "Invité invalide." };
  const supabase = await createClient();
  const { error } = await supabase.from("guest_companions").insert({ ...parsed.data, guest_id: guestId });
  if (error) return { ok: false, error: dbError(error, "Ajout impossible.") };
  revalidatePath(`/invites/${guestId}`);
  return { ok: true, message: "Accompagnateur ajouté." };
}

export async function deleteCompanion(id: string, guestId: string): Promise<ActionResult> {
  await requireRole(ACCESS.guests.edit);
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Élément invalide." };
  const supabase = await createClient();
  const { error, count } = await supabase.from("guest_companions").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: "Suppression impossible." };
  revalidatePath(`/invites/${guestId}`);
  return { ok: true, message: "Accompagnateur retiré." };
}

export type ImportReport = { imported: number; duplicates: number; errors: { line: number; message: string }[]; unknownColumns: string[] };

async function readRows(file: File): Promise<Record<string, string>[]> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".csv") || name.endsWith(".txt")) {
    const text = await file.text();
    const res = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ""), { header: true, skipEmptyLines: "greedy", delimitersToGuess: [";", ",", "\t"] });
    return res.data;
  }
  if (name.endsWith(".xlsx")) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(Buffer.from(await file.arrayBuffer()) as unknown as ArrayBuffer);
    const ws = wb.worksheets[0];
    if (!ws) return [];
    const headers: string[] = [];
    ws.getRow(1).eachCell({ includeEmpty: true }, (c, i) => (headers[i] = String(c.text ?? "").trim()));
    const rows: Record<string, string>[] = [];
    ws.eachRow((row, n) => {
      if (n === 1) return;
      const rec: Record<string, string> = {};
      row.eachCell({ includeEmpty: true }, (c, i) => {
        if (headers[i]) rec[headers[i]] = String(c.text ?? "").trim();
      });
      if (Object.values(rec).some(Boolean)) rows.push(rec);
    });
    return rows;
  }
  throw new Error("Format non pris en charge : utilisez un fichier .xlsx ou .csv.");
}

export async function importGuests(_: ActionResult<ImportReport> | null, form: FormData): Promise<ActionResult<ImportReport>> {
  const me = await requireRole(ACCESS.guests.edit);
  const edition = await getActiveEdition();
  if (!edition || edition.status === "archived") return { ok: false, error: "Aucune édition modifiable sélectionnée." };
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choisissez un fichier." };
  if (file.size > 5 * 1024 * 1024) return { ok: false, error: "Fichier trop volumineux (5 Mo maximum)." };

  let rows: Record<string, string>[];
  try {
    rows = await readRows(file);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Lecture du fichier impossible." };
  }
  if (rows.length === 0) return { ok: false, error: "Le fichier ne contient aucune ligne." };
  if (rows.length > 5000) return { ok: false, error: "5 000 lignes maximum par import." };

  const headers = Object.keys(rows[0]);
  const mapping = new Map(headers.map((h) => [h, headerKey(h)]));
  if (![...mapping.values()].includes("last_name")) return { ok: false, error: "Colonne « Nom » introuvable. Utilisez le modèle fourni." };
  const unknownColumns = headers.filter((h) => !mapping.get(h) && h.trim());

  const supabase = await createClient();
  const { data: existing } = await supabase.from("guests").select("email, first_name, last_name, organization").eq("edition_id", edition.id);
  const keyOf = (g: { email?: string | null; first_name?: string | null; last_name: string; organization?: string | null }) =>
    g.email ? `e:${g.email.toLowerCase()}` : `n:${(g.first_name ?? "").toLowerCase()}|${g.last_name.toLowerCase()}|${(g.organization ?? "").toLowerCase()}`;
  const seen = new Set((existing ?? []).map(keyOf));

  const report: ImportReport = { imported: 0, duplicates: 0, errors: [], unknownColumns };
  const toInsert: (GuestInput & { edition_id: string; created_by: string })[] = [];
  rows.forEach((raw, i) => {
    const rec: Record<string, string> = {};
    for (const [h, v] of Object.entries(raw)) {
      const k = mapping.get(h);
      if (k) rec[k] = (v ?? "").toString().trim();
    }
    const category = matchCategory(rec.category ?? "");
    const parsed = guestSchema.safeParse({
      first_name: rec.first_name ?? "",
      last_name: rec.last_name ?? "",
      title_function: rec.title_function,
      organization: rec.organization,
      country: rec.country,
      category,
      email: rec.email,
      phone: rec.phone,
      invitation_status: matchInvitation(rec.invitation_status ?? ""),
      attendance: matchAttendance(rec.attendance ?? ""),
      is_vip: VIP_CATEGORIES.includes(category),
      notes: rec.notes,
      photo_path: "",
    });
    if (!parsed.success) {
      report.errors.push({ line: i + 2, message: parsed.error.issues[0]?.message ?? "Ligne invalide." });
      return;
    }
    const k = keyOf(parsed.data);
    if (seen.has(k)) {
      report.duplicates++;
      return;
    }
    seen.add(k);
    toInsert.push({ ...parsed.data, edition_id: edition.id, created_by: me.id });
  });

  for (let i = 0; i < toInsert.length; i += 500) {
    const chunk = toInsert.slice(i, i + 500);
    const { error } = await supabase.from("guests").insert(chunk);
    if (error) return { ok: false, error: dbError(error, `Import interrompu après ${report.imported} invités.`) };
    report.imported += chunk.length;
  }
  revalidatePath("/invites", "layout");
  return { ok: true, message: `${report.imported} invité(s) importé(s).`, data: report };
}
