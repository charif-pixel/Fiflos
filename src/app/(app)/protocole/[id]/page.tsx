import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Card, CardHeader, PageHeader, buttonClass } from "@/components/ui";
import { ACCESS } from "@/lib/access";
import { pageContext } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { DelegationCard, ProtocolForm } from "@/features/protocol/ui";

export const metadata: Metadata = { title: "Fiche protocolaire" };

export default async function ProtocolSheet({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { me } = await pageContext(ACCESS.protocol.view);
  const supabase = await createClient();
  const { data: g } = await supabase.from("guests").select("id, first_name, last_name, title_function, organization, editions(status, name)").eq("id", id).maybeSingle();
  if (!g) notFound();
  const { data: pp } = await supabase.from("protocol_profiles").select("*, delegation_members(*)").eq("guest_id", id).maybeSingle();
  const readOnly = g.editions?.status === "archived" || !ACCESS.protocol.edit.includes(me.role);
  const { delegation_members, ...profile } = pp ?? { delegation_members: [] };
  return (
    <>
      <PageHeader
        title={`${g.first_name} ${g.last_name}`.trim()}
        subtitle={
          <Link href="/protocole" className="inline-flex items-center gap-1 hover:underline">
            <ArrowLeft className="size-3.5" /> Protocole · fiche confidentielle
          </Link>
        }
        actions={
          <Link href={`/invites/${g.id}`} className={buttonClass("secondary")}>
            Fiche invité
          </Link>
        }
      />
      <div className="grid gap-5 p-5 md:p-8 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Fiche protocolaire" description={[g.title_function, g.organization].filter(Boolean).join(" · ")} />
          <ProtocolForm guestId={g.id} pp={pp ? (profile as never) : null} readOnly={readOnly} />
        </Card>
        <DelegationCard guestId={g.id} members={delegation_members ?? []} canEdit={!readOnly} />
      </div>
    </>
  );
}
