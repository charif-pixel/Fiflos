import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth/session";
import { can } from "@/lib/auth/roles";

export default async function SettingsIndex() {
  const me = await requireProfile();
  redirect(can.viewUsers(me.role) ? "/parametres/utilisateurs" : "/parametres/mon-compte");
}
