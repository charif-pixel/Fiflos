"use client";

import { useState, type ReactNode } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { buttonClass } from "@/components/ui";
import { signedUrl, type Bucket } from "./actions";

export type Uploaded = { path: string; name: string; size: number; mime: string };

/** Envoi direct navigateur → stockage (règles d'accès appliquées). Chemin : <édition>/<dossier>/<uuid>-<nom>. */
export async function uploadFile(bucket: Bucket, editionId: string, folder: string, file: File): Promise<Uploaded> {
  const safe = file.name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .slice(-80);
  const path = `${editionId}/${folder}/${crypto.randomUUID()}-${safe}`;
  const supabase = createClient();
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type || undefined, upsert: false });
  if (error) {
    if (/size|exceed/i.test(error.message)) throw new Error("Fichier trop volumineux.");
    throw new Error("Envoi du fichier refusé ou impossible.");
  }
  return { path, name: file.name, size: file.size, mime: file.type };
}

export function FileButton({
  bucket,
  path,
  name,
  children,
  download = true,
  className,
}: {
  bucket: Bucket;
  path: string;
  name: string;
  children?: ReactNode;
  download?: boolean;
  className?: string;
}) {
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      className={className ?? buttonClass("ghost", "sm")}
      onClick={async () => {
        setPending(true);
        const res = await signedUrl(bucket, path, download ? name : undefined);
        setPending(false);
        if (res.ok && res.data) window.open(res.data.url, "_blank", "noopener");
        else toast.error(res.ok ? "Fichier indisponible." : res.error);
      }}
    >
      {pending ? <Loader2 className="animate-spin" /> : <Download />}
      {children ?? name}
    </button>
  );
}

export function formatSize(bytes: number | null | undefined) {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / 1024 / 1024).toFixed(1)} Mo`;
}
