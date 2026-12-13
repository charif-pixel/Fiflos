import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/session";
import { ACCESS } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { XLSX_TYPE, fileResponse, slug, toXlsx, type Column } from "@/lib/export";
import { displayName, formatDateTime } from "@/lib/format";
import { ATTENDANCE, CONFIDENTIALITY, CONFIRMATION, DOCUMENT_TYPE, EXPENSE_STATUS, GUEST_CATEGORY, INVITATION_STATUS, MEDIA_CATEGORY, PRIORITY, RECEPTION, SESSION_STATUS, SESSION_TYPE, TASK_STATUS } from "@/lib/labels";

type Row = Record<string, unknown>;
const col = (header: string, value: (r: Row) => unknown, width?: number): Column<Row> => ({ header, value: (r) => (value(r) as string | number | null | undefined) ?? "", width });
const lab = (map: Record<string, { label: string }>, k: unknown) => map[k as string]?.label ?? String(k ?? "");
const name = (p: unknown) => (p ? displayName(p as { full_name: string | null; email: string }) : "");

/** Sauvegarde lisible d'une édition : un onglet par module, limité à ce que le rôle peut voir (RLS). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentProfile();
  if (!me?.is_active || !ACCESS.archives.view.includes(me.role)) return new Response("Accès refusé", { status: 403 });
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new Response("Édition invalide", { status: 400 });
  const supabase = await createClient();
  const { data: edition } = await supabase.from("editions").select("*").eq("id", id).maybeSingle();
  if (!edition) return new Response("Édition introuvable", { status: 404 });

  const q = async (table: string, select: string, order = "created_at") => {
    const { data } = await supabase.from(table as "guests").select(select).eq("edition_id", id).order(order).limit(20000);
    return (data ?? []) as unknown as Row[];
  };
  const [guests, protocol, speakers, sessions, tasks, incidents, expenses, documents, media, commissions] = await Promise.all([
    q("guests", "*", "last_name"),
    q("protocol_profiles", "*, guests(first_name, last_name)", "precedence_rank"),
    q("speakers", "*", "full_name"),
    q("sessions", "*, rooms(name), session_speakers(role, speaking_order, speakers(full_name))", "starts_at"),
    q("tasks", "*, assignee:profiles!tasks_assignee_id_fkey(full_name, email), commissions(name)", "due_date"),
    q("incidents", "*, reporter:profiles!incidents_reported_by_fkey(full_name, email), assignee:profiles!incidents_assignee_id_fkey(full_name, email)"),
    q("expenses", "*, budget_categories(name), suppliers(name)"),
    q("documents", "*"),
    q("media_files", "*"),
    q("commissions", "*, lead:profiles!commissions_lead_id_fkey(full_name, email), commission_members(profile_id)", "name"),
  ]);

  const sheets = [
    {
      name: "Édition",
      rows: [edition as unknown as Row],
      columns: [col("Nom", (r) => r.name, 30), col("Année", (r) => r.year), col("Thème", (r) => r.theme, 40), col("Lieu", (r) => r.venue), col("Ville", (r) => r.city), col("Pays", (r) => r.country), col("Début", (r) => r.start_date), col("Fin", (r) => r.end_date), col("Statut", (r) => r.status)],
    },
    { name: "Commissions", rows: commissions, columns: [col("Commission", (r) => r.name, 30), col("Responsable", (r) => name(r.lead)), col("Membres", (r) => (r.commission_members as unknown[]).length), col("Description", (r) => r.description, 40)] },
    {
      name: "Invités",
      rows: guests,
      columns: [
        col("Nom", (r) => r.last_name),
        col("Prénom", (r) => r.first_name),
        col("Fonction", (r) => r.title_function, 30),
        col("Organisation", (r) => r.organization, 30),
        col("Pays", (r) => r.country),
        col("Catégorie", (r) => lab(GUEST_CATEGORY, r.category)),
        col("E-mail", (r) => r.email, 28),
        col("Téléphone", (r) => r.phone),
        col("Invitation", (r) => lab(INVITATION_STATUS, r.invitation_status)),
        col("Présence", (r) => lab(ATTENDANCE, r.attendance)),
        col("Personnalité", (r) => (r.is_vip ? "Oui" : "Non")),
        col("Notes", (r) => r.notes, 40),
      ],
    },
    {
      name: "Protocole",
      rows: protocol,
      columns: [
        col("Rang", (r) => r.precedence_rank),
        col("Personnalité", (r) => {
          const g = r.guests as { first_name: string; last_name: string } | null;
          return g ? `${g.first_name} ${g.last_name}`.trim() : "";
        }, 28),
        col("Titre officiel", (r) => r.official_title, 34),
        col("Délégation", (r) => r.delegation_name),
        col("Arrivée", (r) => (r.arrival_at ? formatDateTime(r.arrival_at as string) : "")),
        col("Départ", (r) => (r.departure_at ? formatDateTime(r.departure_at as string) : "")),
        col("Chauffeur", (r) => r.driver_name),
        col("Hébergement", (r) => r.accommodation),
        col("Placement", (r) => [r.seating_zone, r.seat_number].filter(Boolean).join(" · ")),
        col("Accueil", (r) => lab(RECEPTION, r.reception_status)),
      ],
    },
    {
      name: "Intervenants",
      rows: speakers,
      columns: [col("Nom", (r) => r.full_name, 28), col("Fonction", (r) => r.title_function, 30), col("Institution", (r) => r.institution, 30), col("Pays", (r) => r.country), col("Thème", (r) => r.topic, 36), col("E-mail", (r) => r.email), col("Téléphone", (r) => r.phone), col("Statut", (r) => lab(CONFIRMATION, r.confirmation_status)), col("Biographie", (r) => r.bio, 60)],
    },
    {
      name: "Programme",
      rows: sessions,
      columns: [
        col("Début (GMT)", (r) => formatDateTime(r.starts_at as string)),
        col("Fin (GMT)", (r) => formatDateTime(r.ends_at as string)),
        col("Titre", (r) => r.title, 40),
        col("Type", (r) => lab(SESSION_TYPE, r.type)),
        col("Salle", (r) => (r.rooms as { name: string } | null)?.name),
        col("Statut", (r) => lab(SESSION_STATUS, r.status)),
        col("Intervenants", (r) =>
          (r.session_speakers as { role: string; speaking_order: number; speakers: { full_name: string } | null }[])
            .sort((a, b) => a.speaking_order - b.speaking_order)
            .map((x) => `${x.speakers?.full_name ?? ""}${x.role === "moderateur" ? " (modération)" : ""}`)
            .join(" ; "),
        50),
      ],
    },
    {
      name: "Tâches",
      rows: tasks,
      columns: [
        col("Tâche", (r) => r.title, 40),
        col("Commission", (r) => (r.commissions as { name: string } | null)?.name),
        col("Responsable", (r) => name(r.assignee)),
        col("Échéance", (r) => r.due_date),
        col("Priorité", (r) => lab(PRIORITY, r.priority)),
        col("Statut", (r) => lab(TASK_STATUS, r.status)),
        col("Bloquée", (r) => (r.is_blocked ? `Oui — ${r.blocked_reason ?? ""}` : "Non")),
        col("Terminée le", (r) => (r.completed_at ? formatDateTime(r.completed_at as string) : "")),
      ],
    },
    {
      name: "Urgences",
      rows: incidents,
      columns: [col("Objet", (r) => r.title, 40), col("Gravité", (r) => r.severity), col("Statut", (r) => r.status), col("Signalée par", (r) => name(r.reporter)), col("Responsable", (r) => name(r.assignee)), col("Signalée le", (r) => formatDateTime(r.created_at as string)), col("Résolution", (r) => r.resolution, 40)],
    },
    ...(ACCESS.budget.view.includes(me.role)
      ? [
          {
            name: "Dépenses",
            rows: expenses,
            columns: [col("Libellé", (r) => r.label, 36), col("Montant", (r) => Number(r.amount)), col("Statut", (r) => lab(EXPENSE_STATUS, r.status)), col("Catégorie", (r) => (r.budget_categories as { name: string } | null)?.name), col("Fournisseur", (r) => (r.suppliers as { name: string } | null)?.name), col("Engagée le", (r) => r.committed_at), col("Payée le", (r) => r.paid_at)],
          },
        ]
      : []),
    {
      name: "Documents",
      rows: documents,
      columns: [col("Titre", (r) => r.title, 40), col("Type", (r) => lab(DOCUMENT_TYPE, r.type)), col("Référence", (r) => r.reference), col("Date", (r) => r.document_date), col("Confidentialité", (r) => lab(CONFIDENTIALITY, r.confidentiality)), col("Fichier", (r) => r.file_name, 30), col("Archivé", (r) => (r.is_archived ? "Oui" : "Non"))],
    },
    { name: "Médiathèque", rows: media, columns: [col("Titre", (r) => r.title, 40), col("Catégorie", (r) => lab(MEDIA_CATEGORY, r.category)), col("Fichier", (r) => r.file_name, 30), col("Mots-clés", (r) => (r.tags as string[]).join(", ")), col("Ajouté le", (r) => formatDateTime(r.created_at as string))] },
  ];
  const buf = await toXlsx(sheets as never);
  return fileResponse(buf, `filfos-${slug(edition.name)}-sauvegarde.xlsx`, XLSX_TYPE);
}
