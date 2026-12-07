import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export type Edition = Database["public"]["Tables"]["editions"]["Row"];
export const EDITION_COOKIE = "filfos_edition";

export const EDITION_STATUS_LABELS: Record<Edition["status"], string> = {
  preparation: "En préparation",
  active: "En cours",
  archived: "Archivée",
};

export const listEditions = cache(async (): Promise<Edition[]> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("editions")
    .select("*")
    .order("year", { ascending: false })
    .order("created_at", { ascending: false });
  return data ?? [];
});

/** Édition sélectionnée : cookie si valide, sinon l'édition « en cours », sinon la plus récente. */
export const getActiveEdition = cache(async (): Promise<Edition | null> => {
  const editions = await listEditions();
  if (editions.length === 0) return null;
  const chosen = (await cookies()).get(EDITION_COOKIE)?.value;
  return editions.find((e) => e.id === chosen) ?? editions.find((e) => e.is_current) ?? editions[0];
});
