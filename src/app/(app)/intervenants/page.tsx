import type { Metadata } from "next";
import Link from "next/link";
import { Mic } from "lucide-react";
import { Badge, Card, EmptyState } from "@/components/ui";
import { FilterSelect, SearchBox, TabLinks } from "@/components/ui/filters";
import { ModulePage } from "@/components/layout/module";
import { ACCESS } from "@/lib/access";
import { likeTerm, pageContext, pageParams } from "@/lib/context";
import { CONFIRMATION } from "@/lib/labels";
import { initials } from "@/lib/format";
import { signMany } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";
import { NewSpeakerButton } from "@/features/speakers/ui";

export const metadata: Metadata = { title: "Intervenants et panélistes" };

export default async function SpeakersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { me, edition, readOnly } = await pageContext(ACCESS.speakers.view);
  if (!edition) return <ModulePage title="Intervenants et panélistes" edition={null}>{null}</ModulePage>;
  const { one } = pageParams(await searchParams);
  const supabase = await createClient();
  const canEdit = !readOnly && ACCESS.speakers.edit.includes(me.role);
  let q = supabase.from("speakers").select("*, session_speakers(role, sessions(title, starts_at))").eq("edition_id", edition.id).order("full_name");
  const term = one("q");
  if (term) q = q.or(`full_name.ilike.${likeTerm(term)},institution.ilike.${likeTerm(term)},topic.ilike.${likeTerm(term)}`);
  if (one("statut")) q = q.eq("confirmation_status", one("statut") as never);
  const role = one("role");
  const [{ data }, all, guests] = await Promise.all([
    q,
    supabase.from("speakers").select("confirmation_status").eq("edition_id", edition.id),
    canEdit && ACCESS.guests.view.includes(me.role)
      ? supabase.from("guests").select("id, first_name, last_name, organization").eq("edition_id", edition.id).order("last_name").limit(2000)
      : Promise.resolve({ data: [] as { id: string; first_name: string; last_name: string; organization: string | null }[] }),
  ]);
  let rows = data ?? [];
  if (role === "moderateur") rows = rows.filter((s) => s.session_speakers.some((x) => x.role === "moderateur"));
  if (role === "sans_session") rows = rows.filter((s) => s.session_speakers.length === 0);
  const photos = await signMany(supabase, "photos", rows.map((r) => r.photo_path));
  const counts = all.data ?? [];
  const n = (s: string) => counts.filter((c) => c.confirmation_status === s).length;
  const guestOptions = (guests.data ?? []).map((g) => ({ id: g.id, label: `${g.first_name} ${g.last_name}${g.organization ? ` — ${g.organization}` : ""}`.trim() }));

  return (
    <ModulePage title="Intervenants et panélistes" edition={edition} actions={canEdit && <NewSpeakerButton editionId={edition.id} guests={guestOptions} />}>
      <TabLinks
        param="statut"
        tabs={[
          { value: "", label: "Tous", count: counts.length },
          { value: "confirme", label: "Confirmés", count: n("confirme") },
          { value: "invite", label: "Invités", count: n("invite") },
          { value: "pressenti", label: "Pressentis", count: n("pressenti") },
          { value: "decline", label: "Ont décliné", count: n("decline") },
        ]}
      />
      <Card>
        <div className="flex flex-col gap-2 border-b border-line p-4 md:flex-row">
          <SearchBox placeholder="Nom, institution, thème…" className="md:w-80" />
          <FilterSelect
            param="role"
            label="Rôle"
            allLabel="Tous les rôles"
            options={[
              { value: "moderateur", label: "Modérateurs" },
              { value: "sans_session", label: "Sans session au programme" },
            ]}
          />
        </div>
        {rows.length === 0 ? (
          <EmptyState icon={<Mic />} title={counts.length ? "Aucun résultat" : "Aucun intervenant"} description={counts.length ? "Modifiez la recherche ou les filtres." : "Ajoutez les intervenants, panélistes et modérateurs de l'édition."} />
        ) : (
          <ul className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map((s) => {
              const st = CONFIRMATION[s.confirmation_status];
              return (
                <li key={s.id} className="relative flex gap-3 rounded-lg border border-line p-4 hover:border-navy-300 hover:bg-surface">
                  <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full bg-navy-100 text-[15px] font-semibold text-navy-700">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {s.photo_path && photos[s.photo_path] ? <img src={photos[s.photo_path]} alt="" className="size-full object-cover" /> : initials({ full_name: s.full_name, email: "" })}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link href={`/intervenants/${s.id}`} className="font-medium text-ink after:absolute after:inset-0">
                      {s.full_name}
                    </Link>
                    <p className="truncate text-[12.5px] text-muted">{[s.title_function, s.institution].filter(Boolean).join(" · ") || "—"}</p>
                    {s.topic && <p className="mt-1 line-clamp-2 text-[12.5px] text-[#344054]">{s.topic}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <Badge tone={st.tone}>{st.label}</Badge>
                      <span className="text-[12px] text-muted">
                        {s.session_speakers.length} session{s.session_speakers.length > 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </ModulePage>
  );
}
