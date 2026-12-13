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
  // fichiers stockés des éditions de test
  const a = await admin.from("editions").select("id").like("name", "filfos-test%");
  const b = await admin.from("editions").select("id").like("name", "%(test automatisé)%");
  for (const e of [...(a.data ?? []), ...(b.data ?? [])]) {
    for (const bucket of ["photos", "attachments", "media", "documents", "receipts"]) {
      const paths: string[] = [];
      const walk = async (prefix: string, depth: number): Promise<void> => {
        if (depth > 4) return;
        const { data: items } = await admin.storage.from(bucket).list(prefix, { limit: 1000 });
        for (const it of items ?? []) {
          if (it.id) paths.push(`${prefix}/${it.name}`);
          else await walk(`${prefix}/${it.name}`, depth + 1);
        }
      };
      await walk(e.id, 0);
      if (paths.length) await admin.storage.from(bucket).remove(paths);
    }
  }
  await admin.from("editions").delete().like("name", "filfos-test%");
  await admin.from("editions").delete().like("name", "%(test automatisé)%");
  rmSync(STATE_FILE, { force: true });
}
