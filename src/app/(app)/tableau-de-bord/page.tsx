import type { Metadata } from "next";
import Link from "next/link";
import { CalendarRange, History, MapPin, ShieldCheck, UserCheck, UsersRound } from "lucide-react";
import { requireProfile } from "@/lib/auth/session";
import { can, ROLE_LABELS } from "@/lib/auth/roles";
import { EDITION_STATUS_LABELS, getActiveEdition } from "@/lib/editions";
import { createClient } from "@/lib/supabase/server";
import { daysUntil, displayName, formatDate, formatDateTime } from "@/lib/format";
import { Alert, Badge, Card, CardHeader, EmptyState, PageHeader, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Tableau de bord" };

const TABLE_LABELS: Record<string, string> = { profiles: "Utilisateur", editions: "Édition", commissions: "Commission" };
const ACTION_LABELS: Record<string, string> = { insert: "création", update: "modification", delete: "suppression" };

function Kpi({ icon, label, value, foot }: { icon: React.ReactNode; label: string; value: string | number; foot?: string }) {
  return (
    <Card className="p-4 md:p-5">
      <div className="flex items-center justify-between text-[12.5px] font-medium text-muted">
        {label}
        <span className="grid size-7 place-items-center rounded-md bg-navy-50 text-navy-900 [&_svg]:size-4">{icon}</span>
      </div>
      <div className="tabular mt-2 text-[28px] font-semibold tracking-tight text-navy-900">{value}</div>
      {foot && <div className="text-[12px] text-muted">{foot}</div>}
    </Card>
  );
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ motdepasse?: string }> }) {
  const me = await requireProfile();
  const { motdepasse } = await searchParams;
  const edition = await getActiveEdition();
  const supabase = await createClient();

  const [{ count: activeUsers }, commissionsRes, myCommissionsRes, auditRes] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("is_active", true),
    edition
      ? supabase.from("commissions").select("id, lead_id, commission_members(profile_id)").eq("edition_id", edition.id)
      : Promise.resolve({ data: [] as { id: string; lead_id: string | null; commission_members: { profile_id: string }[] }[] }),
    edition
      ? supabase.from("commission_members").select("commissions!inner(id, name, edition_id, lead_id)").eq("profile_id", me.id).eq("commissions.edition_id", edition.id)
      : Promise.resolve({ data: [] as { commissions: { id: string; name: string; edition_id: string; lead_id: string | null } }[] }),
    can.viewAudit(me.role)
      ? supabase.from("audit_log").select("id, table_name, action, new_data, old_data, actor_id, created_at").order("created_at", { ascending: false }).limit(8)
      : Promise.resolve({ data: null }),
  ]);

  const commissions = commissionsRes.data ?? [];
  const assigned = new Set(commissions.flatMap((c) => c.commission_members.map((m) => m.profile_id)));
  const withoutLead = commissions.filter((c) => !c.lead_id).length;
  const myCommissions = (myCommissionsRes.data ?? []).map((r) => r.commissions);
  const audit = auditRes.data ?? [];
  const actorIds = [...new Set(audit.map((a) => a.actor_id).filter((x): x is string => !!x))];
  const { data: actors } = actorIds.length ? await supabase.from("profiles").select("id, full_name, email").in("id", actorIds) : { data: [] };
  const actorName = new Map((actors ?? []).map((a) => [a.id, displayName(a)]));
  const countdown = daysUntil(edition?.start_date);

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
        <p className="text-[15px]">
          Bonjour <b className="font-semibold text-navy-900">{displayName(me)}</b>
          <span className="text-muted"> · {ROLE_LABELS[me.role]}</span>
        </p>

        {!edition ? (
          <Card>
            <EmptyState
              icon={<CalendarRange />}
              title="Aucune édition n'a encore été créée"
              description={
                can.manageEditions(me.role)
                  ? "Créez la première édition du forum : toutes les données (invités, programme, budget…) y seront rattachées."
                  : "Un administrateur doit créer la première édition du forum."
              }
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
            <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
              <Kpi icon={<UserCheck />} label="Comptes actifs" value={activeUsers ?? 0} foot="sur la plateforme" />
              <Kpi icon={<UsersRound />} label="Commissions" value={commissions.length} foot={withoutLead ? `${withoutLead} sans responsable` : "toutes avec responsable"} />
              <Kpi icon={<ShieldCheck />} label="Membres affectés" value={assigned.size} foot="à au moins une commission" />
              <Kpi
                icon={<CalendarRange />}
                label="Jours restants"
                value={countdown === null ? "—" : Math.max(countdown, 0)}
                foot={edition.start_date ? `début le ${formatDate(edition.start_date)}` : "date de début à définir"}
              />
            </div>

            <div className="grid gap-5 xl:grid-cols-3">
              <Card className="xl:col-span-2">
                <CardHeader title="Édition sélectionnée" actions={<Badge tone={edition.status === "archived" ? "muted" : "navy"}>{EDITION_STATUS_LABELS[edition.status]}</Badge>} />
                <div className="p-5">
                  <h2 className="font-serif text-[26px] leading-tight font-bold text-navy-900">{edition.name}</h2>
                  {edition.theme && <p className="mt-1.5 text-[14px] text-[#344054]">{edition.theme}</p>}
                  <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[13.5px] text-[#344054]">
                    <span className="flex items-center gap-2">
                      <CalendarRange className="size-4 text-muted" />
                      {edition.start_date ? `${formatDate(edition.start_date)}${edition.end_date && edition.end_date !== edition.start_date ? ` → ${formatDate(edition.end_date)}` : ""}` : "Dates à définir"}
                    </span>
                    <span className="flex items-center gap-2">
                      <MapPin className="size-4 text-muted" />
                      {[edition.venue, edition.city, edition.country].filter(Boolean).join(", ") || "Lieu à définir"}
                    </span>
                  </div>
                </div>
              </Card>
              <Card>
                <CardHeader title="Mes commissions" />
                <div className="p-5">
                  {myCommissions.length === 0 ? (
                    <p className="text-[13.5px] text-muted">Vous n&apos;êtes membre d&apos;aucune commission pour cette édition.</p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {myCommissions.map((c) => (
                        <li key={c.id} className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-[13.5px]">
                          {c.name}
                          {c.lead_id === me.id && <Badge tone="gold">Responsable</Badge>}
                        </li>
                      ))}
                    </ul>
                  )}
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
                  const label = (data?.name ?? data?.full_name ?? data?.email ?? "") as string;
                  return (
                    <li key={a.id} className="flex flex-col gap-0.5 px-5 py-3 text-[13.5px] sm:flex-row sm:items-center sm:justify-between">
                      <span>
                        <b className="font-medium">{a.actor_id ? (actorName.get(a.actor_id) ?? "Utilisateur supprimé") : "Système"}</b>
                        <span className="text-muted">
                          {" "}
                          · {ACTION_LABELS[a.action] ?? a.action} · {TABLE_LABELS[a.table_name] ?? a.table_name}
                        </span>
                        {label && <span> « {label} »</span>}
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
