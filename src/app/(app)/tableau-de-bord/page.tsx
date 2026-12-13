import type { Metadata } from "next";
import Link from "next/link";
import { AlarmClock, CalendarRange, CheckCircle2, History, Landmark, ListChecks, MapPin, Mic, Siren, UsersRound, Wallet } from "lucide-react";
import { requireProfile } from "@/lib/auth/session";
import { can, ROLE_LABELS } from "@/lib/auth/roles";
import { ACCESS } from "@/lib/access";
import { EDITION_STATUS_LABELS, getActiveEdition } from "@/lib/editions";
import { createClient } from "@/lib/supabase/server";
import { daysUntil, displayName, formatDate, formatDateTime, formatMoney, formatTime } from "@/lib/format";
import { SESSION_TYPE, VIP_CATEGORIES } from "@/lib/labels";
import { Alert, Badge, Card, CardHeader, EmptyState, PageHeader, buttonClass, cn } from "@/components/ui";
import { summarize } from "@/features/budget/queries";
import { CommissionProgressChart } from "@/features/dashboard/chart";

export const metadata: Metadata = { title: "Tableau de bord" };

const TABLE_LABELS: Record<string, string> = {
  profiles: "Utilisateur",
  editions: "Édition",
  commissions: "Commission",
  guests: "Invité",
  protocol_profiles: "Fiche protocolaire",
  speakers: "Intervenant",
  sessions: "Session",
  tasks: "Tâche",
  incidents: "Urgence",
  budget_categories: "Catégorie budgétaire",
  expenses: "Dépense",
  suppliers: "Fournisseur",
  documents: "Document",
  media_files: "Média",
};
const ACTION_LABELS: Record<string, string> = { insert: "création", update: "modification", delete: "suppression" };

function Kpi({ icon, label, value, foot, href, tone }: { icon: React.ReactNode; label: string; value: string | number; foot?: React.ReactNode; href?: string; tone?: string }) {
  const body = (
    <>
      <div className="flex items-center justify-between text-[12.5px] font-medium text-muted">
        {label}
        <span className="grid size-7 place-items-center rounded-md bg-navy-50 text-navy-900 [&_svg]:size-4">{icon}</span>
      </div>
      <div className={cn("tabular mt-2 text-[26px] font-semibold tracking-tight text-navy-900", tone)}>{value}</div>
      {foot && <div className="text-[12px] text-muted">{foot}</div>}
    </>
  );
  return href ? (
    <Link href={href} className="block rounded-xl border border-line bg-white p-4 transition-colors hover:border-navy-300 md:p-5">
      {body}
    </Link>
  ) : (
    <Card className="p-4 md:p-5">{body}</Card>
  );
}

function Segmented({ parts, label }: { parts: { label: string; value: number; color: string }[]; label: string }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  return (
    <div>
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-surface" role="img" aria-label={`${label} : ${parts.map((p) => `${p.label} ${p.value}`).join(", ")}`}>
        {total > 0 && parts.map((p) => p.value > 0 && <div key={p.label} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} />)}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px]">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ background: p.color }} />
            {p.label} <b className="tabular font-semibold">{p.value}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ motdepasse?: string; acces?: string }> }) {
  const me = await requireProfile();
  const { motdepasse, acces } = await searchParams;
  const edition = await getActiveEdition();
  const supabase = await createClient();
  const sees = (roles: string[]) => roles.includes(me.role);
  const eid = edition?.id ?? "00000000-0000-0000-0000-000000000000";
  const none = Promise.resolve({ data: null });

  const [guestsRes, speakersRes, tasksRes, incidentsRes, sessionsRes, catsRes, expRes, commissionsRes, myComRes, auditRes] = await Promise.all([
    edition && sees(ACCESS.guests.view) ? supabase.from("guests").select("attendance, category, is_vip").eq("edition_id", eid).limit(20000) : none,
    edition ? supabase.from("speakers").select("confirmation_status").eq("edition_id", eid) : none,
    edition
      ? supabase.from("tasks").select("id, title, status, due_date, is_blocked, commission_id, assignee_id, priority, assignee:profiles!tasks_assignee_id_fkey(full_name, email)").eq("edition_id", eid).neq("status", "annule").limit(10000)
      : none,
    edition ? supabase.from("incidents").select("id, title, severity, status, created_at").eq("edition_id", eid).neq("status", "resolu").order("created_at", { ascending: false }) : none,
    edition ? supabase.from("sessions").select("id, title, type, starts_at, ends_at, status, rooms(name)").eq("edition_id", eid).neq("status", "annule").gte("ends_at", new Date().toISOString()).order("starts_at").limit(5) : none,
    edition && sees(ACCESS.budget.view) ? supabase.from("budget_categories").select("id, name, planned_amount").eq("edition_id", eid) : none,
    edition && sees(ACCESS.budget.view) ? supabase.from("expenses").select("category_id, amount, status").eq("edition_id", eid) : none,
    edition ? supabase.from("commissions").select("id, name, lead_id").eq("edition_id", eid).order("name") : none,
    edition ? supabase.from("commission_members").select("commissions!inner(id, name, edition_id, lead_id)").eq("profile_id", me.id).eq("commissions.edition_id", eid) : none,
    can.viewAudit(me.role) ? supabase.from("audit_log").select("id, table_name, action, new_data, old_data, actor_id, created_at").order("created_at", { ascending: false }).limit(10) : none,
  ]);

  const guests = guestsRes.data;
  const speakers = speakersRes.data ?? [];
  const tasks = tasksRes.data ?? [];
  const incidents = incidentsRes.data ?? [];
  const commissions = commissionsRes.data ?? [];
  const memberOf = (myComRes.data ?? []).map((r) => r.commissions);
  const myCommissions = [...memberOf, ...commissions.filter((c) => c.lead_id === me.id && !memberOf.some((m) => m.id === c.id))].sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const d = (x: { due_date: string | null }) => daysUntil(x.due_date);
  const done = tasks.filter((t) => t.status === "termine");
  const open = tasks.filter((t) => t.status !== "termine");
  const late = open.filter((t) => d(t) !== null && d(t)! < 0);
  const inProgress = tasks.filter((t) => t.status === "en_cours");
  const blocked = open.filter((t) => t.is_blocked);
  const pct = tasks.length ? Math.round((done.length / tasks.length) * 100) : 0;
  const isManager = sees(ACCESS.tasks.manage);
  const upcoming = open
    .filter((t) => d(t) !== null && d(t)! >= 0 && d(t)! <= 7 && (isManager || t.assignee_id === me.id || commissions.some((c) => c.id === t.commission_id && c.lead_id === me.id)))
    .sort((a, b) => a.due_date!.localeCompare(b.due_date!))
    .slice(0, 8);
  const mine = open.filter((t) => t.assignee_id === me.id);
  const budget = catsRes.data && expRes.data ? summarize(catsRes.data, expRes.data) : null;
  const countdown = daysUntil(edition?.start_date);

  const byCommission = [...commissions.map((c) => ({ id: c.id as string | null, name: c.name })), { id: null, name: "Sans commission" }]
    .map((c) => {
      const l = tasks.filter((t) => t.commission_id === c.id);
      const lt = l.filter((t) => t.status !== "termine" && d(t) !== null && d(t)! < 0).length;
      return { name: c.name, done: l.filter((t) => t.status === "termine").length, late: lt, open: l.filter((t) => t.status !== "termine").length - lt };
    })
    .filter((c) => c.done + c.open + c.late > 0);

  const alerts: { text: string; href: string; tone: "danger" | "warning" }[] = [];
  if (late.length) alerts.push({ text: `${late.length} tâche(s) en retard`, href: "/taches?echeance=retard", tone: "danger" });
  if (blocked.length) alerts.push({ text: `${blocked.length} tâche(s) bloquée(s)`, href: "/taches?statut=bloquee", tone: "warning" });
  if (incidents.length) alerts.push({ text: `${incidents.length} urgence(s) ouverte(s)${incidents.some((i) => i.severity === "critique") ? " dont critique" : ""}`, href: "/preparatifs?onglet=urgences", tone: "danger" });
  if (budget?.overruns.length) alerts.push({ text: `Dépassement budgétaire : ${budget.overruns.map((o) => o.name).join(", ")}`, href: "/budget", tone: "danger" });
  if (commissions.some((c) => !c.lead_id) && isManager) alerts.push({ text: `${commissions.filter((c) => !c.lead_id).length} commission(s) sans responsable`, href: "/parametres/commissions", tone: "warning" });

  const audit = auditRes.data ?? [];
  const actorIds = [...new Set(audit.map((a) => a.actor_id).filter((x): x is string => !!x))];
  const { data: actors } = actorIds.length ? await supabase.from("profiles").select("id, full_name, email").in("id", actorIds) : { data: [] };
  const actorName = new Map((actors ?? []).map((a) => [a.id, displayName(a)]));

  return (
    <>
      <PageHeader
        title="Tableau de bord"
        subtitle={
          edition
            ? `${edition.name}${countdown !== null && countdown > 0 ? ` · J-${countdown} avant le forum` : countdown === 0 ? " · Le forum commence aujourd'hui" : ""}`
            : "Aucune édition"
        }
      />
      <div className="flex flex-col gap-5 p-5 md:p-8">
        {motdepasse === "ok" && <Alert tone="success">Votre mot de passe a bien été enregistré.</Alert>}
        {acces === "refuse" && <Alert tone="warning">Votre rôle ne donne pas accès à ce module.</Alert>}
        <p className="text-[15px]">
          Bonjour <b className="font-semibold text-navy-900">{displayName(me)}</b>
          <span className="text-muted"> · {ROLE_LABELS[me.role]}</span>
        </p>

        {!edition ? (
          <Card>
            <EmptyState
              icon={<CalendarRange />}
              title="Aucune édition n'a encore été créée"
              description={can.manageEditions(me.role) ? "Créez la première édition du forum : toutes les données (invités, programme, budget…) y seront rattachées." : "Un administrateur doit créer la première édition du forum."}
              action={
                can.manageEditions(me.role) && (
                  <Link href="/parametres/editions" className={buttonClass()}>
                    Créer la première édition
                  </Link>
                )
              }
            />
          </Card>
        ) : (
          <>
            {alerts.length > 0 && (
              <ul className="flex flex-col gap-2 sm:flex-row sm:flex-wrap" aria-label="Alertes">
                {alerts.map((a) => (
                  <li key={a.text}>
                    <Link href={a.href} className={cn("inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-[13px] font-medium hover:underline", a.tone === "danger" ? "border-danger/20 bg-danger-bg text-danger" : "border-warning/20 bg-warning-bg text-warning")}>
                      <Siren className="size-4" /> {a.text}
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
              {guests && (
                <Kpi icon={<UsersRound />} label="Invités" value={guests.length} foot={`${guests.filter((g) => g.attendance === "confirme").length} confirmés · ${guests.filter((g) => g.attendance === "en_attente").length} en attente`} href="/invites" />
              )}
              {guests && (
                <Kpi icon={<Landmark />} label="Personnalités" value={guests.filter((g) => g.is_vip || VIP_CATEGORIES.includes(g.category)).length} foot="ministres, ambassadeurs, org. internationales" href={sees(ACCESS.protocol.view) ? "/protocole" : undefined} />
              )}
              <Kpi icon={<Mic />} label="Intervenants" value={speakers.length} foot={`${speakers.filter((s) => s.confirmation_status === "confirme").length} confirmés`} href="/intervenants" />
              <Kpi icon={<ListChecks />} label="Tâches" value={tasks.length} foot={`${done.length} terminées · ${inProgress.length} en cours`} href="/taches" />
              <Kpi icon={<AlarmClock />} label="En retard" value={late.length} foot={`${blocked.length} bloquée(s)`} tone={late.length ? "text-danger" : undefined} href="/taches?echeance=retard" />
              <Kpi
                icon={<CheckCircle2 />}
                label="Avancement des préparatifs"
                value={`${pct} %`}
                foot={
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-surface">
                    <span className="block h-full bg-success" style={{ width: `${pct}%` }} />
                  </span>
                }
                href="/preparatifs"
              />
              {budget && (
                <Kpi icon={<Wallet />} label="Budget consommé" value={budget.planned ? `${Math.round((budget.spent / budget.planned) * 100)} %` : formatMoney(budget.spent, edition.currency)} foot={`${formatMoney(budget.spent, edition.currency)} / ${formatMoney(budget.planned, edition.currency)}`} tone={budget.balance < 0 ? "text-danger" : undefined} href="/budget" />
              )}
              <Kpi icon={<CalendarRange />} label="Jours restants" value={countdown === null ? "—" : Math.max(countdown, 0)} foot={edition.start_date ? `début le ${formatDate(edition.start_date)}` : "date de début à définir"} />
            </div>

            <div className="grid gap-5 xl:grid-cols-3">
              <Card className="xl:col-span-2">
                <CardHeader title="Avancement par commission" description="Tâches visibles selon votre rôle" />
                <div className="p-4">
                  {byCommission.length === 0 ? <p className="p-2 text-[13.5px] text-muted">Aucune tâche pour le moment.</p> : <CommissionProgressChart data={byCommission} />}
                </div>
              </Card>
              <Card>
                <CardHeader title="Échéances des 7 prochains jours" actions={<Link href="/taches?echeance=semaine" className="text-[12.5px] text-navy-700 hover:underline">Tout voir</Link>} />
                {upcoming.length === 0 ? (
                  <p className="p-5 text-[13.5px] text-muted">Aucune échéance proche.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {upcoming.map((t) => (
                      <li key={t.id} className="px-5 py-2.5 text-[13px]">
                        <Link href={`/taches?tache=${t.id}`} className="block truncate font-medium hover:underline">
                          {t.title}
                        </Link>
                        <span className={cn("text-[12px]", d(t)! <= 1 ? "text-warning" : "text-muted")}>
                          {d(t) === 0 ? "Aujourd'hui" : d(t) === 1 ? "Demain" : formatDate(t.due_date, { weekday: "short", day: "numeric", month: "short" })} · {t.assignee ? displayName(t.assignee) : "Non attribuée"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>

            <div className="grid gap-5 xl:grid-cols-3">
              {guests && guests.length > 0 && (
                <Card className="p-5">
                  <h2 className="mb-3 text-[14px] font-semibold">Présence des invités</h2>
                  <Segmented
                    label="Présence des invités"
                    parts={[
                      { label: "Confirmés", value: guests.filter((g) => g.attendance === "confirme").length, color: "#2f9e6e" },
                      { label: "En attente", value: guests.filter((g) => g.attendance === "en_attente").length, color: "#3a6fb5" },
                      { label: "Absents", value: guests.filter((g) => g.attendance === "absent").length, color: "#c28a2c" },
                    ]}
                  />
                </Card>
              )}
              <Card className="p-5">
                <h2 className="mb-3 text-[14px] font-semibold">Mes tâches ouvertes</h2>
                <p className="tabular text-[26px] font-semibold text-navy-900">{mine.length}</p>
                <p className="text-[12.5px] text-muted">
                  {mine.filter((t) => d(t) !== null && d(t)! < 0).length} en retard ·{" "}
                  <Link href="/taches?mes=1" className="text-navy-700 hover:underline">
                    voir mes tâches
                  </Link>
                </p>
              </Card>
              <Card>
                <CardHeader title="Mes commissions" />
                <div className="p-5">
                  {myCommissions.length === 0 ? (
                    <p className="text-[13.5px] text-muted">Vous ne faites partie d&apos;aucune commission pour cette édition.</p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {myCommissions.map((c) => (
                        <li key={c.id}>
                          <Link href={`/taches?commission=${c.id}&vue=commissions`} className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-[13.5px] hover:bg-surface">
                            {c.name}
                            {c.lead_id === me.id && <Badge tone="gold">Responsable</Badge>}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Card>
            </div>

            <div className="grid gap-5 xl:grid-cols-3">
              <Card className="xl:col-span-2">
                <CardHeader title="Prochaines sessions du programme" actions={<Link href="/programme" className="text-[12.5px] text-navy-700 hover:underline">Programme complet</Link>} />
                {(sessionsRes.data ?? []).length === 0 ? (
                  <p className="p-5 text-[13.5px] text-muted">Aucune session à venir.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {(sessionsRes.data ?? []).map((s) => (
                      <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5 text-[13px]">
                        <span className="tabular w-36 text-muted">
                          {formatDate(s.starts_at, { day: "numeric", month: "short" })} · {formatTime(s.starts_at)}
                        </span>
                        <Link href={`/programme?session=${s.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">
                          {s.title}
                        </Link>
                        <Badge tone={SESSION_TYPE[s.type].tone}>{SESSION_TYPE[s.type].label}</Badge>
                        {s.rooms?.name && (
                          <span className="flex items-center gap-1 text-[12px] text-muted">
                            <MapPin className="size-3.5" />
                            {s.rooms.name}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
              <Card>
                <CardHeader title="Édition" actions={<Badge tone={edition.status === "archived" ? "muted" : "navy"}>{EDITION_STATUS_LABELS[edition.status]}</Badge>} />
                <div className="p-5 text-[13.5px]">
                  <h2 className="font-serif text-[22px] leading-tight font-bold text-navy-900">{edition.name}</h2>
                  {edition.theme && <p className="mt-1 text-[#344054]">{edition.theme}</p>}
                  <p className="mt-3 flex items-center gap-2 text-[#344054]">
                    <CalendarRange className="size-4 text-muted" />
                    {edition.start_date ? `${formatDate(edition.start_date)}${edition.end_date && edition.end_date !== edition.start_date ? ` → ${formatDate(edition.end_date)}` : ""}` : "Dates à définir"}
                  </p>
                  <p className="mt-1.5 flex items-center gap-2 text-[#344054]">
                    <MapPin className="size-4 text-muted" />
                    {[edition.venue, edition.city, edition.country].filter(Boolean).join(", ") || "Lieu à définir"}
                  </p>
                </div>
              </Card>
            </div>
          </>
        )}

        {auditRes.data && (
          <Card>
            <CardHeader title="Activité récente" description="Journal des modifications (visible par l'administration et la direction)." />
            {audit.length === 0 ? (
              <EmptyState icon={<History />} title="Aucune activité enregistrée" />
            ) : (
              <ul className="divide-y divide-line">
                {audit.map((a) => {
                  const data = (a.new_data ?? a.old_data) as Record<string, unknown> | null;
                  const label = (data?.title ?? data?.name ?? data?.full_name ?? data?.label ?? (data?.last_name ? `${data.first_name ?? ""} ${data.last_name}` : data?.email) ?? "") as string;
                  return (
                    <li key={a.id} className="flex flex-col gap-0.5 px-5 py-3 text-[13.5px] sm:flex-row sm:items-center sm:justify-between">
                      <span>
                        <b className="font-medium">{a.actor_id ? (actorName.get(a.actor_id) ?? "Utilisateur supprimé") : "Système"}</b>
                        <span className="text-muted">
                          {" "}
                          · {ACTION_LABELS[a.action] ?? a.action} · {TABLE_LABELS[a.table_name] ?? a.table_name}
                        </span>
                        {label && <span> « {String(label).trim()} »</span>}
                      </span>
                      <span className="text-[12.5px] text-muted">{formatDateTime(a.created_at)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        )}
      </div>
    </>
  );
}
