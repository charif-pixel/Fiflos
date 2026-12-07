import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth/session";
import { can } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { Alert } from "@/components/ui";
import { UsersManager, type UserRow } from "@/features/users/users-manager";

export const metadata: Metadata = { title: "Utilisateurs" };

export default async function UsersPage() {
  const me = await requireProfile();
  if (!can.viewUsers(me.role)) redirect("/parametres/mon-compte");

  const supabase = await createClient();
  const { data: profiles, error } = await supabase.from("profiles").select("*").order("full_name");
  if (error) return <Alert>Impossible de charger les utilisateurs.</Alert>;

  // Dates de dernière connexion (lecture Auth, réservée aux rôles autorisés vérifiés ci-dessus).
  const lastSignIn = new Map<string, string | null>();
  const { data: auth } = await createAdminClient().auth.admin.listUsers({ perPage: 1000 });
  auth?.users.forEach((u) => lastSignIn.set(u.id, u.last_sign_in_at ?? null));

  const rows: UserRow[] = (profiles ?? []).map((p) => ({ ...p, last_sign_in_at: lastSignIn.get(p.id) ?? null }));
  return <UsersManager users={rows} meId={me.id} canManage={can.manageUsers(me.role)} />;
}
