import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, Download, Paperclip, Wallet } from "lucide-react";
import { Badge, Card, CardHeader, EmptyState, buttonClass, cn } from "@/components/ui";
import { FilterSelect, SearchBox, TabLinks } from "@/components/ui/filters";
import { ModulePage } from "@/components/layout/module";
import { ACCESS } from "@/lib/access";
import { pageContext, pageParams } from "@/lib/context";
import { EXPENSE_STATUS, options } from "@/lib/labels";
import { displayName, formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { loadBudget, summarize } from "@/features/budget/queries";
import { BudgetChart } from "@/features/budget/chart";
import { CategoryManager, ExpenseModal, NewExpenseButton, SupplierActions } from "@/features/budget/ui";
import { AttachmentList } from "@/features/attachments/card";

export const metadata: Metadata = { title: "Budget et dépenses" };

const TABLE_LABEL: Record<string, string> = { expenses: "Dépense", budget_categories: "Catégorie", suppliers: "Fournisseur" };
const ACTION_LABEL: Record<string, string> = { insert: "créée", update: "modifiée", delete: "supprimée" };

export default async function BudgetPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { me, edition, readOnly } = await pageContext(ACCESS.budget.view);
  if (!edition) return <ModulePage title="Budget et dépenses" edition={null}>{null}</ModulePage>;
  const { one } = pageParams(await searchParams);
  const tab = one("onglet");
  const supabase = await createClient();
  const canEdit = !readOnly && ACCESS.budget.edit.includes(me.role);
  const [{ categories, expenses, suppliers }, peopleRes] = await Promise.all([
    loadBudget(supabase, edition.id),
    supabase.from("profiles").select("id, full_name, email").eq("is_active", true).order("full_name"),
  ]);
  const cur = edition.currency;
  const money = (n: number) => formatMoney(n, cur);
  const sum = summarize(categories, expenses);
  const catOpts = categories.map((c) => ({ id: c.id, label: c.name }));
  const supOpts = suppliers.map((s) => ({ id: s.id, label: s.name }));
  const people = (peopleRes.data ?? []).map((p) => ({ id: p.id, label: displayName(p) }));
  const formProps = { categories: catOpts, suppliers: supOpts, people };

  let list = expenses;
  const q = one("q").toLowerCase();
  if (q) list = list.filter((e) => [e.label, e.notes, e.suppliers?.name].some((v) => (v ?? "").toLowerCase().includes(q)));
  if (one("statut")) list = list.filter((e) => e.status === one("statut"));
  if (one("categorie")) list = list.filter((e) => (one("categorie") === "aucune" ? !e.category_id : e.category_id === one("categorie")));
  if (one("fournisseur")) list = list.filter((e) => e.supplier_id === one("fournisseur"));

  // Détail d'une dépense
  let modal: React.ReactNode = null;
  const sel = one("depense");
  if (/^[0-9a-f-]{36}$/.test(sel)) {
    const { data: e } = await supabase.from("expenses").select("*, budget_categories(name), suppliers(name), responsible:profiles!expenses_responsible_id_fkey(full_name, email), expense_receipts(*)").eq("id", sel).maybeSingle();
    if (e)
      modal = (
        <ExpenseModal
          key={e.id}
          title={e.label}
          canEdit={canEdit}
          expense={{ id: e.id, label: e.label, amount: Number(e.amount), status: e.status, category_id: e.category_id, supplier_id: e.supplier_id, responsible_id: e.responsible_id, committed_at: e.committed_at, paid_at: e.paid_at, notes: e.notes }}
          {...formProps}
        >
          <dl className="grid grid-cols-2 gap-3 rounded-lg bg-surface p-3 text-[13.5px] sm:grid-cols-3">
            <div><dt className="text-[12px] text-muted">Montant</dt><dd className="tabular font-semibold">{money(Number(e.amount))}</dd></div>
            <div><dt className="text-[12px] text-muted">Statut</dt><dd><Badge tone={EXPENSE_STATUS[e.status].tone}>{EXPENSE_STATUS[e.status].label}</Badge></dd></div>
            <div><dt className="text-[12px] text-muted">Catégorie</dt><dd className="font-medium">{e.budget_categories?.name ?? "—"}</dd></div>
            <div><dt className="text-[12px] text-muted">Fournisseur</dt><dd className="font-medium">{e.suppliers?.name ?? "—"}</dd></div>
            <div><dt className="text-[12px] text-muted">Engagée le</dt><dd>{formatDate(e.committed_at)}</dd></div>
            <div><dt className="text-[12px] text-muted">Payée le</dt><dd>{formatDate(e.paid_at)}</dd></div>
            <div className="col-span-2 sm:col-span-3"><dt className="text-[12px] text-muted">Responsable</dt><dd>{e.responsible ? displayName(e.responsible) : "—"}</dd></div>
          </dl>
          {e.notes && <p className="text-[13.5px] whitespace-pre-line text-[#344054]">{e.notes}</p>}
          <div>
            <p className="text-[12px] font-semibold tracking-wide text-muted uppercase">Justificatifs ({e.expense_receipts.length})</p>
            <AttachmentList kind="expense" parentId={e.id} editionId={e.edition_id} items={e.expense_receipts} canAdd={canEdit} canRemoveAll={canEdit} meId={me.id} maxMb={20} accept="application/pdf,image/*" />
          </div>
        </ExpenseModal>
      );
  }

  const history =
    tab === "historique"
      ? (
          await supabase
            .from("audit_log")
            .select("id, table_name, action, old_data, new_data, created_at, actor_id")
            .in("table_name", ["expenses", "budget_categories", "suppliers"])
            .order("created_at", { ascending: false })
            .limit(400)
        ).data?.filter((h) => ((h.new_data ?? h.old_data) as { edition_id?: string } | null)?.edition_id === edition.id) ?? []
      : [];
  const actorNames = new Map((peopleRes.data ?? []).map((p) => [p.id, displayName(p)]));

  const kpis = [
    { label: "Budget prévu", value: money(sum.planned) },
    { label: "Engagé (non payé)", value: money(sum.engaged) },
    { label: "Payé", value: money(sum.paid) },
    { label: "Solde disponible", value: money(sum.balance), tone: sum.balance < 0 ? "text-danger" : "text-success" },
  ];

  return (
    <ModulePage
      title="Budget et dépenses"
      edition={edition}
      actions={
        <>
          <a href="/api/export/budget" className={buttonClass("secondary")}>
            <Download /> Exporter (Excel)
          </a>
          {canEdit && <NewExpenseButton {...formProps} />}
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label} className="p-4">
            <div className="text-[12.5px] text-muted">{k.label}</div>
            <div className={cn("tabular mt-1 text-[20px] font-semibold text-navy-900 md:text-[22px]", k.tone)}>{k.value}</div>
          </Card>
        ))}
      </div>
      {sum.overruns.length > 0 && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-danger/20 bg-danger-bg px-4 py-3 text-[13.5px] text-danger">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>
            <b>Dépassement :</b> {sum.overruns.map((c) => `${c.name} (+${money(c.spent - c.planned)})`).join(", ")}
          </span>
        </div>
      )}
      <TabLinks
        param="onglet"
        tabs={[
          { value: "", label: "Synthèse" },
          { value: "depenses", label: "Dépenses", count: expenses.length },
          { value: "categories", label: "Catégories", count: categories.length },
          { value: "fournisseurs", label: "Fournisseurs", count: suppliers.length },
          { value: "historique", label: "Historique" },
        ]}
      />

      {tab === "depenses" ? (
        <Card>
          <div className="flex flex-col gap-2 border-b border-line p-4 md:flex-row md:flex-wrap">
            <SearchBox placeholder="Libellé, fournisseur…" className="md:w-72" />
            <FilterSelect param="statut" label="Statut" allLabel="Tous statuts" options={options(EXPENSE_STATUS)} />
            <FilterSelect param="categorie" label="Catégorie" allLabel="Toutes catégories" options={[...catOpts.map((c) => ({ value: c.id, label: c.label })), { value: "aucune", label: "Sans catégorie" }]} />
            {supOpts.length > 0 && <FilterSelect param="fournisseur" label="Fournisseur" allLabel="Tous fournisseurs" options={supOpts.map((c) => ({ value: c.id, label: c.label }))} />}
          </div>
          {list.length === 0 ? (
            <EmptyState icon={<Wallet />} title={expenses.length ? "Aucun résultat" : "Aucune dépense"} description={expenses.length ? "Modifiez la recherche ou les filtres." : "Enregistrez les dépenses engagées et payées, avec leurs justificatifs."} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-line bg-[#fafbfc] text-[11.5px] tracking-wide text-muted uppercase">
                    <th className="px-4 py-3 font-medium">Libellé</th>
                    <th className="px-4 py-3 font-medium">Catégorie</th>
                    <th className="px-4 py-3 font-medium">Fournisseur</th>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Statut</th>
                    <th className="px-4 py-3 text-right font-medium">Montant</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((e) => (
                    <tr key={e.id} className="border-b border-[#f0f2f5] last:border-0 hover:bg-surface">
                      <td className="px-4 py-2.5">
                        <Link href={`/budget?onglet=depenses&depense=${e.id}`} scroll={false} className="font-medium hover:underline">
                          {e.label}
                        </Link>
                        {(e.expense_receipts[0]?.count ?? 0) > 0 && (
                          <span className="ml-2 inline-flex items-center gap-0.5 text-[12px] text-muted">
                            <Paperclip className="size-3.5" />
                            {e.expense_receipts[0].count}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-muted">{e.budget_categories?.name ?? "—"}</td>
                      <td className="px-4 py-2.5 text-muted">{e.suppliers?.name ?? "—"}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap">{formatDate(e.paid_at ?? e.committed_at, { day: "numeric", month: "short", year: "numeric" })}</td>
                      <td className="px-4 py-2.5">
                        <Badge tone={EXPENSE_STATUS[e.status].tone}>{EXPENSE_STATUS[e.status].label}</Badge>
                      </td>
                      <td className={cn("tabular px-4 py-2.5 text-right font-medium", e.status === "annulee" && "text-muted line-through")}>{money(Number(e.amount))}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-line bg-[#fafbfc]">
                    <td colSpan={5} className="px-4 py-2.5 text-[12.5px] text-muted">
                      {list.length} dépense{list.length > 1 ? "s" : ""} (hors annulées)
                    </td>
                    <td className="tabular px-4 py-2.5 text-right font-semibold">{money(list.filter((e) => e.status !== "annulee").reduce((a, e) => a + Number(e.amount), 0))}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </Card>
      ) : tab === "categories" ? (
        <Card>
          <CardHeader title="Catégories budgétaires" description="Montant prévu par poste" />
          {categories.length === 0 && <p className="px-5 pt-4 text-[13.5px] text-muted">Aucune catégorie. Ajoutez les postes du budget (restauration, logistique, communication…).</p>}
          <CategoryManager
            canEdit={canEdit}
            categories={categories.map((c) => {
              const s = sum.byCat.find((x) => x.id === c.id);
              return { id: c.id, name: c.name, planned_amount: Number(c.planned_amount), plannedLabel: money(Number(c.planned_amount)), spentLabel: money(s?.spent ?? 0), over: !!s?.over };
            })}
          />
        </Card>
      ) : tab === "fournisseurs" ? (
        <Card>
          <CardHeader title="Fournisseurs et prestataires" actions={<SupplierActions canEdit={canEdit} />} />
          {suppliers.length === 0 ? (
            <p className="p-5 text-[13.5px] text-muted">Aucun fournisseur enregistré.</p>
          ) : (
            <ul className="divide-y divide-line">
              {suppliers.map((s) => {
                const total = expenses.filter((e) => e.supplier_id === s.id && e.status !== "annulee").reduce((a, e) => a + Number(e.amount), 0);
                return (
                  <li key={s.id} className="flex items-start gap-3 px-5 py-3 text-[13.5px]">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{s.name}</p>
                      <p className="text-[12.5px] text-muted">{[s.contact_name, s.phone, s.email].filter(Boolean).join(" · ") || "—"}</p>
                      {s.notes && <p className="mt-0.5 text-[12.5px] text-[#344054]">{s.notes}</p>}
                    </div>
                    <span className="tabular text-[13px] whitespace-nowrap">{money(total)}</span>
                    <SupplierActions sup={s} canEdit={canEdit} />
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      ) : tab === "historique" ? (
        <Card>
          <CardHeader title="Historique des modifications" description="Journal automatique des opérations budgétaires" />
          {history.length === 0 ? (
            <p className="p-5 text-[13.5px] text-muted">Aucune opération enregistrée.</p>
          ) : (
            <ul className="divide-y divide-line">
              {history.map((h) => {
                const d = (h.new_data ?? h.old_data) as { label?: string; name?: string; amount?: number; status?: string; planned_amount?: number };
                const o = h.old_data as { amount?: number; status?: string; planned_amount?: number } | null;
                const changes: string[] = [];
                if (h.action === "update" && o) {
                  if (o.amount !== undefined && Number(o.amount) !== Number(d.amount)) changes.push(`montant ${money(Number(o.amount))} → ${money(Number(d.amount))}`);
                  if (o.status && o.status !== d.status) changes.push(`statut ${EXPENSE_STATUS[o.status as keyof typeof EXPENSE_STATUS]?.label ?? o.status} → ${EXPENSE_STATUS[d.status as keyof typeof EXPENSE_STATUS]?.label ?? d.status}`);
                  if (o.planned_amount !== undefined && Number(o.planned_amount) !== Number(d.planned_amount)) changes.push(`prévu ${money(Number(o.planned_amount))} → ${money(Number(d.planned_amount))}`);
                }
                return (
                  <li key={h.id} className="px-5 py-2.5 text-[13px]">
                    <span className="font-medium">
                      {TABLE_LABEL[h.table_name] ?? h.table_name} « {d.label ?? d.name ?? "—"} » {ACTION_LABEL[h.action] ?? h.action}
                    </span>
                    {h.action === "insert" && d.amount !== undefined && <span className="text-muted"> · {money(Number(d.amount))}</span>}
                    {changes.length > 0 && <span className="text-muted"> · {changes.join(" ; ")}</span>}
                    <span className="block text-[12px] text-muted">
                      {formatDateTime(h.created_at)} · {(h.actor_id && actorNames.get(h.actor_id)) || "Système"}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      ) : (
        <div className="grid gap-5 xl:grid-cols-5">
          <Card className="xl:col-span-3">
            <CardHeader title="Prévu et dépensé par catégorie" />
            <div className="p-4">
              {sum.byCat.length === 0 ? <p className="p-2 text-[13.5px] text-muted">Créez des catégories budgétaires pour voir la répartition.</p> : <BudgetChart data={sum.byCat.map((c) => ({ name: c.name, planned: c.planned, spent: c.spent }))} />}
            </div>
          </Card>
          <Card className="xl:col-span-2">
            <CardHeader title="Détail par catégorie" />
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-line bg-[#fafbfc] text-[11.5px] tracking-wide text-muted uppercase">
                    <th className="px-4 py-2.5 font-medium">Catégorie</th>
                    <th className="px-4 py-2.5 text-right font-medium">Prévu</th>
                    <th className="px-4 py-2.5 text-right font-medium">Dépensé</th>
                    <th className="px-4 py-2.5 text-right font-medium">Solde</th>
                  </tr>
                </thead>
                <tbody>
                  {sum.byCat.map((c) => (
                    <tr key={c.id ?? "none"} className="border-b border-[#f0f2f5] last:border-0">
                      <td className="px-4 py-2.5 font-medium">{c.name}</td>
                      <td className="tabular px-4 py-2.5 text-right">{money(c.planned)}</td>
                      <td className="tabular px-4 py-2.5 text-right">{money(c.spent)}</td>
                      <td className={cn("tabular px-4 py-2.5 text-right", c.balance < 0 && "font-semibold text-danger")}>{money(c.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
      {modal}
    </ModulePage>
  );
}
