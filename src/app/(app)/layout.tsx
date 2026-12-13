import { redirect } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { requireProfile } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { displayName, initials } from "@/lib/format";
import { getActiveEdition, listEditions } from "@/lib/editions";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  if (profile.must_change_password) redirect("/nouveau-mot-de-passe");
  const supabase = await createClient();
  const [editions, active, unread] = await Promise.all([
    listEditions(),
    getActiveEdition(),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("recipient_id", profile.id).is("read_at", null),
  ]);

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <Sidebar
        role={profile.role}
        roleLabel={ROLE_LABELS[profile.role]}
        userName={displayName(profile)}
        userInitials={initials(profile)}
        editions={editions.map((e) => ({ id: e.id, label: `${e.name}${e.status === "archived" ? " (archivée)" : ""}` }))}
        activeEditionId={active?.id ?? null}
        unread={unread.count ?? 0}
      />
      <main id="contenu" className="flex min-w-0 flex-1 flex-col">{children}</main>
    </div>
  );
}
