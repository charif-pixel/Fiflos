import type { Metadata } from "next";
import Link from "next/link";
import { CalendarRange } from "lucide-react";
import { requireProfile } from "@/lib/auth/session";
import { can } from "@/lib/auth/roles";
import { getActiveEdition } from "@/lib/editions";
import { createClient } from "@/lib/supabase/server";
import { Alert, Card, EmptyState, buttonClass } from "@/components/ui";
import { CommissionsManager } from "@/features/commissions/commissions-manager";

export const metadata: Metadata = { title: "Commissions" };

export default async function CommissionsPage() {
  const me = await requireProfile();
  const edition = await getActiveEdition();
  if (!edition) {
    return (
      <Card>
        <EmptyState
          icon={<CalendarRange />}
          title="Aucune édition"
          description="Les commissions sont rattachées à une édition. Créez d'abord une édition."
          action={
            can.manageEditions(me.role) && (
              <Link href="/parametres/editions" className={buttonClass()}>
                Gérer les éditions
              </Link>
            )
          }
        />
      </Card>
    );
  }
  const supabase = await createClient();
  const [{ data: commissions, error }, { data: members }, { data: people }] = await Promise.all([
    supabase.from("commissions").select("id, name, description, lead_id").eq("edition_id", edition.id).order("name"),
    supabase.from("commission_members").select("commission_id, profile_id, commissions!inner(edition_id)").eq("commissions.edition_id", edition.id),
    supabase.from("profiles").select("id, full_name, email, job_title").eq("is_active", true).order("full_name"),
  ]);
  if (error) return <Alert>Impossible de charger les commissions.</Alert>;
  const rows = (commissions ?? []).map((c) => ({
    ...c,
    members: (members ?? []).filter((m) => m.commission_id === c.id).map((m) => m.profile_id),
  }));
  return (
    <CommissionsManager
      editionId={edition.id}
      editionName={edition.name}
      readOnly={edition.status === "archived"}
      canManage={can.manageCommissions(me.role)}
      meId={me.id}
      commissions={rows}
      people={people ?? []}
    />
  );
}
