import type { Metadata } from "next";
import { requireProfile } from "@/lib/auth/session";
import { can } from "@/lib/auth/roles";
import { listEditions } from "@/lib/editions";
import { EditionsManager } from "@/features/editions/editions-manager";

export const metadata: Metadata = { title: "Éditions" };

export default async function EditionsPage() {
  const me = await requireProfile();
  const editions = await listEditions();
  return <EditionsManager editions={editions} canManage={can.manageEditions(me.role)} />;
}
