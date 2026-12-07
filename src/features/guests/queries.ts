import "server-only";
import { likeTerm } from "@/lib/context";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;
export type GuestFilters = { q: string; category: string; invitation: string; presence: string; country: string };

export function guestFilters(one: (k: string) => string): GuestFilters {
  return { q: one("q"), category: one("categorie"), invitation: one("invitation"), presence: one("presence"), country: one("pays") };
}

export function guestQuery(supabase: Client, editionId: string, f: GuestFilters, select = "*", count = false) {
  let q = supabase.from("guests").select(select, count ? { count: "exact" } : undefined).eq("edition_id", editionId);
  if (f.q) {
    const t = likeTerm(f.q);
    q = q.or(`last_name.ilike.${t},first_name.ilike.${t},organization.ilike.${t},email.ilike.${t},title_function.ilike.${t}`);
  }
  if (f.category) q = q.eq("category", f.category as never);
  if (f.invitation) q = q.eq("invitation_status", f.invitation as never);
  if (f.presence) q = q.eq("attendance", f.presence as never);
  if (f.country) q = q.eq("country", f.country);
  return q;
}
