import type { AppRole } from "@/lib/auth/roles";
import type { Database } from "@/types/database";

export type DocType = Database["public"]["Enums"]["document_type"];

/** Miroir de public.can_edit_document : types qu'un rôle peut créer ou modifier. */
export function editableTypes(role: AppRole): DocType[] | "all" {
  if (role === "admin" || role === "direction") return "all";
  if (role === "protocol") return ["invitation", "lettre_officielle", "document_protocolaire"];
  if (role === "finance") return ["contrat", "convention"];
  return [];
}

export function canEditType(role: AppRole, t: DocType) {
  const e = editableTypes(role);
  return e === "all" || e.includes(t);
}
