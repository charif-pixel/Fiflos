import { adminClient } from "../rls/helpers";
import { writeState } from "./shared";

export default async function globalSetup() {
  if (!process.env.SUPABASE_SECRET_KEY) process.loadEnvFile(".env.local");
  const admin = adminClient();
  const mk = async (role: "admin" | "member", name: string) => {
    const email = `filfos-test-e2e-${role}-${Date.now()}@example.com`;
    const password = `E2e-${crypto.randomUUID()}`;
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } });
    if (error || !data.user) throw error;
    await admin.from("profiles").update({ role, full_name: name, job_title: role === "admin" ? "Coordination générale" : "Chargée de communication" }).eq("id", data.user.id);
    return { id: data.user.id, email, password };
  };
  writeState({ admin: await mk("admin", "Aminata Sow"), member: await mk("member", "Fatou Ndiaye") });
}
