import type { Metadata } from "next";
import Link from "next/link";
import { Folder, Images } from "lucide-react";
import { Card, EmptyState, cn } from "@/components/ui";
import { FilterSelect, SearchBox } from "@/components/ui/filters";
import { ModulePage } from "@/components/layout/module";
import { ACCESS } from "@/lib/access";
import { pageContext, pageParams } from "@/lib/context";
import { MEDIA_CATEGORY, MEDIA_VISIBILITY, options } from "@/lib/labels";
import { displayName } from "@/lib/format";
import { signMany } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";
import { FolderManager, MediaCard, UploadMediaButton, type MediaItem } from "@/features/media/ui";

export const metadata: Metadata = { title: "Médiathèque" };

export default async function MediaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { me, edition, readOnly } = await pageContext(ACCESS.media.view);
  if (!edition) return <ModulePage title="Médiathèque" edition={null}>{null}</ModulePage>;
  const { one } = pageParams(await searchParams);
  const supabase = await createClient();
  const canEdit = !readOnly && ACCESS.media.edit.includes(me.role);
  const [filesRes, foldersRes] = await Promise.all([
    supabase.from("media_files").select("*, profiles(full_name, email)").eq("edition_id", edition.id).order("created_at", { ascending: false }).limit(2000),
    supabase.from("media_folders").select("id, name").eq("edition_id", edition.id).order("name"),
  ]);
  const all = filesRes.data ?? [];
  const folders = foldersRes.data ?? [];
  const folder = one("dossier");
  const q = one("q").toLowerCase();
  let rows = all;
  if (folder === "aucun") rows = rows.filter((f) => !f.folder_id);
  else if (folder) rows = rows.filter((f) => f.folder_id === folder);
  if (one("categorie")) rows = rows.filter((f) => f.category === one("categorie"));
  if (one("visibilite")) rows = rows.filter((f) => f.visibility === one("visibilite"));
  if (q) rows = rows.filter((f) => [f.title, f.description, f.file_name, ...f.tags].some((v) => (v ?? "").toLowerCase().includes(q)));
  const shown = rows.slice(0, 120);
  const thumbs = await signMany(supabase, "media", shown.filter((f) => f.mime_type?.startsWith("image/")).map((f) => f.file_path));
  const items: MediaItem[] = shown.map((f) => ({
    id: f.id,
    title: f.title,
    description: f.description,
    category: f.category,
    visibility: f.visibility,
    folder_id: f.folder_id,
    tags: f.tags,
    file_path: f.file_path,
    file_name: f.file_name,
    mime_type: f.mime_type,
    size: f.size,
    created_at: f.created_at,
    thumb: thumbs[f.file_path] ?? null,
    author: f.profiles ? displayName(f.profiles) : "—",
  }));
  const folderOpts = folders.map((f) => ({ id: f.id, label: f.name }));
  const canRestrictDirection = me.role === "admin";
  const href = (d: string) => {
    const p = new URLSearchParams();
    if (d) p.set("dossier", d);
    for (const k of ["q", "categorie", "visibilite"]) if (one(k)) p.set(k, one(k));
    return `/mediatheque${p.size ? `?${p}` : ""}`;
  };

  return (
    <ModulePage title="Médiathèque" edition={edition} actions={canEdit && <UploadMediaButton editionId={edition.id} folders={folderOpts} defaultFolder={folder && folder !== "aucun" ? folder : ""} canRestrictDirection={canRestrictDirection} />}>
      <div className="grid gap-5 lg:grid-cols-[230px_1fr]">
        <Card className="h-fit p-2">
          <nav aria-label="Dossiers" className="flex gap-1 overflow-x-auto lg:flex-col">
            {[{ id: "", name: "Tous les fichiers", count: all.length }, ...folders.map((f) => ({ id: f.id, name: f.name, count: all.filter((x) => x.folder_id === f.id).length })), { id: "aucun", name: "Hors dossier", count: all.filter((x) => !x.folder_id).length }].map((f) => (
              <Link
                key={f.id || "all"}
                href={href(f.id)}
                aria-current={folder === f.id ? "page" : undefined}
                className={cn("flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-[13px]", folder === f.id ? "bg-navy-900 font-medium text-white" : "hover:bg-surface")}
              >
                <Folder className="size-4 shrink-0" />
                <span className="flex-1 truncate">{f.name}</span>
                <span className="tabular text-[12px] opacity-70">{f.count}</span>
              </Link>
            ))}
          </nav>
          <div className="mt-2 flex flex-wrap gap-1 border-t border-line px-1 pt-2">
            <FolderManager canEdit={canEdit} folders={folders.map((f) => ({ id: f.id, label: f.name, count: all.filter((x) => x.folder_id === f.id).length }))} />
          </div>
        </Card>
        <div className="flex min-w-0 flex-col gap-4">
          <Card className="flex flex-col gap-2 p-4 md:flex-row md:flex-wrap">
            <SearchBox placeholder="Titre, mot-clé, nom de fichier…" className="md:w-72" />
            <FilterSelect param="categorie" label="Catégorie" allLabel="Toutes catégories" options={options(MEDIA_CATEGORY)} />
            <FilterSelect param="visibilite" label="Visibilité" allLabel="Toutes visibilités" options={options(MEDIA_VISIBILITY)} />
          </Card>
          {items.length === 0 ? (
            <Card>
              <EmptyState icon={<Images />} title={all.length ? "Aucun fichier pour ces critères" : "Médiathèque vide"} description={canEdit ? "Ajoutez photos, vidéos, affiches, logos, visuels de panels, communiqués et présentations." : "Les contenus partagés par l'équipe communication apparaîtront ici."} />
            </Card>
          ) : (
            <>
              <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-4">
                {items.map((it) => (
                  <MediaCard key={it.id} item={it} folders={folderOpts} canEdit={canEdit} canRestrictDirection={canRestrictDirection} />
                ))}
              </ul>
              {rows.length > shown.length && <p className="text-center text-[12.5px] text-muted">{rows.length - shown.length} fichier(s) supplémentaire(s) : affinez la recherche.</p>}
            </>
          )}
        </div>
      </div>
    </ModulePage>
  );
}
