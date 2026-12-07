/**
 * Tests des règles d'accès (RLS) sur la vraie base Supabase, avec un compte de test par rôle.
 * Tous les comptes et données de test sont supprimés à la fin.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminClient, anonClient, cleanup, createTestUser, type TestUser } from "./helpers";

let admin: TestUser, direction: TestUser, member: TestUser, lead: TestUser, inactive: TestUser;
const editionIds: string[] = [];
let editionId = "";
let archivedId = "";
let commissionId = "";

beforeAll(async () => {
  [admin, direction, member, lead, inactive] = await Promise.all([
    createTestUser("admin", "admin"),
    createTestUser("direction", "direction"),
    createTestUser("member", "member"),
    createTestUser("commission_lead", "lead"),
    createTestUser("member", "inactive"),
  ]);
  await adminClient().from("profiles").update({ is_active: false }).eq("id", inactive.id);
});

afterAll(async () => {
  await cleanup([admin, direction, member, lead, inactive].filter(Boolean).map((u) => u.id), editionIds);
});

describe("visiteur non connecté", () => {
  it("ne voit aucun profil ni aucune édition", async () => {
    const anon = anonClient();
    const p = await anon.from("profiles").select("id");
    const e = await anon.from("editions").select("id");
    expect(p.data ?? []).toHaveLength(0);
    expect(e.data ?? []).toHaveLength(0);
  });
  it("ne peut pas s'inscrire", async () => {
    const { error } = await anonClient().auth.signUp({ email: `filfos-test-signup-${Date.now()}@example.com`, password: "Abcdef123456!" });
    expect(error).not.toBeNull();
  });
});

describe("éditions", () => {
  it("l'administrateur crée une édition", async () => {
    const { data, error } = await admin.client.from("editions").insert({ name: "filfos-test-edition", year: 2099 }).select("id").single();
    expect(error).toBeNull();
    editionId = data!.id;
    editionIds.push(editionId);
    const { data: arch } = await admin.client.from("editions").insert({ name: "filfos-test-archive", year: 2098, status: "archived" }).select("id").single();
    archivedId = arch!.id;
    editionIds.push(archivedId);
  });
  it("la direction et les membres ne peuvent pas créer d'édition", async () => {
    for (const u of [direction, member]) {
      const { error } = await u.client.from("editions").insert({ name: "filfos-test-interdit", year: 2097 });
      expect(error?.code).toBe("42501");
    }
  });
  it("un membre ne peut ni modifier ni supprimer une édition", async () => {
    const upd = await member.client.from("editions").update({ name: "pirate" }).eq("id", editionId).select();
    expect(upd.data ?? []).toHaveLength(0);
    const del = await member.client.from("editions").delete({ count: "exact" }).eq("id", editionId);
    expect(del.count ?? 0).toBe(0);
  });
});

describe("commissions", () => {
  it("la direction crée une commission", async () => {
    const { data, error } = await direction.client
      .from("commissions")
      .insert({ name: "filfos-test-commission", edition_id: editionId, lead_id: lead.id })
      .select("id")
      .single();
    expect(error).toBeNull();
    commissionId = data!.id;
  });
  it("un membre ne peut pas créer de commission", async () => {
    const { error } = await member.client.from("commissions").insert({ name: "x-test", edition_id: editionId });
    expect(error?.code).toBe("42501");
  });
  it("personne ne peut créer de commission dans une édition archivée", async () => {
    const { error } = await admin.client.from("commissions").insert({ name: "x-test", edition_id: archivedId });
    expect(error?.code).toBe("42501");
  });
  it("le responsable gère les membres de sa commission, pas un simple membre", async () => {
    const ok = await lead.client.from("commission_members").insert({ commission_id: commissionId, profile_id: member.id });
    expect(ok.error).toBeNull();
    const ko = await member.client.from("commission_members").insert({ commission_id: commissionId, profile_id: direction.id });
    expect(ko.error?.code).toBe("42501");
  });
});

describe("profils", () => {
  it("un membre modifie son nom mais pas son rôle", async () => {
    const ok = await member.client.from("profiles").update({ full_name: "Test membre renommé" }).eq("id", member.id);
    expect(ok.error).toBeNull();
    const ko = await member.client.from("profiles").update({ role: "admin" }).eq("id", member.id);
    expect(ko.error).not.toBeNull();
    const { data } = await adminClient().from("profiles").select("role").eq("id", member.id).single();
    expect(data!.role).toBe("member");
  });
  it("un membre ne peut pas modifier le profil d'un autre", async () => {
    const { data } = await member.client.from("profiles").update({ full_name: "pirate" }).eq("id", direction.id).select();
    expect(data ?? []).toHaveLength(0);
  });
  it("l'administrateur change le rôle d'un utilisateur", async () => {
    const { error } = await admin.client.from("profiles").update({ role: "finance" }).eq("id", direction.id);
    expect(error).toBeNull();
    await admin.client.from("profiles").update({ role: "direction" }).eq("id", direction.id);
  });
  it("un compte désactivé ne voit plus rien", async () => {
    const p = await inactive.client.from("profiles").select("id");
    const e = await inactive.client.from("editions").select("id");
    expect(p.data ?? []).toHaveLength(0);
    expect(e.data ?? []).toHaveLength(0);
  });
});

describe("journal d'audit", () => {
  it("visible par l'administrateur, invisible pour un membre", async () => {
    const a = await admin.client.from("audit_log").select("id").limit(1);
    expect((a.data ?? []).length).toBe(1);
    const m = await member.client.from("audit_log").select("id").limit(1);
    expect(m.data ?? []).toHaveLength(0);
  });
  it("personne ne peut écrire directement dans le journal", async () => {
    const { error } = await admin.client.from("audit_log").insert({ table_name: "x", action: "insert" });
    expect(error).not.toBeNull();
  });
});
