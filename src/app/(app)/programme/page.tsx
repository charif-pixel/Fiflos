import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, FileDown, MapPin } from "lucide-react";
import { Badge, Card, EmptyState, buttonClass, cn } from "@/components/ui";
import { FilterSelect } from "@/components/ui/filters";
import { ModulePage } from "@/components/layout/module";
import { ACCESS } from "@/lib/access";
import { pageContext, pageParams } from "@/lib/context";
import { SESSION_STATUS, SESSION_TYPE, options } from "@/lib/labels";
import { formatDate, formatTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { byDay, loadProgram } from "@/features/program/queries";
import { NewSessionButton, RoomsButton, SessionActions } from "@/features/program/ui";

export const metadata: Metadata = { title: "Programme" };

export default async function ProgramPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { me, edition, readOnly } = await pageContext(ACCESS.program.view);
  if (!edition) return <ModulePage title="Programme" edition={null}>{null}</ModulePage>;
  const { one } = pageParams(await searchParams);
  const supabase = await createClient();
  const canEdit = !readOnly && ACCESS.program.edit.includes(me.role);
  const [all, rooms, speakers] = await Promise.all([
    loadProgram(supabase, edition.id),
    supabase.from("rooms").select("id, name, capacity, location").eq("edition_id", edition.id).order("name"),
    canEdit
      ? supabase.from("speakers").select("id, full_name, institution").eq("edition_id", edition.id).order("full_name")
      : Promise.resolve({ data: [] as { id: string; full_name: string; institution: string | null }[] }),
  ]);
  let rows = all;
  if (one("salle")) rows = rows.filter((s) => s.room_id === one("salle"));
  if (one("type")) rows = rows.filter((s) => s.type === one("type"));
  const days = byDay(rows);
  const roomList = rooms.data ?? [];
  const speakerOpts = (speakers.data ?? []).map((s) => ({ id: s.id, label: s.institution ? `${s.full_name} — ${s.institution}` : s.full_name }));
  const highlight = one("session");
  const defaultDay = edition.start_date ?? new Date().toISOString().slice(0, 10);
  const qs = new URLSearchParams();
  if (one("salle")) qs.set("salle", one("salle"));
  if (one("type")) qs.set("type", one("type"));
  const pdfHref = `/api/export/programme${qs.size ? `?${qs}` : ""}`;

  return (
    <ModulePage
      title="Programme"
      edition={edition}
      actions={
        <>
          <a href={pdfHref} className={buttonClass("secondary")}>
            <FileDown /> Exporter en PDF
          </a>
          {canEdit && <RoomsButton rooms={roomList} />}
          {canEdit && <NewSessionButton rooms={roomList} speakers={speakerOpts} defaultDay={defaultDay} />}
        </>
      }
    >
      <Card className="flex flex-col gap-2 p-4 md:flex-row">
        <FilterSelect param="salle" label="Salle" allLabel="Toutes les salles" options={roomList.map((r) => ({ value: r.id, label: r.name }))} />
        <FilterSelect param="type" label="Type" allLabel="Tous les types" options={options(SESSION_TYPE)} />
        <p className="text-[12.5px] text-muted md:ml-auto md:self-center">
          {all.length} session{all.length > 1 ? "s" : ""} · heures en GMT
        </p>
      </Card>
      {days.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CalendarDays />}
            title={all.length ? "Aucune session pour ces filtres" : "Programme vide"}
            description={
              all.length
                ? "Modifiez les filtres."
                : canEdit
                  ? "Ajoutez les salles puis les sessions : cérémonies, panels, conférences, ateliers et pauses."
                  : "Le programme n'a pas encore été établi."
            }
          />
        </Card>
      ) : (
        days.map(([day, sessions], di) => (
          <section key={day} aria-labelledby={`day-${day}`}>
            <h2 id={`day-${day}`} className="mb-3 flex flex-wrap items-baseline gap-x-3 font-serif text-[24px] font-bold text-navy-900">
              Jour {di + 1}
              <span className="font-sans text-[14px] font-normal text-muted">{formatDate(day, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span>
            </h2>
            <Card>
              <ol className="divide-y divide-line">
                {sessions.map((s) => {
                  const t = SESSION_TYPE[s.type];
                  const st = SESSION_STATUS[s.status];
                  return (
                    <li key={s.id} id={`s-${s.id}`} className={cn("flex flex-col gap-3 px-5 py-4 sm:flex-row", s.status === "annule" && "opacity-60", highlight === s.id && "bg-gold-100")}>
                      <div className="tabular w-32 shrink-0 text-[14px] font-semibold text-navy-900">
                        {formatTime(s.starts_at)} – {formatTime(s.ends_at)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className={cn("text-[15px] font-semibold", s.status === "annule" && "line-through")}>{s.title}</h3>
                          <Badge tone={t.tone}>{t.label}</Badge>
                          {s.status !== "prevu" && <Badge tone={st.tone}>{st.label}</Badge>}
                        </div>
                        {s.rooms?.name && (
                          <p className="mt-0.5 flex items-center gap-1 text-[12.5px] text-muted">
                            <MapPin className="size-3.5" /> {s.rooms.name}
                          </p>
                        )}
                        {s.description && <p className="mt-1.5 text-[13px] whitespace-pre-line text-[#344054]">{s.description}</p>}
                        {s.session_speakers.length > 0 && (
                          <ul className="mt-2 flex flex-wrap gap-1.5">
                            {s.session_speakers.map((x) =>
                              x.speakers ? (
                                <li key={x.speaker_id}>
                                  <Link
                                    href={`/intervenants/${x.speaker_id}`}
                                    className={cn(
                                      "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[12.5px] hover:underline",
                                      x.role === "moderateur" ? "border-gold-300 bg-gold-100 text-gold-600" : "border-line bg-white",
                                    )}
                                  >
                                    {x.role === "moderateur" && <span className="font-semibold">Modération :</span>}
                                    {x.speakers.full_name}
                                  </Link>
                                </li>
                              ) : null,
                            )}
                          </ul>
                        )}
                      </div>
                      {canEdit && (
                        <SessionActions
                          session={{
                            id: s.id,
                            title: s.title,
                            type: s.type,
                            status: s.status,
                            description: s.description,
                            room_id: s.room_id,
                            starts_at: s.starts_at,
                            ends_at: s.ends_at,
                            speakers: s.session_speakers.map((x) => ({ speaker_id: x.speaker_id, role: x.role as "intervenant" | "moderateur" })),
                          }}
                          rooms={roomList}
                          speakers={speakerOpts}
                        />
                      )}
                    </li>
                  );
                })}
              </ol>
            </Card>
          </section>
        ))
      )}
    </ModulePage>
  );
}
