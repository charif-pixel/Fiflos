import "server-only";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

export async function loadProgram(supabase: Client, editionId: string) {
  const { data } = await supabase
    .from("sessions")
    .select("*, rooms(id, name), session_speakers(speaker_id, role, speaking_order, speakers(id, full_name, title_function, institution))")
    .eq("edition_id", editionId)
    .order("starts_at")
    .order("position");
  return (data ?? []).map((s) => ({ ...s, session_speakers: [...s.session_speakers].sort((a, b) => a.speaking_order - b.speaking_order) }));
}
export type ProgramSession = Awaited<ReturnType<typeof loadProgram>>[number];

/** Regroupe par jour (GMT). */
export function byDay<T extends { starts_at: string }>(rows: T[]) {
  const map = new Map<string, T[]>();
  for (const r of rows) {
    const d = r.starts_at.slice(0, 10);
    map.set(d, [...(map.get(d) ?? []), r]);
  }
  return [...map.entries()];
}
