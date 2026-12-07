"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProfile } from "@/lib/auth/session";
import { EDITION_COOKIE } from "@/lib/editions";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/actions";

export async function selectEdition(id: string): Promise<ActionResult> {
  await requireProfile();
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Édition invalide." };
  const supabase = await createClient();
  const { data } = await supabase.from("editions").select("id, name").eq("id", id).maybeSingle();
  if (!data) return { ok: false, error: "Édition introuvable." };
  (await cookies()).set(EDITION_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
  return { ok: true, message: `Édition « ${data.name} » sélectionnée.` };
}
