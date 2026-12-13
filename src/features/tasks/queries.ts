import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { likeTerm } from "@/lib/context";
import { daysUntil } from "@/lib/format";

type Client = Awaited<ReturnType<typeof createClient>>;

export type TaskFilters = { q: string; statut: string; priorite: string; commission: string; responsable: string; echeance: string; mes: boolean };

export function taskFilters(one: (k: string) => string): TaskFilters {
  return {
    q: one("q"),
    statut: one("statut"),
    priorite: one("priorite"),
    commission: one("commission"),
    responsable: one("responsable"),
    echeance: one("echeance"),
    mes: one("mes") === "1",
  };
}

export async function listTasks(supabase: Client, editionId: string, f: TaskFilters, meId: string) {
  let q = supabase
    .from("tasks")
    .select("*, assignee:profiles!tasks_assignee_id_fkey(id, full_name, email), commissions(id, name), task_comments(count), task_attachments(count)")
    .eq("edition_id", editionId);
  if (f.q) q = q.or(`title.ilike.${likeTerm(f.q)},description.ilike.${likeTerm(f.q)}`);
  if (f.statut === "bloquee") q = q.eq("is_blocked", true);
  else if (f.statut) q = q.eq("status", f.statut as never);
  if (f.priorite) q = q.eq("priority", f.priorite as never);
  if (f.commission === "aucune") q = q.is("commission_id", null);
  else if (f.commission) q = q.eq("commission_id", f.commission);
  if (f.responsable === "aucun") q = q.is("assignee_id", null);
  else if (f.responsable) q = q.eq("assignee_id", f.responsable);
  if (f.mes) q = q.eq("assignee_id", meId);
  const { data } = await q.order("position").order("created_at").limit(3000);
  let rows = data ?? [];
  if (f.echeance) {
    rows = rows.filter((t) => {
      const d = daysUntil(t.due_date);
      const open = t.status !== "termine" && t.status !== "annule";
      if (f.echeance === "retard") return open && d !== null && d < 0;
      if (f.echeance === "semaine") return open && d !== null && d >= 0 && d <= 7;
      if (f.echeance === "sans") return !t.due_date;
      return true;
    });
  }
  return rows;
}
export type TaskRow = Awaited<ReturnType<typeof listTasks>>[number];

export function isOverdue(t: { status: string; due_date: string | null }) {
  const d = daysUntil(t.due_date);
  return d !== null && d < 0 && t.status !== "termine" && t.status !== "annule";
}
