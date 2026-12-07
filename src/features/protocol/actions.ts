"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { ACCESS } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { dbError, str, zodError, type ActionResult } from "@/lib/actions";
import { fromLocalInput } from "@/lib/format";

const opt = (max: number) => z.string().max(max).optional().transform((v) => (v ? v : null));
const RECEPTION = ["prevu", "en_route", "accueilli", "installe", "parti"] as const;

const schema = z
  .object({
    official_title: opt(300),
    precedence_rank: z
      .string()
      .optional()
      .transform((v) => (v ? Number(v) : null))
      .refine((v) => v === null || (Number.isInteger(v) && v >= 0 && v <= 9999), { error: "Rang invalide." }),
    delegation_name: opt(200),
    arrival_at: z.string().optional().transform((v) => (v ? fromLocalInput(v) : null)),
    arrival_place: opt(200),
    departure_at: z.string().optional().transform((v) => (v ? fromLocalInput(v) : null)),
    transport_mode: opt(120),
    driver_name: opt(160),
    driver_phone: opt(60),
    vehicle: opt(120),
    accommodation: opt(200),
    room_details: opt(200),
    seating_zone: opt(120),
    seat_number: opt(40),
    special_instructions: opt(4000),
    reception_status: z.enum(RECEPTION),
  })
  .refine((v) => !v.arrival_at || !v.departure_at || v.departure_at >= v.arrival_at, { error: "Le départ doit suivre l'arrivée.", path: ["departure_at"] });

export async function saveProtocol(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireRole(ACCESS.protocol.edit);
  const guestId = str(form, "guest_id");
  if (!z.uuid().safeParse(guestId).success) return { ok: false, error: "Invité invalide." };
  const raw: Record<string, string> = {};
  for (const k of ["official_title", "precedence_rank", "delegation_name", "arrival_at", "arrival_place", "departure_at", "transport_mode", "driver_name", "driver_phone", "vehicle", "accommodation", "room_details", "seating_zone", "seat_number", "special_instructions", "reception_status"])
    raw[k] = str(form, k);
  const parsed = schema.safeParse({ ...raw, reception_status: raw.reception_status || "prevu" });
  if (!parsed.success) return zodError(parsed.error);
  const supabase = await createClient();
  const { data: guest } = await supabase.from("guests").select("edition_id").eq("id", guestId).maybeSingle();
  if (!guest) return { ok: false, error: "Invité introuvable." };
  const { error } = await supabase.from("protocol_profiles").upsert({ ...parsed.data, guest_id: guestId, edition_id: guest.edition_id }, { onConflict: "guest_id" });
  if (error) return { ok: false, error: dbError(error, "Impossible d'enregistrer la fiche protocolaire.") };
  revalidatePath("/protocole", "layout");
  return { ok: true, message: "Fiche protocolaire enregistrée." };
}

export async function setReception(guestId: string, status: string): Promise<ActionResult> {
  await requireRole(ACCESS.protocol.edit);
  const s = z.enum(RECEPTION).safeParse(status);
  if (!z.uuid().safeParse(guestId).success || !s.success) return { ok: false, error: "Valeur invalide." };
  const supabase = await createClient();
  const { data: guest } = await supabase.from("guests").select("edition_id").eq("id", guestId).maybeSingle();
  if (!guest) return { ok: false, error: "Invité introuvable." };
  const { error } = await supabase.from("protocol_profiles").upsert({ guest_id: guestId, edition_id: guest.edition_id, reception_status: s.data }, { onConflict: "guest_id" });
  if (error) return { ok: false, error: dbError(error, "Mise à jour impossible.") };
  revalidatePath("/protocole", "layout");
  return { ok: true, message: "Statut d'accueil mis à jour." };
}

const delegateSchema = z.object({
  full_name: z.string().min(1, { error: "Nom requis." }).max(160),
  title: opt(200),
  role: opt(120),
});

export async function addDelegate(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireRole(ACCESS.protocol.edit);
  const guestId = str(form, "guest_id");
  const parsed = delegateSchema.safeParse({ full_name: str(form, "full_name"), title: str(form, "title"), role: str(form, "role") });
  if (!parsed.success) return zodError(parsed.error);
  if (!z.uuid().safeParse(guestId).success) return { ok: false, error: "Invité invalide." };
  const supabase = await createClient();
  let { data: pp } = await supabase.from("protocol_profiles").select("id").eq("guest_id", guestId).maybeSingle();
  if (!pp) {
    const { data: guest } = await supabase.from("guests").select("edition_id").eq("id", guestId).maybeSingle();
    if (!guest) return { ok: false, error: "Invité introuvable." };
    const ins = await supabase.from("protocol_profiles").insert({ guest_id: guestId, edition_id: guest.edition_id }).select("id").single();
    if (ins.error) return { ok: false, error: dbError(ins.error, "Création de la fiche impossible.") };
    pp = ins.data;
  }
  const { error } = await supabase.from("delegation_members").insert({ ...parsed.data, protocol_profile_id: pp.id });
  if (error) return { ok: false, error: dbError(error, "Ajout impossible.") };
  revalidatePath(`/protocole/${guestId}`);
  return { ok: true, message: "Membre de délégation ajouté." };
}

export async function removeDelegate(id: string, guestId: string): Promise<ActionResult> {
  await requireRole(ACCESS.protocol.edit);
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Élément invalide." };
  const supabase = await createClient();
  const { error, count } = await supabase.from("delegation_members").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: "Suppression impossible." };
  revalidatePath(`/protocole/${guestId}`);
  return { ok: true, message: "Membre retiré." };
}
