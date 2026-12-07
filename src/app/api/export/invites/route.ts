import type { NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth/session";
import { ACCESS } from "@/lib/access";
import { getActiveEdition } from "@/lib/editions";
import { createClient } from "@/lib/supabase/server";
import { CSV_TYPE, XLSX_TYPE, fileResponse, slug, toCsv, toXlsx } from "@/lib/export";
import { guestFilters, guestQuery } from "@/features/guests/queries";
import type { Guest } from "@/features/guests/guest-form";
import { GUEST_COLUMNS } from "@/features/guests/columns";



export async function GET(request: NextRequest) {
  const me = await getCurrentProfile();
  if (!me?.is_active || !ACCESS.guests.view.includes(me.role)) return new Response("Accès refusé", { status: 403 });
  const edition = await getActiveEdition();
  if (!edition) return new Response("Aucune édition", { status: 404 });
  const sp = request.nextUrl.searchParams;
  const f = guestFilters((k) => sp.get(k)?.trim() ?? "");
  const supabase = await createClient();
  const { data } = await guestQuery(supabase, edition.id, f).order("last_name").order("first_name").limit(10000);
  const rows = (data ?? []) as unknown as Guest[];
  const name = `invites-${slug(edition.name)}`;
  if (sp.get("format") === "csv") return fileResponse(toCsv(rows, GUEST_COLUMNS), `${name}.csv`, CSV_TYPE);
  return fileResponse(await toXlsx([{ name: "Invités", rows, columns: GUEST_COLUMNS as never }]), `${name}.xlsx`, XLSX_TYPE);
}
