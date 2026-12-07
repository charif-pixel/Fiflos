import type { Metadata } from "next";
import Link from "next/link";
import { Download, Landmark } from "lucide-react";
import { Badge, Card, EmptyState, buttonClass } from "@/components/ui";
import { FilterSelect, SearchBox } from "@/components/ui/filters";
import { ModulePage } from "@/components/layout/module";
import { ACCESS } from "@/lib/access";
import { pageContext, pageParams } from "@/lib/context";
import { ATTENDANCE, RECEPTION, options } from "@/lib/labels";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { listPersonalities } from "@/features/protocol/queries";
import { ReceptionSelect } from "@/features/protocol/ui";

export const metadata: Metadata = { title: "Protocole" };

export default async function ProtocolPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { me, edition, readOnly } = await pageContext(ACCESS.protocol.view);
  if (!edition) return <ModulePage title="Protocole" edition={null}>{null}</ModulePage>;
  const { one } = pageParams(await searchParams);
  const supabase = await createClient();
  const rows = await listPersonalities(supabase, edition.id, one("q"), one("accueil"));
  const canEdit = !readOnly && ACCESS.protocol.edit.includes(me.role);
  const all = await listPersonalities(supabase, edition.id);
  const count = (s: string) => all.filter((r) => (r.pp?.reception_status ?? "prevu") === s).length;

  return (
    <ModulePage
      title="Protocole"
      edition={edition}
      actions={
        <a href="/api/export/protocole" className={buttonClass("secondary")}>
          <Download /> Exporter (Excel)
        </a>
      }
    >
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {(["prevu", "en_route", "accueilli", "installe", "parti"] as const).map((s) => (
          <Card key={s} className="p-4">
            <div className="text-[12.5px] text-muted">{RECEPTION[s].label}</div>
            <div className="tabular mt-1 text-[24px] font-semibold text-navy-900">{count(s)}</div>
          </Card>
        ))}
      </div>
      <Card>
        <div className="flex flex-col gap-2 border-b border-line p-4 md:flex-row">
          <SearchBox placeholder="Nom, délégation, organisation…" className="md:w-80" />
          <FilterSelect param="accueil" label="Statut d'accueil" allLabel="Tous statuts d'accueil" options={options(RECEPTION)} />
        </div>
        {rows.length === 0 ? (
          <EmptyState
            icon={<Landmark />}
            title="Aucune personnalité"
            description="Les invités de catégorie Ministre, Ambassadeur ou Organisation internationale, ou marqués « personnalité », apparaissent ici."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-line bg-[#fafbfc] text-[11.5px] tracking-wide text-muted uppercase">
                  <th className="px-4 py-3 font-medium">Rang</th>
                  <th className="px-4 py-3 font-medium">Personnalité</th>
                  <th className="px-4 py-3 font-medium">Délégation</th>
                  <th className="px-4 py-3 font-medium">Arrivée</th>
                  <th className="px-4 py-3 font-medium">Transport</th>
                  <th className="px-4 py-3 font-medium">Hébergement</th>
                  <th className="px-4 py-3 font-medium">Placement</th>
                  <th className="px-4 py-3 font-medium">Accueil</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-[#f0f2f5] align-top last:border-0">
                    <td className="tabular px-4 py-3 font-semibold text-navy-900">{r.pp?.precedence_rank ?? "—"}</td>
                    <td className="px-4 py-3">
                      <Link href={`/protocole/${r.id}`} className="font-medium text-ink hover:underline">
                        {r.first_name} {r.last_name}
                      </Link>
                      <div className="text-[12px] text-muted">{r.pp?.official_title ?? r.title_function ?? "—"}</div>
                      <Badge tone={ATTENDANCE[r.attendance].tone} className="mt-1">
                        {ATTENDANCE[r.attendance].label}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">{r.pp?.delegation_name ?? r.country ?? "—"}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {r.pp?.arrival_at ? formatDateTime(r.pp.arrival_at) : "—"}
                      {r.pp?.arrival_place && <div className="text-[12px] text-muted">{r.pp.arrival_place}</div>}
                    </td>
                    <td className="px-4 py-3">
                      {r.pp?.driver_name ?? "—"}
                      {r.pp?.driver_phone && <div className="text-[12px] text-muted">{r.pp.driver_phone}</div>}
                    </td>
                    <td className="px-4 py-3">{r.pp?.accommodation ?? "—"}</td>
                    <td className="px-4 py-3">{[r.pp?.seating_zone, r.pp?.seat_number].filter(Boolean).join(" · ") || "—"}</td>
                    <td className="px-4 py-3">
                      {canEdit ? (
                        <ReceptionSelect guestId={r.id} value={r.pp?.reception_status ?? "prevu"} />
                      ) : (
                        <Badge tone={RECEPTION[r.pp?.reception_status ?? "prevu"].tone}>{RECEPTION[r.pp?.reception_status ?? "prevu"].label}</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </ModulePage>
  );
}
