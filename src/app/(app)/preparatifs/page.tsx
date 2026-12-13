import type { Metadata } from "next";
import Link from "next/link";
import { AlarmClock, CalendarClock, CheckCircle2, Lock, Siren } from "lucide-react";
import { Badge, Card, CardHeader, EmptyState, cn } from "@/components/ui";
import { TabLinks } from "@/components/ui/filters";
import { ModulePage } from "@/components/layout/module";
import { ACCESS } from "@/lib/access";
import { pageContext, pageParams } from "@/lib/context";
import { PRIORITY } from "@/lib/labels";
import { daysUntil, displayName, formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { IncidentRow, ReportIncidentButton, type IncidentItem } from "@/features/incidents/ui";

export const metadata: Metadata = { title: "Préparatifs et urgences" };

export default async function PreparationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { me, edition, readOnly } = await pageContext(ACCESS.preparations.view);
  if (!edition) return <ModulePage title="Préparatifs et urgences" edition={null}>{null}</ModulePage>;
  const { one } = pageParams(await searchParams);
  const supabase = await createClient();
  const [tasksRes, incRes, peopleRes, comRes] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, title, status, priority, due_date, is_blocked, blocked_reason, assignee_id, commission_id, assignee:profiles!tasks_assignee_id_fkey(full_name, email), commissions(name, lead_id)")
      .eq("edition_id", edition.id)
      .limit(5000),
    supabase
      .from("incidents")
      .select("*, reporter:profiles!incidents_reported_by_fkey(full_name, email), assignee:profiles!incidents_assignee_id_fkey(full_name, email), commissions(name, lead_id)")
      .eq("edition_id", edition.id)
      .order("created_at", { ascending: false })
      .limit(300),
    supabase.from("profiles").select("id, full_name, email").eq("is_active", true).order("full_name"),
    supabase.from("commissions").select("id, name").eq("edition_id", edition.id).order("name"),
  ]);
  const tasks = (tasksRes.data ?? []).filter((t) => t.status !== "annule");
  const open = tasks.filter((t) => t.status !== "termine");
  const done = tasks.length - open.length;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const d = (t: { due_date: string | null }) => daysUntil(t.due_date);
  const overdue = open.filter((t) => d(t) !== null && d(t)! < 0).sort((a, b) => a.due_date!.localeCompare(b.due_date!));
  const urgent = open.filter((t) => !overdue.includes(t) && (t.priority === "urgente" || (d(t) !== null && d(t)! <= 2)));
  const upcoming = open.filter((t) => d(t) !== null && d(t)! >= 0 && d(t)! <= 7).sort((a, b) => a.due_date!.localeCompare(b.due_date!));
  const blocked = open.filter((t) => t.is_blocked);
  const isSupervisor = ACCESS.preparations.supervise.includes(me.role);
  const incidents: IncidentItem[] = (incRes.data ?? []).map((i) => ({
    id: i.id,
    title: i.title,
    description: i.description,
    severity: i.severity,
    status: i.status,
    created_at: i.created_at,
    resolved_at: i.resolved_at,
    resolution: i.resolution,
    reporter: i.reporter ? displayName(i.reporter) : "—",
    assignee: i.assignee ? displayName(i.assignee) : null,
    commission: i.commissions?.name ?? null,
    canHandle: !readOnly && (isSupervisor || i.assignee_id === me.id),
    canDelete: !readOnly && isSupervisor,
  }));
  const openIncidents = incidents.filter((i) => i.status !== "resolu");
  const tab = one("onglet");

  // Répartition par responsable
  const byPerson = new Map<string, { name: string; open: number; late: number; done: number }>();
  for (const t of tasks) {
    const key = t.assignee_id ?? "none";
    const row = byPerson.get(key) ?? { name: t.assignee ? displayName(t.assignee) : "Non attribuées", open: 0, late: 0, done: 0 };
    if (t.status === "termine") row.done++;
    else {
      row.open++;
      if (d(t) !== null && d(t)! < 0) row.late++;
    }
    byPerson.set(key, row);
  }
  const people = [...byPerson.values()].sort((a, b) => b.late - a.late || b.open - a.open);

  const taskList = ({ list, empty, showReason }: { list: typeof tasks; empty: string; showReason?: boolean }) =>
    list.length === 0 ? (
      <p className="p-5 text-[13.5px] text-muted">{empty}</p>
    ) : (
      <ul className="divide-y divide-line">
        {list.slice(0, 50).map((t) => {
          const dd = d(t);
          return (
            <li key={t.id} className="px-5 py-3 text-[13px]">
              <div className="flex items-center gap-3">
                <Link href={`/taches?tache=${t.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">
                  {t.title}
                </Link>
                {t.priority === "urgente" && <Badge tone={PRIORITY.urgente.tone}>Urgente</Badge>}
                <span className={cn("tabular whitespace-nowrap", dd !== null && dd < 0 ? "font-medium text-danger" : dd !== null && dd <= 2 ? "text-warning" : "text-muted")}>
                  {t.due_date ? (dd! < 0 ? `${-dd!} j de retard` : dd === 0 ? "Aujourd'hui" : formatDate(t.due_date, { day: "numeric", month: "short" })) : "—"}
                </span>
              </div>
              <p className="mt-0.5 text-[12px] text-muted">
                {t.assignee ? displayName(t.assignee) : "Non attribuée"}
                {t.commissions?.name && ` · ${t.commissions.name}`}
              </p>
              {showReason && t.blocked_reason && <p className="mt-1 text-[12.5px] text-danger">Blocage : {t.blocked_reason}</p>}
            </li>
          );
        })}
      </ul>
    );

  const kpi = [
    { label: "Avancement global", value: `${pct} %`, sub: `${done} / ${tasks.length} tâches terminées`, icon: CheckCircle2, tone: "text-success" },
    { label: "En retard", value: overdue.length, sub: "échéance dépassée", icon: AlarmClock, tone: overdue.length ? "text-danger" : "text-navy-900" },
    { label: "Bloquées", value: blocked.length, sub: "en attente de déblocage", icon: Lock, tone: blocked.length ? "text-warning" : "text-navy-900" },
    { label: "Urgences ouvertes", value: openIncidents.length, sub: `${incidents.filter((i) => i.severity === "critique" && i.status !== "resolu").length} critique(s)`, icon: Siren, tone: openIncidents.length ? "text-danger" : "text-navy-900" },
  ];

  return (
    <ModulePage
      title="Préparatifs et urgences"
      edition={edition}
      actions={!readOnly && <ReportIncidentButton people={(peopleRes.data ?? []).map((p) => ({ id: p.id, label: displayName(p) }))} commissions={(comRes.data ?? []).map((c) => ({ id: c.id, label: c.name }))} />}
    >
      {!isSupervisor && <p className="text-[13px] text-muted">Vue limitée aux tâches et urgences qui vous concernent.</p>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpi.map((k) => (
          <Card key={k.label} className="p-4">
            <div className="flex items-center justify-between text-[12.5px] text-muted">
              {k.label}
              <k.icon className="size-4" />
            </div>
            <div className={cn("tabular mt-1 text-[26px] font-semibold", k.tone)}>{k.value}</div>
            <div className="text-[12px] text-muted">{k.sub}</div>
            {k.label === "Avancement global" && (
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface">
                <div className="h-full bg-success" style={{ width: `${pct}%` }} />
              </div>
            )}
          </Card>
        ))}
      </div>
      <TabLinks
        param="onglet"
        tabs={[
          { value: "", label: "Points d'attention" },
          { value: "urgences", label: "Urgences", count: openIncidents.length },
          { value: "responsables", label: "Par responsable" },
        ]}
      />
      {tab === "urgences" ? (
        <Card>
          <CardHeader title="Urgences" description="Signalements en cours puis résolus" />
          {incidents.length === 0 ? (
            <EmptyState icon={<Siren />} title="Aucune urgence signalée" description="Utilisez « Signaler une urgence » pour alerter immédiatement un responsable et la direction." />
          ) : (
            <ul className="divide-y divide-line">
              {[...openIncidents, ...incidents.filter((i) => i.status === "resolu")].map((i) => (
                <IncidentRow key={i.id} i={i} />
              ))}
            </ul>
          )}
        </Card>
      ) : tab === "responsables" ? (
        <Card>
          <CardHeader title="Charge par responsable" />
          {people.length === 0 ? (
            <p className="p-5 text-[13.5px] text-muted">Aucune tâche.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-line bg-[#fafbfc] text-[11.5px] tracking-wide text-muted uppercase">
                    <th className="px-5 py-3 font-medium">Responsable</th>
                    <th className="px-5 py-3 text-right font-medium">Ouvertes</th>
                    <th className="px-5 py-3 text-right font-medium">En retard</th>
                    <th className="px-5 py-3 text-right font-medium">Terminées</th>
                    <th className="w-48 px-5 py-3 font-medium">Avancement</th>
                  </tr>
                </thead>
                <tbody>
                  {people.map((p) => {
                    const total = p.open + p.done;
                    const pc = total ? Math.round((p.done / total) * 100) : 0;
                    return (
                      <tr key={p.name} className="border-b border-[#f0f2f5] last:border-0">
                        <td className="px-5 py-2.5 font-medium">{p.name}</td>
                        <td className="tabular px-5 py-2.5 text-right">{p.open}</td>
                        <td className={cn("tabular px-5 py-2.5 text-right", p.late && "font-semibold text-danger")}>{p.late}</td>
                        <td className="tabular px-5 py-2.5 text-right">{p.done}</td>
                        <td className="px-5 py-2.5">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface">
                              <div className="h-full bg-success" style={{ width: `${pc}%` }} />
                            </div>
                            <span className="tabular w-10 text-right text-[12px] text-muted">{pc} %</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader title={<span className="text-danger">En retard ({overdue.length})</span>} />
            {taskList({ list: overdue, empty: "Aucune tâche en retard." })}
          </Card>
          <Card>
            <CardHeader title={`Urgentes ou dues sous 48 h (${urgent.length})`} />
            {taskList({ list: urgent, empty: "Rien d'urgent pour le moment." })}
          </Card>
          <Card>
            <CardHeader title={`Bloquées (${blocked.length})`} />
            {taskList({ list: blocked, empty: "Aucune tâche bloquée.", showReason: true })}
          </Card>
          <Card>
            <CardHeader title={<span className="inline-flex items-center gap-2"><CalendarClock className="size-4" /> 7 prochains jours ({upcoming.length})</span>} />
            {taskList({ list: upcoming, empty: "Aucune échéance dans les 7 prochains jours." })}
          </Card>
          {openIncidents.length > 0 && (
            <Card className="lg:col-span-2">
              <CardHeader title={`Urgences ouvertes (${openIncidents.length})`} />
              <ul className="divide-y divide-line">
                {openIncidents.slice(0, 5).map((i) => (
                  <IncidentRow key={i.id} i={i} />
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}
    </ModulePage>
  );
}
