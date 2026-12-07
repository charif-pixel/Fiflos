import type { Database } from "@/types/database";

export type AppRole = Database["public"]["Enums"]["app_role"];

export const ROLES: AppRole[] = [
  "admin",
  "direction",
  "commission_lead",
  "member",
  "protocol",
  "finance",
  "communication",
];

export const ROLE_LABELS: Record<AppRole, string> = {
  admin: "Administrateur général",
  direction: "Direction",
  commission_lead: "Responsable de commission",
  member: "Membre d'équipe",
  protocol: "Protocole",
  finance: "Finance",
  communication: "Communication",
};

export const ROLE_DESCRIPTIONS: Record<AppRole, string> = {
  admin: "Accès complet, gestion des comptes et des éditions.",
  direction: "Supervision globale de l'organisation.",
  commission_lead: "Gestion de sa commission et de ses membres.",
  member: "Accès aux missions qui lui sont attribuées.",
  protocol: "Accès aux données protocolaires autorisées.",
  finance: "Accès au budget et aux dépenses.",
  communication: "Accès à la médiathèque et aux contenus autorisés.",
};

/** Permissions applicatives (miroir des règles RLS, qui restent la référence). */
export const can = {
  manageUsers: (r: AppRole) => r === "admin",
  viewUsers: (r: AppRole) => r === "admin" || r === "direction",
  manageEditions: (r: AppRole) => r === "admin",
  manageCommissions: (r: AppRole) => r === "admin" || r === "direction",
  viewAudit: (r: AppRole) => r === "admin" || r === "direction",
};

export function isRole(value: unknown): value is AppRole {
  return typeof value === "string" && (ROLES as string[]).includes(value);
}
