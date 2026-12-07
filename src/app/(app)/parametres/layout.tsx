import { PageHeader } from "@/components/ui";
import { SettingsTabs } from "@/components/layout/settings-tabs";
import { requireProfile } from "@/lib/auth/session";
import { can } from "@/lib/auth/roles";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const me = await requireProfile();
  const tabs = [
    can.viewUsers(me.role) && { href: "/parametres/utilisateurs", label: "Utilisateurs" },
    { href: "/parametres/editions", label: "Éditions" },
    { href: "/parametres/commissions", label: "Commissions" },
    { href: "/parametres/mon-compte", label: "Mon compte" },
  ].filter(Boolean) as { href: string; label: string }[];
  return (
    <>
      <PageHeader title="Paramètres et utilisateurs" subtitle="Administration de la plateforme" />
      <div className="border-b border-line bg-white px-5 md:px-8">
        <SettingsTabs tabs={tabs} />
      </div>
      <div className="flex flex-col gap-5 p-5 md:p-8">{children}</div>
    </>
  );
}
