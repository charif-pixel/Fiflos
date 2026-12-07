import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { VIP_CATEGORIES } from "@/lib/labels";
import type { Database } from "@/types/database";

type PP = Database["public"]["Tables"]["protocol_profiles"]["Row"];

type Client = Awaited<ReturnType<typeof createClient>>;

/** Personnalités : invités marqués « personnalité » ou de catégorie officielle. */
export async function listPersonalities(supabase: Client, editionId: string, q = "", reception = "") {
  const { data } = await supabase
    .from("guests")
    .select("id, first_name, last_name, title_function, organization, country, category, attendance, protocol_profiles(*)")
    .eq("edition_id", editionId)
    .or(`is_vip.eq.true,category.in.(${VIP_CATEGORIES.join(",")})`)
    .limit(2000);
  let rows = (data ?? []).map((g) => ({ ...g, pp: (Array.isArray(g.protocol_profiles) ? g.protocol_profiles[0] ?? null : g.protocol_profiles) as PP | null }));
  if (q) {
    const t = q.toLowerCase();
    rows = rows.filter((r) =>
      [r.first_name, r.last_name, r.organization, r.pp?.delegation_name, r.pp?.official_title].some((v) => (v ?? "").toLowerCase().includes(t)),
    );
  }
  if (reception) rows = rows.filter((r) => (r.pp?.reception_status ?? "prevu") === reception);
  rows.sort((a, b) => (a.pp?.precedence_rank ?? 99999) - (b.pp?.precedence_rank ?? 99999) || a.last_name.localeCompare(b.last_name, "fr"));
  return rows;
}
