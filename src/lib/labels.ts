import type { Database } from "@/types/database";

type E = Database["public"]["Enums"];
export type Tone = "navy" | "gold" | "success" | "warning" | "danger" | "muted";
type LabelMap<K extends string> = Record<K, { label: string; tone: Tone }>;

export const GUEST_CATEGORY: LabelMap<E["guest_category"]> = {
  ministre: { label: "Ministre", tone: "gold" },
  ambassadeur: { label: "Ambassadeur", tone: "gold" },
  organisation_internationale: { label: "Org. internationale", tone: "gold" },
  partenaire: { label: "Partenaire", tone: "navy" },
  dirigeant: { label: "Dirigeant", tone: "navy" },
  entrepreneur: { label: "Entrepreneur", tone: "navy" },
  journaliste: { label: "Journaliste", tone: "navy" },
  participant: { label: "Participant", tone: "muted" },
  autre: { label: "Autre personnalité", tone: "muted" },
};
/** Catégories considérées comme « personnalités ». */
export const VIP_CATEGORIES: E["guest_category"][] = ["ministre", "ambassadeur", "organisation_internationale"];

export const INVITATION_STATUS: LabelMap<E["invitation_status"]> = {
  a_inviter: { label: "À inviter", tone: "muted" },
  invite: { label: "Invité", tone: "navy" },
  relance: { label: "Relancé", tone: "gold" },
  decline: { label: "A décliné", tone: "danger" },
};
export const ATTENDANCE: LabelMap<E["attendance_status"]> = {
  en_attente: { label: "En attente", tone: "warning" },
  confirme: { label: "Confirmé", tone: "success" },
  absent: { label: "Absent", tone: "danger" },
};
export const RECEPTION: LabelMap<E["reception_status"]> = {
  prevu: { label: "Prévu", tone: "muted" },
  en_route: { label: "En route", tone: "warning" },
  accueilli: { label: "Accueilli", tone: "navy" },
  installe: { label: "Installé", tone: "success" },
  parti: { label: "Parti", tone: "muted" },
};
export const CONFIRMATION: LabelMap<E["confirmation_status"]> = {
  pressenti: { label: "Pressenti", tone: "muted" },
  invite: { label: "Invité", tone: "navy" },
  confirme: { label: "Confirmé", tone: "success" },
  decline: { label: "A décliné", tone: "danger" },
};
export const SESSION_TYPE: LabelMap<E["session_type"]> = {
  ceremonie: { label: "Cérémonie", tone: "gold" },
  conference: { label: "Conférence", tone: "navy" },
  panel: { label: "Panel", tone: "navy" },
  atelier: { label: "Atelier", tone: "navy" },
  pause: { label: "Pause", tone: "muted" },
  autre: { label: "Autre", tone: "muted" },
};
export const SESSION_STATUS: LabelMap<E["session_status"]> = {
  prevu: { label: "Prévu", tone: "muted" },
  confirme: { label: "Confirmé", tone: "success" },
  reporte: { label: "Reporté", tone: "warning" },
  annule: { label: "Annulé", tone: "danger" },
};
export const PRIORITY: LabelMap<E["task_priority"]> = {
  basse: { label: "Basse", tone: "muted" },
  normale: { label: "Normale", tone: "navy" },
  haute: { label: "Haute", tone: "warning" },
  urgente: { label: "Urgente", tone: "danger" },
};
export const TASK_STATUS: LabelMap<E["task_status"]> = {
  a_faire: { label: "À faire", tone: "muted" },
  en_cours: { label: "En cours", tone: "navy" },
  en_attente: { label: "En attente", tone: "gold" },
  termine: { label: "Terminé", tone: "success" },
  annule: { label: "Annulé", tone: "danger" },
};
export const TASK_STATUS_COLOR: Record<E["task_status"], string> = {
  a_faire: "#C9CFD9",
  en_cours: "#7F93B2",
  en_attente: "#B8963E",
  termine: "#1F7A4D",
  annule: "#B42318",
};
export const SEVERITY: LabelMap<E["incident_severity"]> = {
  moyenne: { label: "Moyenne", tone: "warning" },
  haute: { label: "Haute", tone: "danger" },
  critique: { label: "Critique", tone: "danger" },
};
export const INCIDENT_STATUS: LabelMap<E["incident_status"]> = {
  ouvert: { label: "Ouvert", tone: "danger" },
  en_traitement: { label: "En traitement", tone: "warning" },
  resolu: { label: "Résolu", tone: "success" },
};
export const EXPENSE_STATUS: LabelMap<E["expense_status"]> = {
  engagee: { label: "Engagée", tone: "navy" },
  payee: { label: "Payée", tone: "success" },
  en_attente: { label: "En attente", tone: "warning" },
  annulee: { label: "Annulée", tone: "muted" },
};
export const MEDIA_CATEGORY: LabelMap<E["media_category"]> = {
  photo: { label: "Photo", tone: "navy" },
  video: { label: "Vidéo", tone: "navy" },
  affiche: { label: "Affiche", tone: "gold" },
  logo: { label: "Logo", tone: "gold" },
  visuel_panel: { label: "Visuel de panel", tone: "navy" },
  communique: { label: "Communiqué", tone: "muted" },
  discours: { label: "Discours", tone: "muted" },
  presentation: { label: "Présentation", tone: "muted" },
  autre: { label: "Autre", tone: "muted" },
};
export const MEDIA_VISIBILITY: LabelMap<E["media_visibility"]> = {
  tous: { label: "Toute l'équipe", tone: "success" },
  communication: { label: "Communication", tone: "gold" },
  direction: { label: "Direction", tone: "danger" },
};
export const DOCUMENT_TYPE: LabelMap<E["document_type"]> = {
  invitation: { label: "Invitation", tone: "navy" },
  lettre_officielle: { label: "Lettre officielle", tone: "gold" },
  courrier: { label: "Courrier administratif", tone: "navy" },
  contrat: { label: "Contrat", tone: "navy" },
  convention: { label: "Convention", tone: "navy" },
  rapport: { label: "Rapport", tone: "navy" },
  note_interne: { label: "Note interne", tone: "muted" },
  document_protocolaire: { label: "Document protocolaire", tone: "gold" },
  autre: { label: "Autre", tone: "muted" },
};
export const CONFIDENTIALITY: LabelMap<E["confidentiality"]> = {
  interne: { label: "Interne", tone: "success" },
  restreint: { label: "Restreint", tone: "warning" },
  confidentiel: { label: "Confidentiel", tone: "danger" },
};

export function options<K extends string>(map: LabelMap<K>) {
  return (Object.keys(map) as K[]).map((value) => ({ value, label: map[value].label }));
}
