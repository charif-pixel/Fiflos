"use server";

import { z } from "zod";
import { requireProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/actions";

const BUCKETS = ["photos", "attachments", "media", "documents", "receipts"] as const;
export type Bucket = (typeof BUCKETS)[number];

/** URL signée (10 min) : les règles d'accès du stockage s'appliquent à l'utilisateur connecté. */
export async function signedUrl(bucket: Bucket, path: string, downloadName?: string): Promise<ActionResult<{ url: string }>> {
  await requireProfile();
  if (!BUCKETS.includes(bucket) || !z.string().min(3).max(500).safeParse(path).success) return { ok: false, error: "Fichier invalide." };
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 600, downloadName ? { download: downloadName } : undefined);
  if (error || !data) return { ok: false, error: "Fichier introuvable ou accès refusé." };
  return { ok: true, data: { url: data.signedUrl } };
}

/** Plusieurs URL signées d'un coup (miniatures). */
export async function signedUrls(bucket: Bucket, paths: string[]): Promise<Record<string, string>> {
  await requireProfile();
  if (!BUCKETS.includes(bucket) || paths.length === 0) return {};
  const supabase = await createClient();
  const { data } = await supabase.storage.from(bucket).createSignedUrls(paths.slice(0, 200), 3600);
  const out: Record<string, string> = {};
  data?.forEach((d) => {
    if (d.signedUrl && d.path) out[d.path] = d.signedUrl;
  });
  return out;
}
