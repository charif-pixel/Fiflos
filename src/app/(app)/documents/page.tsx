import type { Metadata } from "next";
import { FileText } from "lucide-react";
import { Badge, Card, EmptyState } from "@/components/ui";
import { FilterSelect, SearchBox, TabLinks } from "@/components/ui/filters";
import { ModulePage } from "@/components/layout/module";
import { ACCESS } from "@/lib/access";
import { pageContext, pageParams } from "@/lib/context";
import { CONFIDENTIALITY, DOCUMENT_TYPE, options } from "@/lib/labels";
import { displayName, formatDate, formatSize } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { FileButton } from "@/features/files/client";
import { DocumentActions, UploadDocumentButton } from "@/features/documents/ui";
import { canEditType, editableTypes, type DocType } from "@/features/documents/rules";

export const metadata: Metadata = { title: "Documents administratifs" };

const ALL_TYPES = Object.keys(DOCUMENT_TYPE) as DocType[];

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { me, edition, readOnly } = await pageContext(ACCESS.documents.view);
  if (!edition) return <ModulePage title="Documents administratifs" edition={null}>{null}</ModulePage>;
  const { one } = pageParams(await searchParams);
  const supabase = await createClient();
  const { data } = await supabase.from("documents").select("*, profiles(full_name, email)").eq("edition_id", edition.id).order("created_at", { ascending: false }).limit(3000);
  const all = data ?? [];
  const archivedView = one("vue") === "archives";
  let rows = all.filter((d) => d.is_archived === archivedView);
  const q = one("q").toLowerCase();
  if (q) rows = rows.filter((d) => [d.title, d.reference, d.description, d.file_name].some((v) => (v ?? "").toLowerCase().includes(q)));
  if (one("type")) rows = rows.filter((d) => d.type === one("type"));
  if (one("confidentialite")) rows = rows.filter((d) => d.confidentiality === one("confidentialite"));
  const et = editableTypes(me.role);
  const types = et === "all" ? ALL_TYPES : et;
  const canUpload = !readOnly && types.length > 0;
  const canDelete = !readOnly && ACCESS.documents.remove.includes(me.role);

  return (
    <ModulePage title="Documents administratifs" edition={edition} actions={canUpload && <UploadDocumentButton editionId={edition.id} types={types} />}>
      <TabLinks
        param="vue"
        tabs={[
          { value: "", label: "Documents en cours", count: all.filter((d) => !d.is_archived).length },
          { value: "archives", label: "Archivés", count: all.filter((d) => d.is_archived).length },
        ]}
      />
      <Card>
        <div className="flex flex-col gap-2 border-b border-line p-4 md:flex-row md:flex-wrap">
          <SearchBox placeholder="Titre, référence, description…" className="md:w-72" />
          <FilterSelect param="type" label="Type" allLabel="Tous types" options={options(DOCUMENT_TYPE)} />
          <FilterSelect param="confidentialite" label="Confidentialité" allLabel="Toute confidentialité" options={options(CONFIDENTIALITY)} />
        </div>
        {rows.length === 0 ? (
          <EmptyState
            icon={<FileText />}
            title={all.length ? "Aucun document pour ces critères" : "Aucun document"}
            description={canUpload ? "Centralisez invitations, lettres officielles, courriers, contrats, conventions, rapports et notes internes." : "Les documents auxquels votre rôle donne accès apparaîtront ici."}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-line bg-[#fafbfc] text-[11.5px] tracking-wide text-muted uppercase">
                  <th className="px-4 py-3 font-medium">Document</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Accès</th>
                  <th className="px-4 py-3 font-medium">Ajouté par</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => (
                  <tr key={d.id} className="border-b border-[#f0f2f5] align-top last:border-0 hover:bg-surface">
                    <td className="max-w-sm px-4 py-2.5">
                      <p className="font-medium">{d.title}</p>
                      <p className="text-[12px] text-muted">
                        {[d.reference, d.file_name, formatSize(d.size)].filter(Boolean).join(" · ")}
                      </p>
                      {d.description && <p className="mt-0.5 line-clamp-2 text-[12.5px] text-[#344054]">{d.description}</p>}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={DOCUMENT_TYPE[d.type].tone}>{DOCUMENT_TYPE[d.type].label}</Badge>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">{formatDate(d.document_date ?? d.created_at, { day: "numeric", month: "short", year: "numeric" })}</td>
                    <td className="px-4 py-2.5">
                      <Badge tone={CONFIDENTIALITY[d.confidentiality].tone}>{CONFIDENTIALITY[d.confidentiality].label}</Badge>
                    </td>
                    <td className="px-4 py-2.5 text-muted">{d.profiles ? displayName(d.profiles) : "—"}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        <FileButton bucket="documents" path={d.file_path} name={d.file_name}>
                          Télécharger
                        </FileButton>
                        <DocumentActions
                          doc={{ id: d.id, title: d.title, type: d.type, confidentiality: d.confidentiality, reference: d.reference, description: d.description, document_date: d.document_date, is_archived: d.is_archived }}
                          types={types}
                          canEdit={!readOnly && canEditType(me.role, d.type)}
                          canDelete={canDelete}
                        />
                      </div>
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
