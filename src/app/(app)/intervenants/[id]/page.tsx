import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, Globe2, Mail, Phone } from "lucide-react";
import { Badge, Card, CardHeader, PageHeader } from "@/components/ui";
import { ACCESS } from "@/lib/access";
import { pageContext } from "@/lib/context";
import { CONFIRMATION, SESSION_TYPE } from "@/lib/labels";
import { formatDate, formatTime, initials } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { SpeakerActions, SpeakerStatusSelect } from "@/features/speakers/ui";
import { AttachmentsCard } from "@/features/attachments/card";

export const metadata: Metadata = { title: "Fiche intervenant" };

export default async function SpeakerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { me } = await pageContext(ACCESS.speakers.view);
  const supabase = await createClient();
  const { data: s } = await supabase
    .from("speakers")
    .select("*, editions(status, name), speaker_documents(*), session_speakers(role, speaking_order, sessions(id, title, type, starts_at, ends_at, rooms(name)))")
    .eq("id", id)
    .maybeSingle();
  if (!s) notFound();
  const readOnly = s.editions?.status === "archived";
  const canEdit = !readOnly && ACCESS.speakers.edit.includes(me.role);
  const canDelete = !readOnly && ACCESS.speakers.remove.includes(me.role);
  const photoUrl = s.photo_path ? ((await supabase.storage.from("photos").createSignedUrl(s.photo_path, 3600)).data?.signedUrl ?? null) : null;
  const guests =
    canEdit && ACCESS.guests.view.includes(me.role)
      ? ((await supabase.from("guests").select("id, first_name, last_name, organization").eq("edition_id", s.edition_id).order("last_name").limit(2000)).data ?? []).map((g) => ({
          id: g.id,
          label: `${g.first_name} ${g.last_name}${g.organization ? ` — ${g.organization}` : ""}`.trim(),
        }))
      : [];
  const { editions: _e, speaker_documents, session_speakers, ...speaker } = s;
  void _e;
  const sessions = session_speakers.filter((x) => x.sessions).sort((a, b) => a.sessions!.starts_at.localeCompare(b.sessions!.starts_at));
  const st = CONFIRMATION[s.confirmation_status];

  return (
    <>
      <PageHeader
        title={s.full_name}
        subtitle={
          <Link href="/intervenants" className="inline-flex items-center gap-1 hover:underline">
            <ArrowLeft className="size-3.5" /> Intervenants et panélistes · {s.editions?.name}
          </Link>
        }
        actions={<SpeakerActions speaker={speaker as never} photoUrl={photoUrl} guests={guests} canEdit={canEdit} canDelete={canDelete} />}
      />
      <div className="grid gap-5 p-5 md:p-8 xl:grid-cols-3">
        <div className="flex flex-col gap-5 xl:col-span-2">
          <Card className="p-5">
            <div className="flex flex-col gap-5 sm:flex-row">
              <div className="grid size-28 shrink-0 place-items-center overflow-hidden rounded-xl bg-navy-100 text-[28px] font-semibold text-navy-700">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {photoUrl ? <img src={photoUrl} alt={`Photo de ${s.full_name}`} className="size-full object-cover" /> : initials({ full_name: s.full_name, email: "" })}
              </div>
              <div className="min-w-0 flex-1 text-[13.5px]">
                <p className="text-[15px] font-medium">{s.title_function ?? "—"}</p>
                <ul className="mt-2 flex flex-col gap-1.5 text-[#344054]">
                  {s.institution && <li className="flex items-center gap-2"><Building2 className="size-4 text-muted" /> {s.institution}</li>}
                  {s.country && <li className="flex items-center gap-2"><Globe2 className="size-4 text-muted" /> {s.country}</li>}
                  {s.email && <li className="flex items-center gap-2"><Mail className="size-4 text-muted" /> <a href={`mailto:${s.email}`} className="hover:underline">{s.email}</a></li>}
                  {s.phone && <li className="flex items-center gap-2"><Phone className="size-4 text-muted" /> <a href={`tel:${s.phone}`} className="hover:underline">{s.phone}</a></li>}
                </ul>
                <div className="mt-3">{canEdit ? <SpeakerStatusSelect id={s.id} value={s.confirmation_status} /> : <Badge tone={st.tone}>{st.label}</Badge>}</div>
              </div>
            </div>
            {s.topic && (
              <div className="mt-5 border-t border-line pt-4">
                <p className="text-[12px] font-semibold tracking-wide text-muted uppercase">Thème d&apos;intervention</p>
                <p className="mt-1 text-[14px]">{s.topic}</p>
              </div>
            )}
            <div className="mt-5 border-t border-line pt-4">
              <p className="text-[12px] font-semibold tracking-wide text-muted uppercase">Biographie</p>
              <p className="mt-1 text-[14px] leading-relaxed whitespace-pre-line text-[#344054]">{s.bio || "Aucune biographie renseignée."}</p>
            </div>
          </Card>
          <Card>
            <CardHeader title={`Sessions au programme (${sessions.length})`} />
            {sessions.length === 0 ? (
              <p className="p-5 text-[13.5px] text-muted">Cet intervenant n&apos;est encore affecté à aucune session.</p>
            ) : (
              <ul className="divide-y divide-line">
                {sessions.map((x) => (
                  <li key={x.sessions!.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-[13.5px]">
                    <span className="tabular w-40 text-muted">
                      {formatDate(x.sessions!.starts_at, { day: "numeric", month: "short" })} · {formatTime(x.sessions!.starts_at)}–{formatTime(x.sessions!.ends_at)}
                    </span>
                    <Link href={`/programme?session=${x.sessions!.id}`} className="min-w-0 flex-1 font-medium hover:underline">
                      {x.sessions!.title}
                    </Link>
                    <Badge tone={SESSION_TYPE[x.sessions!.type].tone}>{SESSION_TYPE[x.sessions!.type].label}</Badge>
                    <Badge tone={x.role === "moderateur" ? "gold" : "navy"}>{x.role === "moderateur" ? "Modérateur" : "Intervenant"}</Badge>
                    {x.sessions!.rooms?.name && <span className="text-[12px] text-muted">{x.sessions!.rooms.name}</span>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <AttachmentsCard
          title={`Documents (${speaker_documents.length})`}
          kind="speaker"
          parentId={s.id}
          editionId={s.edition_id}
          items={speaker_documents.sort((a, b) => b.created_at.localeCompare(a.created_at))}
          canAdd={canEdit}
          canRemoveAll={canEdit}
          meId={me.id}
        />
      </div>
    </>
  );
}
