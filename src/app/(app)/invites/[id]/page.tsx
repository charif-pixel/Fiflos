import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, Globe2, Landmark, Mail, Phone } from "lucide-react";
import { Badge, Card, CardHeader, PageHeader, buttonClass } from "@/components/ui";
import { ACCESS } from "@/lib/access";
import { pageContext } from "@/lib/context";
import { ATTENDANCE, GUEST_CATEGORY, INVITATION_STATUS } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";
import { GuestActions, CompanionsCard, QuickStatus } from "@/features/guests/detail";

export const metadata: Metadata = { title: "Fiche invité" };

export default async function GuestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { me, edition } = await pageContext(ACCESS.guests.view);
  const supabase = await createClient();
  const { data: g } = await supabase.from("guests").select("*, guest_companions(*), editions(status, name)").eq("id", id).maybeSingle();
  if (!g) notFound();
  const readOnly = g.editions?.status === "archived";
  const canEdit = !readOnly && ACCESS.guests.edit.includes(me.role);
  const canDelete = !readOnly && ACCESS.guests.remove.includes(me.role);
  const canSeeProtocol = ACCESS.protocol.view.includes(me.role);
  const photoUrl = g.photo_path ? (await supabase.storage.from("photos").createSignedUrl(g.photo_path, 3600)).data?.signedUrl : null;
  const fullName = `${g.first_name} ${g.last_name}`.trim();

  return (
    <>
      <PageHeader
        title={fullName}
        subtitle={
          <Link href="/invites" className="inline-flex items-center gap-1 hover:underline">
            <ArrowLeft className="size-3.5" /> Invités et participants · {g.editions?.name ?? edition?.name}
          </Link>
        }
        actions={<GuestActions guest={g} photoUrl={photoUrl ?? null} canEdit={canEdit} canDelete={canDelete} />}
      />
      <div className="grid gap-5 p-5 md:p-8 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="flex flex-col gap-5 p-5 sm:flex-row">
            <div className="grid size-28 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-surface font-serif text-[36px] font-bold text-navy-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {photoUrl ? <img src={photoUrl} alt={fullName} className="size-full object-cover" /> : ((g.first_name[0] ?? "") + (g.last_name[0] ?? "")).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap gap-2">
                <Badge tone={GUEST_CATEGORY[g.category].tone}>{GUEST_CATEGORY[g.category].label}</Badge>
                {g.is_vip && <Badge tone="gold">★ Personnalité</Badge>}
                <Badge tone={INVITATION_STATUS[g.invitation_status].tone}>{INVITATION_STATUS[g.invitation_status].label}</Badge>
                <Badge tone={ATTENDANCE[g.attendance].tone}>{ATTENDANCE[g.attendance].label}</Badge>
              </div>
              <p className="mt-3 text-[15px] font-medium">{g.title_function ?? "Fonction non renseignée"}</p>
              <dl className="mt-3 grid gap-2 text-[13.5px] text-[#344054] sm:grid-cols-2">
                <div className="flex items-center gap-2">
                  <Building2 className="size-4 text-muted" />
                  {g.organization ?? "—"}
                </div>
                <div className="flex items-center gap-2">
                  <Globe2 className="size-4 text-muted" />
                  {g.country ?? "—"}
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="size-4 text-muted" />
                  {g.email ? <a href={`mailto:${g.email}`} className="text-navy-900 hover:underline">{g.email}</a> : "—"}
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="size-4 text-muted" />
                  {g.phone ? <a href={`tel:${g.phone}`} className="text-navy-900 hover:underline">{g.phone}</a> : "—"}
                </div>
              </dl>
            </div>
          </div>
          <div className="border-t border-line p-5">
            <h3 className="text-[13px] font-semibold tracking-wide text-muted uppercase">Observations</h3>
            <p className="mt-1.5 text-[14px] whitespace-pre-line">{g.notes || <span className="text-muted">Aucune observation.</span>}</p>
          </div>
          <div className="border-t border-line px-5 py-3 text-[12px] text-muted">Dernière mise à jour : {formatDateTime(g.updated_at)}</div>
        </Card>
        <div className="flex flex-col gap-5">
          {canEdit && <QuickStatus id={g.id} invitation={g.invitation_status} attendance={g.attendance} />}
          <CompanionsCard guestId={g.id} companions={g.guest_companions} canEdit={canEdit} />
          {canSeeProtocol && (g.is_vip || ["ministre", "ambassadeur", "organisation_internationale"].includes(g.category)) && (
            <Card>
              <CardHeader title="Protocole" description="Arrivée, transport, hébergement, placement." />
              <div className="p-5">
                <Link href={`/protocole/${g.id}`} className={buttonClass("secondary", "md", "w-full")}>
                  <Landmark /> Ouvrir la fiche protocolaire
                </Link>
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
