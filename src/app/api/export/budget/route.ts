import { getCurrentProfile } from "@/lib/auth/session";
import { ACCESS } from "@/lib/access";
import { getActiveEdition } from "@/lib/editions";
import { createClient } from "@/lib/supabase/server";
import { XLSX_TYPE, fileResponse, slug, toXlsx } from "@/lib/export";
import { displayName } from "@/lib/format";
import { EXPENSE_STATUS } from "@/lib/labels";
import { loadBudget, summarize } from "@/features/budget/queries";

export async function GET() {
  const me = await getCurrentProfile();
  if (!me?.is_active || !ACCESS.budget.view.includes(me.role)) return new Response("Accès refusé", { status: 403 });
  const edition = await getActiveEdition();
  if (!edition) return new Response("Aucune édition", { status: 404 });
  const { categories, expenses, suppliers } = await loadBudget(await createClient(), edition.id);
  const sum = summarize(categories, expenses);
  type E = (typeof expenses)[number];
  type C = (typeof sum.byCat)[number];
  type S = (typeof suppliers)[number];
  const buf = await toXlsx([
    {
      name: "Synthèse",
      rows: sum.byCat,
      columns: [
        { header: "Catégorie", value: (c: C) => c.name, width: 30 },
        { header: "Prévu", value: (c: C) => c.planned },
        { header: "Engagé", value: (c: C) => c.engaged },
        { header: "Payé", value: (c: C) => c.paid },
        { header: "Solde", value: (c: C) => c.balance },
      ],
    },
    {
      name: "Dépenses",
      rows: expenses,
      columns: [
        { header: "Libellé", value: (e: E) => e.label, width: 36 },
        { header: "Montant", value: (e: E) => Number(e.amount) },
        { header: "Statut", value: (e: E) => EXPENSE_STATUS[e.status].label },
        { header: "Catégorie", value: (e: E) => e.budget_categories?.name },
        { header: "Fournisseur", value: (e: E) => e.suppliers?.name },
        { header: "Engagée le", value: (e: E) => e.committed_at },
        { header: "Payée le", value: (e: E) => e.paid_at },
        { header: "Responsable", value: (e: E) => (e.responsible ? displayName(e.responsible) : "") },
        { header: "Justificatifs", value: (e: E) => e.expense_receipts[0]?.count ?? 0 },
        { header: "Notes", value: (e: E) => e.notes, width: 40 },
      ],
    },
    {
      name: "Fournisseurs",
      rows: suppliers,
      columns: [
        { header: "Nom", value: (s: S) => s.name, width: 30 },
        { header: "Contact", value: (s: S) => s.contact_name },
        { header: "Téléphone", value: (s: S) => s.phone },
        { header: "E-mail", value: (s: S) => s.email },
        { header: "Notes", value: (s: S) => s.notes, width: 40 },
      ],
    },
  ] as never);
  return fileResponse(buf, `budget-${slug(edition.name)}.xlsx`, XLSX_TYPE);
}
