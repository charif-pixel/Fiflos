import "server-only";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

/** URL signées (1 h) pour un ensemble de chemins d'un compartiment. */
export async function signMany(supabase: Client, bucket: string, paths: (string | null | undefined)[]) {
  const list = [...new Set(paths.filter((p): p is string => !!p))];
  if (!list.length) return {} as Record<string, string>;
  const { data } = await supabase.storage.from(bucket).createSignedUrls(list, 3600);
  const out: Record<string, string> = {};
  data?.forEach((d) => d.path && d.signedUrl && (out[d.path] = d.signedUrl));
  return out;
}
