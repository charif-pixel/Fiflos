import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Client administrateur (clé secrète) : contourne RLS.
 * À n'utiliser QUE dans des Server Actions, APRÈS avoir vérifié le rôle de l'appelant.
 */
export function createAdminClient() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("SUPABASE_SECRET_KEY manquante côté serveur.");
  return createClient<Database>(SUPABASE_URL, secret, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
