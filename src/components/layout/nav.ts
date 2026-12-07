import type { AppRole } from "@/lib/auth/roles";
import { ACCESS } from "@/lib/access";

export type NavItem = { href: string; label: string; icon: string; roles?: AppRole[] };

export const NAV_GROUPS: NavItem[][] = [
  [
    { href: "/tableau-de-bord", label: "Tableau de bord", icon: "dashboard" },
    { href: "/notifications", label: "Notifications", icon: "bell" },
  ],
  [
    { href: "/invites", label: "Invités et participants", icon: "users", roles: ACCESS.guests.view },
    { href: "/protocole", label: "Protocole", icon: "landmark", roles: ACCESS.protocol.view },
    { href: "/intervenants", label: "Intervenants et panélistes", icon: "mic", roles: ACCESS.speakers.view },
    { href: "/programme", label: "Programme", icon: "calendar", roles: ACCESS.program.view },
  ],
  [
    { href: "/taches", label: "Gestion des tâches", icon: "tasks", roles: ACCESS.tasks.view },
    { href: "/preparatifs", label: "Préparatifs et urgences", icon: "alert", roles: ACCESS.preparations.view },
  ],
  [
    { href: "/mediatheque", label: "Médiathèque", icon: "image", roles: ACCESS.media.view },
    { href: "/budget", label: "Budget et dépenses", icon: "wallet", roles: ACCESS.budget.view },
    { href: "/documents", label: "Documents administratifs", icon: "file", roles: ACCESS.documents.view },
    { href: "/archives", label: "Archives", icon: "archive", roles: ACCESS.archives.view },
  ],
  [{ href: "/parametres", label: "Paramètres et utilisateurs", icon: "settings" }],
];
