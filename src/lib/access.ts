import type { AppRole } from "@/lib/auth/roles";

const ALL: AppRole[] = ["admin", "direction", "commission_lead", "member", "protocol", "finance", "communication"];
const not = (...r: AppRole[]) => ALL.filter((x) => !r.includes(x));

/** Droits par module : miroir des règles RLS (qui restent la référence côté base). */
export const ACCESS = {
  guests: { view: not("finance"), edit: ["admin", "direction", "protocol"] as AppRole[], remove: ["admin", "protocol"] as AppRole[] },
  protocol: { view: ["admin", "direction", "protocol"] as AppRole[], edit: ["admin", "protocol"] as AppRole[] },
  speakers: { view: ALL, edit: ["admin", "direction", "communication"] as AppRole[], remove: ["admin", "direction"] as AppRole[] },
  program: { view: ALL, edit: ["admin", "direction"] as AppRole[] },
  tasks: { view: ALL, manage: ["admin", "direction"] as AppRole[] },
  preparations: { view: ALL, supervise: ["admin", "direction"] as AppRole[] },
  media: { view: not("finance"), edit: ["admin", "communication"] as AppRole[] },
  budget: { view: ["admin", "direction", "finance"] as AppRole[], edit: ["admin", "finance"] as AppRole[] },
  documents: { view: ALL, edit: ["admin", "direction", "protocol", "finance"] as AppRole[], remove: ["admin", "direction"] as AppRole[] },
  archives: { view: not("member") },
  notifications: { view: ALL, announce: ["admin", "direction"] as AppRole[] },
};

export const allowed = (roles: AppRole[], role: AppRole) => roles.includes(role);
