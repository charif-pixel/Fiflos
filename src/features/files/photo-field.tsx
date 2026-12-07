"use client";

import { useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { uploadFile } from "./client";

/** Champ photo : envoi immédiat vers le stockage, chemin transmis au formulaire via un champ caché. */
export function PhotoField({ editionId, folder, initialPath, initialUrl, name = "photo_path" }: { editionId: string; folder: string; initialPath?: string | null; initialUrl?: string | null; name?: string }) {
  const [path, setPath] = useState(initialPath ?? "");
  const [preview, setPreview] = useState(initialUrl ?? "");
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex items-center gap-4">
      <input type="hidden" name={name} value={path} />
      <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-surface">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {preview ? <img src={preview} alt="" className="size-full object-cover" /> : <ImagePlus className="size-6 text-muted" />}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line bg-white px-3 text-[13px] font-medium hover:bg-surface">
          {busy && <Loader2 className="size-4 animate-spin" />}
          {path ? "Changer la photo" : "Ajouter une photo"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (file.size > 10 * 1024 * 1024) return toast.error("Image trop volumineuse (10 Mo maximum).");
              setBusy(true);
              try {
                const up = await uploadFile("photos", editionId, folder, file);
                setPath(up.path);
                setPreview(URL.createObjectURL(file));
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Envoi impossible.");
              } finally {
                setBusy(false);
                e.target.value = "";
              }
            }}
          />
        </label>
        {path && (
          <button
            type="button"
            onClick={() => {
              setPath("");
              setPreview("");
            }}
            className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-[13px] text-muted hover:text-danger"
          >
            <X className="size-4" /> Retirer
          </button>
        )}
        <span className="w-full text-[12px] text-muted">Facultatif · JPG, PNG ou WebP</span>
      </div>
    </div>
  );
}
