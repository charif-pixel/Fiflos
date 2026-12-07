import { z } from "zod";

const opt = (max: number) => z.string().max(max).optional().transform((v) => (v ? v : null));

export const guestSchema = z.object({
  first_name: z.string().max(120).default(""),
  last_name: z.string().min(1, { error: "Nom requis." }).max(120),
  title_function: opt(200),
  organization: opt(200),
  country: opt(120),
  category: z.enum(["ministre", "ambassadeur", "organisation_internationale", "partenaire", "dirigeant", "entrepreneur", "journaliste", "participant", "autre"], {
    error: "Catégorie invalide.",
  }),
  email: z
    .string()
    .max(200)
    .optional()
    .transform((v) => (v ? v.toLowerCase() : null))
    .refine((v) => v === null || z.email().safeParse(v).success, { error: "Adresse e-mail invalide." }),
  phone: opt(60),
  invitation_status: z.enum(["a_inviter", "invite", "relance", "decline"], { error: "Statut invalide." }),
  attendance: z.enum(["en_attente", "confirme", "absent"], { error: "Statut invalide." }),
  is_vip: z.boolean(),
  notes: opt(4000),
  photo_path: opt(500),
});

export type GuestInput = z.infer<typeof guestSchema>;

/** Correspondance souple des en-têtes de fichiers importés. */
export const IMPORT_HEADERS: Record<keyof Omit<GuestInput, "is_vip" | "photo_path">, string[]> = {
  last_name: ["nom", "nom de famille", "last name", "lastname", "name"],
  first_name: ["prenom", "prénom", "first name", "firstname"],
  title_function: ["fonction", "titre", "poste", "title", "function"],
  organization: ["organisation", "institution", "structure", "entreprise", "organization", "company"],
  country: ["pays", "country"],
  category: ["categorie", "catégorie", "category", "type"],
  email: ["email", "e-mail", "courriel", "mail", "adresse e-mail"],
  phone: ["telephone", "téléphone", "tel", "tél", "phone", "mobile"],
  invitation_status: ["invitation", "statut invitation", "statut d'invitation"],
  attendance: ["presence", "présence", "confirmation", "statut"],
  notes: ["observations", "notes", "remarques", "commentaires"],
};

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z]+/g, " ")
    .trim();

export function matchCategory(v: string): GuestInput["category"] {
  const n = norm(v);
  if (!n) return "participant";
  if (n.startsWith("minist")) return "ministre";
  if (n.startsWith("ambassad")) return "ambassadeur";
  if (n.includes("internation") || n.includes("onu") || n.includes("union africaine")) return "organisation_internationale";
  if (n.startsWith("partenaire") || n.startsWith("partner")) return "partenaire";
  if (n.startsWith("dirigeant") || n.startsWith("pdg") || n.startsWith("directeur")) return "dirigeant";
  if (n.startsWith("entrepreneu")) return "entrepreneur";
  if (n.startsWith("journalist") || n.startsWith("presse") || n.startsWith("media")) return "journaliste";
  if (n.startsWith("participant")) return "participant";
  return "autre";
}
export function matchInvitation(v: string): GuestInput["invitation_status"] {
  const n = norm(v);
  if (n.startsWith("relanc")) return "relance";
  if (n.startsWith("declin") || n.startsWith("refus")) return "decline";
  if (n.startsWith("invit") || n.startsWith("envoy")) return "invite";
  return "a_inviter";
}
export function matchAttendance(v: string): GuestInput["attendance"] {
  const n = norm(v);
  if (n.startsWith("confirm") || n === "oui" || n.startsWith("present")) return "confirme";
  if (n.startsWith("absent") || n === "non") return "absent";
  return "en_attente";
}
export function headerKey(h: string): keyof typeof IMPORT_HEADERS | null {
  const n = norm(h);
  for (const [k, list] of Object.entries(IMPORT_HEADERS)) if (list.some((x) => norm(x) === n)) return k as keyof typeof IMPORT_HEADERS;
  return null;
}
