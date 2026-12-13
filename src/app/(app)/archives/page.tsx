import type { Metadata } from "next";
import Link from "next/link";
import { Archive, Download } from "lucide-react";
import { Badge, Card, EmptyState, PageHeader, buttonClass } from "@/components/ui";
import { ACCESS } from "@/lib/access";
import { pageContext } from "@/lib/context";
import { EDITION_STATUS_LABELS, listEditions } from "@/lib/editions";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { ConsultButton } from "@/features/archives/ui";

export const metadata: Metadata = { title: "Archives" };

const COUNTED = [
  ["guests", "Invités"],
  ["speakers", "Intervenants"],
  ["sessions", "Sessions"],
  ["tasks", "Tâches"],
  ["documents", "Documents"],
  ["media_files", "Médias"],
] as const;

export default async function ArchivesPage() {
  const { me, edition } = await pageContext(ACCESS.archives.view);
  const supabase = await createClient();
  const editions = await listEditions();
  const counts = await Promise.all(
    editions.map(async (e) =>
      Object.fromEntries(
        await Promise.all(
          COUNTED.map(async ([t]) => {
            const { count } = await supabase.from(t).select("id", { count: "exact", head: true }).eq("edition_id", e.id);
            return [t, count ?? 0] as const;
          }),
        ),
      ),
    ),
  );
  const tone = { preparation: "gold", active: "success", archived: "muted" } as const;

  return (
    <>
      <PageHeader
        title="Archives"
        subtitle="Toutes les éditions du forum, consultables et exportables"
        actions={
          me.role === "admin" || me.role === "direction" ? (
            <Link href="/parametres/editions" className={buttonClass("secondary")}>
              Gérer les éditions
            </Link>
          ) : undefined
        }
      />
      <div className="flex flex-col gap-4 p-5 md:p-8">
        <p className="text-[13px] text-muted">
          Une édition archivée passe en lecture seule pour tous les modules. Les chiffres ci-dessous correspondent aux éléments visibles par votre rôle.
        </p>
        {editions.length === 0 ? (
          <Card>
            <EmptyState icon={<Archive />} title="Aucune édition" description="Les éditions créées dans Paramètres apparaîtront ici." />
          </Card>
        ) : (
          editions.map((e, i) => (
            <Card key={e.id} className="p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-serif text-[22px] font-bold text-navy-900">{e.name}</h2>
                    <Badge tone={tone[e.status]}>{EDITION_STATUS_LABELS[e.status]}</Badge>
                  </div>
                  <p className="mt-0.5 text-[13px] text-muted">
                    {[e.theme, [e.venue, e.city, e.country].filter(Boolean).join(", "), e.start_date ? `${formatDate(e.start_date)}${e.end_date && e.end_date !== e.start_date ? ` – ${formatDate(e.end_date)}` : ""}` : null]
                      .filter(Boolean)
                      .join(" · ") || e.year}
                  </p>
                  <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
                    {COUNTED.map(([t, label]) => (
                      <div key={t}>
                        <dt className="text-[11.5px] tracking-wide text-muted uppercase">{label}</dt>
                        <dd className="tabular text-[17px] font-semibold text-navy-900">{counts[i][t]}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <ConsultButton id={e.id} active={edition?.id === e.id} />
                  <a href={`/api/export/edition/${e.id}`} className={buttonClass("secondary", "sm")}>
                    <Download /> Export complet (Excel)
                  </a>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>
    </>
  );
}
