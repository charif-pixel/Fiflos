import { getCurrentProfile } from "@/lib/auth/session";
import { XLSX_TYPE, fileResponse, toXlsx } from "@/lib/export";

/** Modèle d'import vide (en-têtes uniquement). */
export async function GET() {
  const me = await getCurrentProfile();
  if (!me?.is_active) return new Response("Accès refusé", { status: 403 });
  const headers = ["Nom", "Prénom", "Fonction", "Organisation", "Pays", "Catégorie", "E-mail", "Téléphone", "Invitation", "Présence", "Observations"];
  const buf = await toXlsx([{ name: "Invités", rows: [], columns: headers.map((h) => ({ header: h, value: () => "" })) }]);
  return fileResponse(buf, "modele-import-invites.xlsx", XLSX_TYPE);
}
