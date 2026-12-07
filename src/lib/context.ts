import "server-only";
import { redirect } from "next/navigation";
import { requireProfile, type Profile } from "@/lib/auth/session";
import { getActiveEdition, type Edition } from "@/lib/editions";
import type { AppRole } from "@/lib/auth/roles";

export type PageContext = { me: Profile; edition: Edition | null; readOnly: boolean };

/** Profil + édition active ; redirige si le rôle n'a pas accès au module. */
export async function pageContext(viewRoles?: AppRole[]): Promise<PageContext> {
  const me = await requireProfile();
  if (viewRoles && !viewRoles.includes(me.role)) redirect("/tableau-de-bord?acces=refuse");
  const edition = await getActiveEdition();
  return { me, edition, readOnly: !edition || edition.status === "archived" };
}

export const PAGE_SIZE = 25;

export function pageParams(sp: Record<string, string | string[] | undefined>) {
  const one = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() || "";
  };
  const page = Math.max(1, Number.parseInt(one("page") || "1", 10) || 1);
  return { one, page, from: (page - 1) * PAGE_SIZE, to: page * PAGE_SIZE - 1 };
}

/** Échappe une saisie utilisateur pour un filtre ilike PostgREST. */
export function likeTerm(q: string) {
  return `%${q.replace(/[%_\\,()*]/g, " ").trim()}%`;
}
