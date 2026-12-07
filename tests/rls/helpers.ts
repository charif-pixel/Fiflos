import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export const PREFIX = "filfos-test-";
const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL!;

export function adminClient() {
  return createClient<Database>(url(), process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
}
export function anonClient() {
  return createClient<Database>(url(), process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
}

export type TestUser = { id: string; email: string; password: string; client: SupabaseClient<Database> };

export async function createTestUser(role: Database["public"]["Enums"]["app_role"], tag: string): Promise<TestUser> {
  const admin = adminClient();
  const email = `${PREFIX}${tag}-${Date.now()}@example.com`;
  const password = `T3st-${crypto.randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { role }, user_metadata: { full_name: `Test ${tag}` } });
  if (error || !data.user) throw error ?? new Error("création impossible");
  await admin.from("profiles").update({ role }).eq("id", data.user.id);
  const client = anonClient();
  const { error: e2 } = await client.auth.signInWithPassword({ email, password });
  if (e2) throw e2;
  return { id: data.user.id, email, password, client };
}

export async function cleanup(userIds: string[], editionIds: string[]) {
  const admin = adminClient();
  if (editionIds.length) await admin.from("editions").delete().in("id", editionIds);
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
}
