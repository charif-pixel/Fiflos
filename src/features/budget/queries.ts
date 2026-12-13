import "server-only";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

export async function loadBudget(supabase: Client, editionId: string) {
  const [cats, exps, sups] = await Promise.all([
    supabase.from("budget_categories").select("*").eq("edition_id", editionId).order("name"),
    supabase
      .from("expenses")
      .select("*, budget_categories(name), suppliers(name), responsible:profiles!expenses_responsible_id_fkey(full_name, email), expense_receipts(count)")
      .eq("edition_id", editionId)
      .order("created_at", { ascending: false })
      .limit(5000),
    supabase.from("suppliers").select("*").eq("edition_id", editionId).order("name"),
  ]);
  return { categories: cats.data ?? [], expenses: exps.data ?? [], suppliers: sups.data ?? [] };
}

/** Engagé = engagée + en attente ; payé = payée ; les dépenses annulées sont exclues. */
export function summarize(categories: { id: string; name: string; planned_amount: number }[], expenses: { category_id: string | null; amount: number; status: string }[]) {
  const live = expenses.filter((e) => e.status !== "annulee");
  const sum = (l: typeof live) => l.reduce((a, e) => a + Number(e.amount), 0);
  const planned = categories.reduce((a, c) => a + Number(c.planned_amount), 0);
  const paid = sum(live.filter((e) => e.status === "payee"));
  const engaged = sum(live.filter((e) => e.status !== "payee"));
  const byCat = [...categories.map((c) => ({ id: c.id as string | null, name: c.name, planned: Number(c.planned_amount) })), { id: null, name: "Sans catégorie", planned: 0 }]
    .map((c) => {
      const l = live.filter((e) => e.category_id === c.id);
      const p = sum(l.filter((e) => e.status === "payee"));
      const g = sum(l.filter((e) => e.status !== "payee"));
      return { ...c, paid: p, engaged: g, spent: p + g, balance: c.planned - p - g, over: p + g > c.planned };
    })
    .filter((c) => c.id !== null || c.spent > 0);
  return { planned, paid, engaged, spent: paid + engaged, balance: planned - paid - engaged, byCat, overruns: byCat.filter((c) => c.over && c.spent > 0) };
}
