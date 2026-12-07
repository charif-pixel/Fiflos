import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { Avatar, Badge, Card, EmptyState } from "@/components/ui";
import { FilterSelect, Pagination, SearchBox, TabLinks } from "@/components/ui/filters";
import { ModulePage } from "@/components/layout/module";
import { ACCESS } from "@/lib/access";
import { PAGE_SIZE, pageContext, pageParams } from "@/lib/context";
import { ATTENDANCE, GUEST_CATEGORY, INVITATION_STATUS, options } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { guestFilters, guestQuery } from "@/features/guests/queries";
import { GuestsToolbar } from "@/features/guests/toolbar";
import type { Guest } from "@/features/guests/guest-form";

export const metadata: Metadata = { title: "Invités et participants" };

export default async function GuestsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { me, edition, readOnly } = await pageContext(ACCESS.guests.view);
  const sp = await searchParams;
  const { one, page, from, to } = pageParams(sp);
  const canEdit = !readOnly && ACCESS.guests.edit.includes(me.role);

  if (!edition) return <ModulePage title="Invités et participants" edition={null}>{null}</ModulePage>;
  const supabase = await createClient();
  const f = guestFilters(one);
  const [list, counts, countries] = await Promise.all([
    guestQuery(supabase, edition.id, f, "*", true).order("last_name").order("first_name").range(from, to),
    supabase.from("guests").select("attendance").eq("edition_id", edition.id),
    supabase.from("guests").select("country").eq("edition_id", edition.id).not("country", "is", null),
  ]);
  const rows = (list.data ?? []) as unknown as Guest[];
  const all = counts.data ?? [];
  const byAtt = (a: string) => all.filter((g) => g.attendance === a).length;
  const countryOptions = [...new Set((countries.data ?? []).map((c) => c.country as string))].sort((a, b) => a.localeCompare(b, "fr")).map((c) => ({ value: c, label: c }));

  return (
    <ModulePage title="Invités et participants" edition={edition} actions={<GuestsToolbar editionId={edition.id} canEdit={canEdit} />}>
      <TabLinks
        param="presence"
        tabs={[
          { value: "", label: "Tous", count: all.length },
          { value: "confirme", label: "Confirmés", count: byAtt("confirme") },
          { value: "en_attente", label: "En attente", count: byAtt("en_attente") },
          { value: "absent", label: "Absents", count: byAtt("absent") },
        ]}
      />
      <Card>
        <div className="flex flex-col gap-2 border-b border-line p-4 md:flex-row md:flex-wrap">
          <SearchBox placeholder="Nom, organisation, e-mail…" className="md:w-80" />
          <FilterSelect param="categorie" label="Catégorie" allLabel="Toutes catégories" options={options(GUEST_CATEGORY)} />
          <FilterSelect param="invitation" label="Statut d'invitation" allLabel="Tous statuts d'invitation" options={options(INVITATION_STATUS)} />
          {countryOptions.length > 0 && <FilterSelect param="pays" label="Pays" allLabel="Tous pays" options={countryOptions} />}
        </div>
        {rows.length === 0 ? (
          <EmptyState
            icon={<Users />}
            title={all.length === 0 ? "Aucun invité pour cette édition" : "Aucun résultat"}
            description={all.length === 0 ? "Ajoutez les invités un par un ou importez une liste Excel." : "Modifiez la recherche ou les filtres."}
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-line bg-[#fafbfc] text-[11.5px] tracking-wide text-muted uppercase">
                    <th className="px-4 py-3 font-medium">Nom</th>
                    <th className="px-4 py-3 font-medium">Fonction · Organisation</th>
                    <th className="px-4 py-3 font-medium">Pays</th>
                    <th className="px-4 py-3 font-medium">Catégorie</th>
                    <th className="px-4 py-3 font-medium">Invitation</th>
                    <th className="px-4 py-3 font-medium">Présence</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((g) => (
                    <tr key={g.id} className="relative border-b border-[#f0f2f5] last:border-0 hover:bg-surface">
                      <td className="px-4 py-3">
                        <Link href={`/invites/${g.id}`} className="flex items-center gap-3 font-medium text-ink after:absolute after:inset-0">
                          <Avatar text={((g.first_name[0] ?? "") + (g.last_name[0] ?? "")).toUpperCase()} />
                          <span>
                            {g.first_name} {g.last_name}
                            {g.is_vip && <span className="ml-1.5 text-gold-500" title="Personnalité">★</span>}
                          </span>
                        </Link>
                      </td>
                      <td className="max-w-72 px-4 py-3">
                        <div className="truncate">{g.title_function ?? "—"}</div>
                        <div className="truncate text-[12px] text-muted">{g.organization}</div>
                      </td>
                      <td className="px-4 py-3">{g.country ?? "—"}</td>
                      <td className="px-4 py-3">{GUEST_CATEGORY[g.category].label}</td>
                      <td className="px-4 py-3">
                        <Badge tone={INVITATION_STATUS[g.invitation_status].tone}>{INVITATION_STATUS[g.invitation_status].label}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={ATTENDANCE[g.attendance].tone}>{ATTENDANCE[g.attendance].label}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-line md:hidden">
              {rows.map((g) => (
                <li key={g.id}>
                  <Link href={`/invites/${g.id}`} className="flex items-start gap-3 p-4">
                    <Avatar text={((g.first_name[0] ?? "") + (g.last_name[0] ?? "")).toUpperCase()} />
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">
                        {g.first_name} {g.last_name} {g.is_vip && <span className="text-gold-500">★</span>}
                      </div>
                      <div className="truncate text-[12.5px] text-muted">{[g.title_function, g.organization].filter(Boolean).join(" · ")}</div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <Badge tone={INVITATION_STATUS[g.invitation_status].tone}>{INVITATION_STATUS[g.invitation_status].label}</Badge>
                        <Badge tone={ATTENDANCE[g.attendance].tone}>{ATTENDANCE[g.attendance].label}</Badge>
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
        <Pagination page={page} total={list.count ?? 0} pageSize={PAGE_SIZE} />
      </Card>
    </ModulePage>
  );
}
