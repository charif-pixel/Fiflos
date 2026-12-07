import { rmSync } from "node:fs";
import { adminClient } from "../rls/helpers";
import { STATE_FILE } from "./shared";

/** Supprime tous les comptes et données créés par les tests. */
export default async function globalTeardown() {
  if (!process.env.SUPABASE_SECRET_KEY) process.loadEnvFile(".env.local");
  const admin = adminClient();
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  for (const u of data?.users ?? []) {
    if (u.email?.startsWith("filfos-test-") || u.email?.endsWith("@e2e.example.com")) await admin.auth.admin.deleteUser(u.id);
  }
  await admin.from("editions").delete().like("name", "filfos-test%");
  await admin.from("editions").delete().like("name", "%(test automatisé)%");
  rmSync(STATE_FILE, { force: true });
}
