import type { Column } from "@/lib/export";
import { ATTENDANCE, GUEST_CATEGORY, INVITATION_STATUS } from "@/lib/labels";
import type { Database } from "@/types/database";

type Guest = Database["public"]["Tables"]["guests"]["Row"];

export const GUEST_COLUMNS: Column<Guest>[] = [
  { header: "Nom", value: (g) => g.last_name },
  { header: "Prénom", value: (g) => g.first_name },
  { header: "Fonction", value: (g) => g.title_function, width: 30 },
  { header: "Organisation", value: (g) => g.organization, width: 30 },
  { header: "Pays", value: (g) => g.country },
  { header: "Catégorie", value: (g) => GUEST_CATEGORY[g.category].label },
  { header: "E-mail", value: (g) => g.email, width: 30 },
  { header: "Téléphone", value: (g) => g.phone },
  { header: "Invitation", value: (g) => INVITATION_STATUS[g.invitation_status].label },
  { header: "Présence", value: (g) => ATTENDANCE[g.attendance].label },
  { header: "Personnalité", value: (g) => (g.is_vip ? "Oui" : "Non") },
  { header: "Observations", value: (g) => g.notes, width: 40 },
];
