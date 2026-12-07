import { describe, expect, it } from "vitest";
import { daysUntil, displayName, initials } from "@/lib/format";
import { can, isRole } from "@/lib/auth/roles";

describe("format", () => {
  it("nom affiché : nom complet sinon e-mail", () => {
    expect(displayName({ full_name: "Awa Diallo", email: "a@x.org" })).toBe("Awa Diallo");
    expect(displayName({ full_name: "  ", email: "a@x.org" })).toBe("a@x.org");
  });
  it("initiales", () => {
    expect(initials({ full_name: "Awa Diallo", email: "" })).toBe("AD");
    expect(initials({ full_name: "", email: "jean.dupont@x.org" })).toBe("JD");
  });
  it("compte à rebours en jours (GMT)", () => {
    const now = new Date(Date.UTC(2026, 11, 7, 23, 30));
    expect(daysUntil("2026-12-10", now)).toBe(3);
    expect(daysUntil("2026-12-07", now)).toBe(0);
    expect(daysUntil(null, now)).toBeNull();
  });
});

describe("permissions applicatives", () => {
  it("seul l'administrateur gère comptes et éditions", () => {
    expect(can.manageUsers("admin")).toBe(true);
    expect(can.manageUsers("direction")).toBe(false);
    expect(can.manageEditions("finance")).toBe(false);
  });
  it("direction : lecture des utilisateurs, gestion des commissions", () => {
    expect(can.viewUsers("direction")).toBe(true);
    expect(can.manageCommissions("direction")).toBe(true);
    expect(can.manageCommissions("member")).toBe(false);
  });
  it("validation des rôles", () => {
    expect(isRole("protocol")).toBe(true);
    expect(isRole("control_room")).toBe(false);
  });
});
