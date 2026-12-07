import { getCurrentProfile } from "@/lib/auth/session";
import { ACCESS } from "@/lib/access";
import { getActiveEdition } from "@/lib/editions";
import { createClient } from "@/lib/supabase/server";
import { XLSX_TYPE, fileResponse, slug, toXlsx } from "@/lib/export";
import { formatDateTime } from "@/lib/format";
import { RECEPTION } from "@/lib/labels";
import { listPersonalities } from "@/features/protocol/queries";

export async function GET() {
  const me = await getCurrentProfile();
  if (!me?.is_active || !ACCESS.protocol.view.includes(me.role)) return new Response("Accès refusé", { status: 403 });
  const edition = await getActiveEdition();
  if (!edition) return new Response("Aucune édition", { status: 404 });
  const rows = await listPersonalities(await createClient(), edition.id);
  type R = (typeof rows)[number];
  const columns = [
    { header: "Rang", value: (r: R) => r.pp?.precedence_rank ?? "" },
    { header: "Nom", value: (r: R) => `${r.first_name} ${r.last_name}`.trim(), width: 28 },
    { header: "Titre officiel", value: (r: R) => r.pp?.official_title ?? r.title_function, width: 34 },
    { header: "Délégation", value: (r: R) => r.pp?.delegation_name },
    { header: "Arrivée", value: (r: R) => (r.pp?.arrival_at ? formatDateTime(r.pp.arrival_at) : "") },
    { header: "Lieu d'arrivée", value: (r: R) => r.pp?.arrival_place },
    { header: "Départ", value: (r: R) => (r.pp?.departure_at ? formatDateTime(r.pp.departure_at) : "") },
    { header: "Transport", value: (r: R) => r.pp?.transport_mode },
    { header: "Chauffeur", value: (r: R) => r.pp?.driver_name },
    { header: "Tél. chauffeur", value: (r: R) => r.pp?.driver_phone },
    { header: "Véhicule", value: (r: R) => r.pp?.vehicle },
    { header: "Hébergement", value: (r: R) => r.pp?.accommodation },
    { header: "Chambre", value: (r: R) => r.pp?.room_details },
    { header: "Zone", value: (r: R) => r.pp?.seating_zone },
    { header: "Siège", value: (r: R) => r.pp?.seat_number },
    { header: "Accueil", value: (r: R) => RECEPTION[r.pp?.reception_status ?? "prevu"].label },
    { header: "Instructions", value: (r: R) => r.pp?.special_instructions, width: 40 },
  ];
  return fileResponse(await toXlsx([{ name: "Protocole", rows, columns: columns as never }]), `protocole-${slug(edition.name)}.xlsx`, XLSX_TYPE);
}
