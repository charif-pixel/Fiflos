import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ListChecks, Lock, MessageSquare, Paperclip } from "lucide-react";
import { Badge, Card, EmptyState, buttonClass, cn } from "@/components/ui";
import { FilterSelect, SearchBox, TabLinks } from "@/components/ui/filters";
import { ModulePage } from "@/components/layout/module";
import { ACCESS } from "@/lib/access";
import { pageContext, pageParams } from "@/lib/context";
import { PRIORITY, TASK_STATUS, TASK_STATUS_COLOR, options } from "@/lib/labels";
import { displayName } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { isOverdue, listTasks, taskFilters, type TaskRow } from "@/features/tasks/queries";
import { DueLabel, Kanban, NewTaskButton, StatusSelect, TaskDetail, TaskLink, type TaskLite } from "@/features/tasks/ui";

export const metadata: Metadata = { title: "Gestion des tâches" };

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

export default async function TasksPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { me, edition, readOnly } = await pageContext(ACCESS.tasks.view);
  if (!edition) return <ModulePage title="Gestion des tâches" edition={null}>{null}</ModulePage>;
  const sp = await searchParams;
  const { one } = pageParams(sp);
  const view = one("vue") || "tableau";
  const supabase = await createClient();
  const f = taskFilters(one);
  const [rows, commissionsRes, peopleRes] = await Promise.all([
    listTasks(supabase, edition.id, f, me.id),
    supabase.from("commissions").select("id, name, lead_id").eq("edition_id", edition.id).order("name"),
    supabase.from("profiles").select("id, full_name, email").eq("is_active", true).order("full_name"),
  ]);
  const commissions = commissionsRes.data ?? [];
  const people = (peopleRes.data ?? []).map((p) => ({ id: p.id, label: displayName(p) }));
  const isManagerRole = ACCESS.tasks.manage.includes(me.role);
  const led = new Set(commissions.filter((c) => c.lead_id === me.id).map((c) => c.id));
  const canManage = (t: { commission_id: string | null }) => isManagerRole || (!!t.commission_id && led.has(t.commission_id));
  const canCreate = !readOnly && (isManagerRole || led.size > 0);
  const formCommissions = commissions.filter((c) => isManagerRole || led.has(c.id)).map((c) => ({ id: c.id, label: c.name }));

  const lite = (t: TaskRow): TaskLite => ({
    id: t.id,
    title: t.title,
    description: t.description,
    assignee_id: t.assignee_id,
    commission_id: t.commission_id,
    due_date: t.due_date,
    priority: t.priority,
    status: t.status,
    is_blocked: t.is_blocked,
    blocked_reason: t.blocked_reason,
    assigneeName: t.assignee ? displayName(t.assignee) : null,
    commissionName: t.commissions?.name ?? null,
    comments: t.task_comments[0]?.count ?? 0,
    files: t.task_attachments[0]?.count ?? 0,
    canManage: canManage(t),
    isMine: t.assignee_id === me.id,
  });
  const tasks = rows.map(lite);

  // Détail (?tache=)
  const selectedId = one("tache");
  let detail: React.ReactNode = null;
  if (selectedId && /^[0-9a-f-]{36}$/.test(selectedId)) {
    const { data: t } = await supabase
      .from("tasks")
      .select(
        "*, assignee:profiles!tasks_assignee_id_fkey(id, full_name, email), creator:profiles!tasks_created_by_fkey(full_name, email), commissions(id, name), task_comments(id, body, created_at, author_id, profiles(full_name, email)), task_attachments(*), editions(status)",
      )
      .eq("id", selectedId)
      .maybeSingle();
    if (t) {
      const base = lite({ ...t, task_comments: [{ count: t.task_comments.length }], task_attachments: [{ count: t.task_attachments.length }] } as unknown as TaskRow);
      detail = (
        <TaskDetail
          key={t.id}
          task={{ ...base, created_at: t.created_at, completed_at: t.completed_at, creatorName: t.creator ? displayName(t.creator) : null }}
          comments={[...t.task_comments]
            .sort((a, b) => a.created_at.localeCompare(b.created_at))
            .map((c) => ({ id: c.id, body: c.body, created_at: c.created_at, author_id: c.author_id, author: c.profiles ? displayName(c.profiles) : "Compte supprimé" }))}
          files={[...t.task_attachments].sort((a, b) => b.created_at.localeCompare(a.created_at))}
          editionId={t.edition_id}
          meId={me.id}
          isAdmin={me.role === "admin"}
          readOnly={t.editions?.status === "archived"}
          people={people}
          commissions={commissions.filter((c) => isManagerRole || led.has(c.id) || c.id === t.commission_id).map((c) => ({ id: c.id, label: c.name }))}
          unrestricted={isManagerRole}
        />
      );
    }
  }

  const keep = (extra: Record<string, string>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === "string" && k !== "tache") p.set(k, v);
    for (const [k, v] of Object.entries(extra)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    return `/taches?${p}`;
  };

  const now = new Date();
  const month = /^\d{4}-\d{2}$/.test(one("mois")) ? one("mois") : now.toISOString().slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const shift = (d: number) => {
    const dt = new Date(Date.UTC(y, m - 1 + d, 1));
    return dt.toISOString().slice(0, 7);
  };

  const open = tasks.filter((t) => t.status !== "termine" && t.status !== "annule");

  return (
    <ModulePage
      title="Gestion des tâches"
      edition={edition}
      actions={canCreate && <NewTaskButton people={people} commissions={formCommissions} unrestricted={isManagerRole} />}
    >
      <TabLinks
        param="vue"
        tabs={[
          { value: "", label: "Tableau" },
          { value: "kanban", label: "Kanban" },
          { value: "calendrier", label: "Calendrier" },
          { value: "commissions", label: "Par commission" },
        ]}
      />
      <Card>
        <div className="flex flex-col gap-2 p-4 md:flex-row md:flex-wrap">
          <SearchBox placeholder="Rechercher une tâche…" className="md:w-72" />
          {view !== "kanban" && (
            <FilterSelect param="statut" label="Statut" allLabel="Tous statuts" options={[...options(TASK_STATUS), { value: "bloquee", label: "Bloquées" }]} />
          )}
          <FilterSelect param="priorite" label="Priorité" allLabel="Toutes priorités" options={options(PRIORITY)} />
          <FilterSelect param="commission" label="Commission" allLabel="Toutes commissions" options={[...commissions.map((c) => ({ value: c.id, label: c.name })), { value: "aucune", label: "Sans commission" }]} />
          <FilterSelect param="responsable" label="Responsable" allLabel="Tous responsables" options={[...people.map((p) => ({ value: p.id, label: p.label })), { value: "aucun", label: "Non attribuées" }]} />
          <FilterSelect
            param="echeance"
            label="Échéance"
            allLabel="Toutes échéances"
            options={[
              { value: "retard", label: "En retard" },
              { value: "semaine", label: "7 prochains jours" },
              { value: "sans", label: "Sans échéance" },
            ]}
          />
          <Link href={keep({ mes: f.mes ? "" : "1" })} className={buttonClass(f.mes ? "primary" : "secondary", "md")} aria-pressed={f.mes}>
            Mes tâches
          </Link>
        </div>
      </Card>

      {tasks.length === 0 && view !== "calendrier" ? (
        <Card>
          <EmptyState
            icon={<ListChecks />}
            title={Object.values(f).some(Boolean) ? "Aucune tâche pour ces filtres" : "Aucune tâche"}
            description={canCreate ? "Créez les tâches de préparation et attribuez-les aux membres des commissions." : "Les tâches qui vous sont attribuées apparaîtront ici."}
          />
        </Card>
      ) : view === "kanban" ? (
        <Kanban tasks={tasks} readOnly={readOnly} />
      ) : view === "calendrier" ? (
        <Card>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <Link href={keep({ mois: shift(-1) })} className={buttonClass("ghost", "sm")} aria-label="Mois précédent">
              <ChevronLeft />
            </Link>
            <h2 className="font-serif text-[22px] font-bold text-navy-900 capitalize">
              {MONTHS[m - 1]} {y}
            </h2>
            <Link href={keep({ mois: shift(1) })} className={buttonClass("ghost", "sm")} aria-label="Mois suivant">
              <ChevronRight />
            </Link>
          </div>
          <MonthGrid year={y} month={m} tasks={tasks} />
          {tasks.filter((t) => !t.due_date).length > 0 && (
            <p className="border-t border-line px-4 py-3 text-[12.5px] text-muted">{tasks.filter((t) => !t.due_date).length} tâche(s) sans échéance ne figurent pas au calendrier.</p>
          )}
        </Card>
      ) : view === "commissions" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {[...commissions.map((c) => ({ id: c.id as string | null, name: c.name })), { id: null, name: "Sans commission" }].map((c) => {
            const list = tasks.filter((t) => t.commission_id === c.id);
            if (!list.length) return null;
            const done = list.filter((t) => t.status === "termine").length;
            const active = list.filter((t) => t.status !== "annule").length;
            const pct = active ? Math.round((done / active) * 100) : 0;
            const late = list.filter(isOverdue).length;
            return (
              <Card key={c.id ?? "none"}>
                <div className="border-b border-line px-5 py-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-[15px] font-semibold">{c.name}</h2>
                    <span className="tabular text-[13px] text-muted">
                      {done}/{active} terminées{late ? ` · ` : ""}
                      {late > 0 && <b className="text-danger">{late} en retard</b>}
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Avancement ${c.name}`}>
                    <div className="h-full rounded-full bg-success" style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <ul className="divide-y divide-line">
                  {list.map((t) => (
                    <li key={t.id} className="flex items-center gap-3 px-5 py-2.5 text-[13px]">
                      <span className="size-2 shrink-0 rounded-full" style={{ background: TASK_STATUS_COLOR[t.status] }} title={TASK_STATUS[t.status].label} />
                      <TaskLink id={t.id} className={cn("min-w-0 flex-1 truncate hover:underline", t.status === "termine" && "text-muted line-through")}>
                        {t.title}
                      </TaskLink>
                      <span className="hidden truncate text-muted sm:inline">{t.assigneeName ?? "—"}</span>
                      <DueLabel date={t.due_date} status={t.status} />
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-line bg-[#fafbfc] text-[11.5px] tracking-wide text-muted uppercase">
                  <th className="px-4 py-3 font-medium">Tâche</th>
                  <th className="px-4 py-3 font-medium">Commission</th>
                  <th className="px-4 py-3 font-medium">Responsable</th>
                  <th className="px-4 py-3 font-medium">Échéance</th>
                  <th className="px-4 py-3 font-medium">Priorité</th>
                  <th className="px-4 py-3 font-medium">Statut</th>
                </tr>
              </thead>
              <tbody>
                {sortTable(tasks).map((t) => (
                  <tr key={t.id} className="border-b border-[#f0f2f5] last:border-0 hover:bg-surface">
                    <td className="max-w-md px-4 py-2.5">
                      <TaskLink id={t.id} className="font-medium hover:underline">
                        {t.title}
                      </TaskLink>
                      <span className="ml-2 inline-flex items-center gap-2 text-[12px] text-muted">
                        {t.is_blocked && <Lock className="size-3.5 text-danger" aria-label="Bloquée" />}
                        {t.comments > 0 && (
                          <span className="inline-flex items-center gap-0.5">
                            <MessageSquare className="size-3.5" />
                            {t.comments}
                          </span>
                        )}
                        {t.files > 0 && (
                          <span className="inline-flex items-center gap-0.5">
                            <Paperclip className="size-3.5" />
                            {t.files}
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-muted">{t.commissionName ?? "—"}</td>
                    <td className="px-4 py-2.5">{t.assigneeName ?? <span className="text-muted">Non attribuée</span>}</td>
                    <td className="px-4 py-2.5">
                      <DueLabel date={t.due_date} status={t.status} />
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={PRIORITY[t.priority].tone}>{PRIORITY[t.priority].label}</Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusSelect task={t} disabled={readOnly || !(t.canManage || t.isMine)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-line md:hidden">
            {sortTable(tasks).map((t) => (
              <li key={t.id} className="px-4 py-3">
                <TaskLink id={t.id} className="font-medium hover:underline">
                  {t.title}
                </TaskLink>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-muted">
                  <Badge tone={TASK_STATUS[t.status].tone}>{TASK_STATUS[t.status].label}</Badge>
                  {t.priority !== "normale" && <Badge tone={PRIORITY[t.priority].tone}>{PRIORITY[t.priority].label}</Badge>}
                  <span>{t.assigneeName ?? "Non attribuée"}</span>
                  <DueLabel date={t.due_date} status={t.status} />
                </div>
              </li>
            ))}
          </ul>
          <p className="border-t border-line px-4 py-3 text-[12.5px] text-muted">
            {tasks.length} tâche{tasks.length > 1 ? "s" : ""} · {open.length} ouverte{open.length > 1 ? "s" : ""} · {tasks.filter(isOverdue).length} en retard
          </p>
        </Card>
      )}
      {detail}
    </ModulePage>
  );
}

const PRIO_ORDER = { urgente: 0, haute: 1, normale: 2, basse: 3 } as const;
const STATUS_ORDER = { en_cours: 0, a_faire: 1, en_attente: 2, termine: 3, annule: 4 } as const;
function sortTable(tasks: TaskLite[]) {
  return [...tasks].sort(
    (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      Number(isOverdue(b)) - Number(isOverdue(a)) ||
      (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") ||
      PRIO_ORDER[a.priority] - PRIO_ORDER[b.priority],
  );
}

function MonthGrid({ year, month, tasks }: { year: number; month: number; tasks: TaskLite[] }) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells = Array.from({ length: Math.ceil((offset + days) / 7) * 7 }, (_, i) => i - offset + 1);
  const today = new Date().toISOString().slice(0, 10);
  const iso = (d: number) => `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[720px] grid-cols-7 text-[12px]">
        {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((d) => (
          <div key={d} className="border-b border-line bg-[#fafbfc] px-2 py-2 font-medium text-muted uppercase">
            {d}
          </div>
        ))}
        {cells.map((d, i) => {
          const inMonth = d >= 1 && d <= days;
          const list = inMonth ? tasks.filter((t) => t.due_date === iso(d)) : [];
          return (
            <div key={i} className={cn("min-h-28 border-r border-b border-line p-1.5 [&:nth-child(7n)]:border-r-0", !inMonth && "bg-surface/60")}>
              {inMonth && (
                <>
                  <div className={cn("tabular mb-1 inline-grid size-6 place-items-center rounded-full text-[12px]", iso(d) === today && "bg-navy-900 font-semibold text-white")}>{d}</div>
                  <ul className="flex flex-col gap-1">
                    {list.slice(0, 4).map((t) => (
                      <li key={t.id}>
                        <TaskLink
                          id={t.id}
                          className={cn("block truncate rounded px-1.5 py-0.5 text-[11.5px] hover:underline", isOverdue(t) ? "bg-danger-bg text-danger" : "bg-navy-50 text-navy-800", t.status === "termine" && "bg-success-bg text-success line-through")}
                        >
                          {t.title}
                        </TaskLink>
                      </li>
                    ))}
                    {list.length > 4 && <li className="px-1.5 text-[11px] text-muted">+{list.length - 4} autres</li>}
                  </ul>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
