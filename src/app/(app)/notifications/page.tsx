import type { Metadata } from "next";
import { Bell } from "lucide-react";
import { Card, CardHeader, EmptyState, PageHeader } from "@/components/ui";
import { Pagination, TabLinks } from "@/components/ui/filters";
import { ACCESS } from "@/lib/access";
import { PAGE_SIZE, pageParams } from "@/lib/context";
import { requireProfile } from "@/lib/auth/session";
import { displayName, formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { AnnouncementForm, DeleteAnnouncement, NotificationList, PreferencesForm } from "@/features/notifications/ui";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireProfile();
  const { one, page, from, to } = pageParams(await searchParams);
  const supabase = await createClient();
  const unreadOnly = one("filtre") === "non_lues";
  let q = supabase.from("notifications").select("id, type, title, body, link, read_at, created_at", { count: "exact" }).eq("recipient_id", me.id);
  if (unreadOnly) q = q.is("read_at", null);
  const [list, prefs, anns, unread] = await Promise.all([
    q.order("created_at", { ascending: false }).range(from, to),
    supabase.from("notification_preferences").select("*").eq("profile_id", me.id).maybeSingle(),
    supabase.from("announcements").select("id, title, body, created_at, profiles(full_name, email)").order("created_at", { ascending: false }).limit(10),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("recipient_id", me.id).is("read_at", null),
  ]);
  const items = list.data ?? [];
  const canAnnounce = ACCESS.notifications.announce.includes(me.role);
  const p = prefs.data ?? {
    reminder_days: 2,
    notify_task_assigned: true,
    notify_task_updated: true,
    notify_deadline: true,
    notify_overdue: true,
    notify_incident: true,
    notify_program: true,
    notify_announcement: true,
  };

  return (
    <>
      <PageHeader title="Notifications" subtitle="Alertes, rappels et annonces" />
      <div className="grid gap-5 p-5 md:p-8 xl:grid-cols-3">
        <div className="flex flex-col gap-4 xl:col-span-2">
          <TabLinks
            param="filtre"
            tabs={[
              { value: "", label: "Toutes" },
              { value: "non_lues", label: "Non lues", count: unread.count ?? 0 },
            ]}
          />
          <Card>
            {items.length === 0 ? (
              <EmptyState icon={<Bell />} title={unreadOnly ? "Tout est lu" : "Aucune notification"} description="Attributions de tâches, rappels d'échéance, urgences et changements du programme s'afficheront ici." />
            ) : (
              <>
                <NotificationList items={items} />
                <Pagination page={page} total={list.count ?? 0} pageSize={PAGE_SIZE} />
              </>
            )}
          </Card>
        </div>
        <div className="flex flex-col gap-5">
          {canAnnounce && (
            <Card>
              <CardHeader title="Nouvelle annonce" description="Envoyée à tous les comptes actifs" />
              <AnnouncementForm />
            </Card>
          )}
          <Card>
            <CardHeader title="Annonces récentes" />
            {(anns.data ?? []).length === 0 ? (
              <p className="p-5 text-[13.5px] text-muted">Aucune annonce.</p>
            ) : (
              <ul className="divide-y divide-line">
                {(anns.data ?? []).map((a) => (
                  <li key={a.id} className="flex gap-2 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-medium">{a.title}</p>
                      {a.body && <p className="mt-0.5 text-[13px] whitespace-pre-line text-[#344054]">{a.body}</p>}
                      <p className="mt-0.5 text-[12px] text-muted">
                        {a.profiles ? displayName(a.profiles) : "—"} · {formatDateTime(a.created_at)}
                      </p>
                    </div>
                    {canAnnounce && <DeleteAnnouncement id={a.id} title={a.title} />}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <CardHeader title="Mes préférences" />
            <PreferencesForm prefs={p} />
          </Card>
        </div>
      </div>
    </>
  );
}
