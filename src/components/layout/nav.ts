import type { AppRole } from "@/lib/auth/roles";

export type NavItem = { href: string; label: string; icon: string; roles?: AppRole[] };

/**
 * Seuls les modules réellement développés figurent ici.
 * Chaque phase ajoute ses entrées.
 */
export const NAV_GROUPS: NavItem[][] = [
  [{ href: "/tableau-de-bord", label: "Tableau de bord", icon: "layout-dashboard" }],
  [{ href: "/parametres", label: "Paramètres et utilisateurs", icon: "settings" }],
];
