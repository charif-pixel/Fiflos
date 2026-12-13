import { expect, test, type Page } from "@playwright/test";
import { adminClient } from "../rls/helpers";
import { readState } from "./shared";

const SHOTS = process.env.SHOTS_DIR;
async function shot(page: Page, name: string) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false });
}

async function login(page: Page, email: string, password: string, expectSuccess = true) {
  // sélectionne l'édition de test par cookie (l'édition de référence réelle n'est pas modifiée)
  const { data } = await adminClient().from("editions").select("id").eq("name", "Forum 2027 (test automatisé)").maybeSingle();
  if (data) await page.context().addCookies([{ name: "filfos_edition", value: data.id, url: "http://localhost:3000" }]);
  await page.goto("/connexion");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  if (expectSuccess) await page.waitForURL((u) => !u.pathname.startsWith("/connexion"));
}

test.describe.serial("Phase 0 — fondations", () => {
  const EDITION = "Forum 2027 (test automatisé)";
  const newUser = { email: `nouvelle.collegue.${Date.now()}@e2e.example.com`, password: "" };

  test("une page protégée redirige vers la connexion", async ({ page }) => {
    await page.goto("/parametres/utilisateurs");
    await expect(page).toHaveURL(/\/connexion\?suite=%2Fparametres%2Futilisateurs/);
    await shot(page, "01-connexion");
  });

  test("mauvais mot de passe : message d'erreur", async ({ page }) => {
    const { admin } = readState();
    await login(page, admin.email, "mauvais-mot-de-passe", false);
    await expect(page.locator("main [role=alert]")).toContainText("incorrect");
  });

  test("l'administrateur se connecte et crée une édition", async ({ page }) => {
    const { admin } = readState();
    await login(page, admin.email, admin.password);
    await expect(page).toHaveURL(/tableau-de-bord/);
    await expect(page.getByText("Bonjour")).toBeVisible();
    await page.goto("/parametres/editions");
    await expect(async () => {
      await page.getByRole("button", { name: /Nouvelle édition|Créer la première édition/ }).first().click();
      await expect(page.locator("dialog[open]")).toBeVisible({ timeout: 1000 });
    }).toPass();
    await page.getByLabel("Nom de l'édition").fill(EDITION);
    await page.getByLabel("Année").fill("2027");
    await page.getByLabel("Thème").fill("Leadership féminin, gouvernance et transformation des institutions");
    await page.getByLabel("Date de début").fill("2027-03-11");
    await page.getByLabel("Date de fin").fill("2027-03-12");
    await page.getByLabel("Ville").fill("Niamey");
    await page.getByLabel("Pays").fill("Niger");
    // ne jamais remplacer l'édition de référence réelle pendant les tests
    await page.getByLabel(/Édition de référence/).uncheck();
    await page.getByRole("button", { name: "Créer l'édition" }).click();
    await expect(page.getByText("Édition créée.")).toBeVisible();
    await expect(page.getByRole("heading", { name: EDITION })).toBeVisible();
    await shot(page, "04-editions");

    await page.goto("/parametres/commissions");
    for (const c of ["Protocole", "Logistique", "Communication", "Programme", "Partenariats", "Accueil"]) {
      await expect(page.getByRole("heading", { name: c, exact: true })).toBeVisible();
    }
  });

  test("l'administrateur crée un compte avec mot de passe provisoire", async ({ page }) => {
    const { admin, member } = readState();
    await login(page, admin.email, admin.password);
    await page.goto("/parametres/utilisateurs");
    const d = page.locator("dialog[open]");
    // attend l'hydratation de la page avant d'ouvrir la fenêtre
    await expect(async () => {
      await page.getByRole("button", { name: "Nouveau compte" }).click();
      await expect(d).toBeVisible({ timeout: 1000 });
    }).toPass();
    await d.getByLabel("Nom complet").fill("Mariam Abdou");
    await d.getByLabel("Adresse e-mail").fill(newUser.email);
    await d.getByLabel("Rôle").selectOption("protocol");
    await d.getByLabel("Fonction").fill("Chef du protocole");
    await page.getByRole("button", { name: "Créer le compte" }).click();
    const pw = page.locator("dialog[open] b.text-navy-900");
    await expect(pw).toBeVisible();
    newUser.password = (await pw.textContent())!.trim();
    expect(newUser.password.length).toBeGreaterThanOrEqual(12);
    await page.getByRole("button", { name: "Terminé" }).click();
    await expect(page.getByRole("row", { name: /Mariam Abdou/ })).toBeVisible();

    // affecte deux membres à la commission Protocole
    await page.goto("/parametres/commissions");
    const card = page.locator("div.rounded-xl", { has: page.getByRole("heading", { name: "Protocole", exact: true }) });
    await card.getByRole("button", { name: "Modifier" }).click();
    await page.locator("dialog[open]").getByLabel("Responsable").selectOption({ label: "Mariam Abdou" });
    await page.locator("dialog[open]").getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByText("Commission mise à jour.")).toBeVisible();
    await card.getByRole("button", { name: "Membres" }).click();
    await page.locator("dialog[open] label", { hasText: "Fatou Ndiaye" }).locator("input").check();
    await page.locator("dialog[open]").getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByText("Membres mis à jour.")).toBeVisible();
    await expect(card.getByText("2 membres")).toBeVisible();
    await shot(page, "05-commissions");

    await page.goto("/parametres/utilisateurs");
    await shot(page, "03-utilisateurs");
    await page.getByRole("row", { name: /Mariam Abdou/ }).getByTitle("Modifier").click();
    await shot(page, "03b-modifier-utilisateur");
    await page.keyboard.press("Escape");

    await page.goto("/tableau-de-bord");
    await shot(page, "02-tableau-de-bord");
    void member;
  });

  test("le nouveau compte doit changer son mot de passe à la première connexion", async ({ page }) => {
    await login(page, newUser.email, newUser.password);
    await expect(page).toHaveURL(/nouveau-mot-de-passe/);
    await shot(page, "06-premier-mot-de-passe");
    // une page protégée reste inaccessible tant que le mot de passe n'est pas changé
    await page.goto("/tableau-de-bord");
    await expect(page).toHaveURL(/nouveau-mot-de-passe/);
    await page.getByLabel("Nouveau mot de passe").fill("court");
    await page.getByLabel("Confirmer le mot de passe").fill("court");
    await page.getByRole("button", { name: "Enregistrer le mot de passe" }).click();
    await expect(page.getByText("10 caractères minimum.")).toBeVisible();
    const fresh = `Nouveau-${Date.now()}`;
    await page.getByLabel("Nouveau mot de passe").fill(fresh);
    await page.getByLabel("Confirmer le mot de passe").fill(fresh);
    await page.getByRole("button", { name: "Enregistrer le mot de passe" }).click();
    await expect(page).toHaveURL(/tableau-de-bord/);
    await expect(page.getByText("Votre mot de passe a bien été enregistré.")).toBeVisible();
    await expect(page.getByText("Responsable", { exact: true })).toBeVisible(); // responsable de la commission Protocole
    newUser.password = fresh;
  });

  test("un membre n'a pas accès à l'administration", async ({ page }) => {
    const { member } = readState();
    await login(page, member.email, member.password);
    await expect(page).toHaveURL(/tableau-de-bord/);
    await page.goto("/parametres/utilisateurs");
    await expect(page).toHaveURL(/mon-compte/);
    await expect(page.getByRole("link", { name: "Utilisateurs", exact: true })).toHaveCount(0);
    await page.goto("/parametres/editions");
    await expect(page.getByRole("button", { name: "Nouvelle édition" })).toHaveCount(0);
    await page.goto("/parametres/commissions");
    await expect(page.getByRole("button", { name: "Nouvelle commission" })).toHaveCount(0);
    await page.goto("/parametres/mon-compte");
    await shot(page, "07-mon-compte");
  });

  test("désactivation : le compte ne peut plus se connecter", async ({ page, browser }) => {
    const { admin } = readState();
    await login(page, admin.email, admin.password);
    await page.goto("/parametres/utilisateurs");
    await page.getByRole("row", { name: /Mariam Abdou/ }).getByTitle("Désactiver").click();
    await page.locator("dialog[open]").getByRole("button", { name: "Désactiver" }).click();
    await expect(page.getByText("Compte désactivé.")).toBeVisible();
    const other = await browser.newPage();
    await login(other, newUser.email, newUser.password, false);
    await expect(other.locator("main [role=alert]")).toContainText("désactivé");
    await other.close();
    // suppression définitive avec confirmation
    await page.getByRole("row", { name: /Mariam Abdou/ }).getByTitle("Supprimer").click();
    await page.locator("dialog[open]").getByLabel(/Pour confirmer/).fill("SUPPRIMER");
    await page.locator("dialog[open]").getByRole("button", { name: "Supprimer définitivement" }).click();
    await expect(page.getByText("Compte supprimé.")).toBeVisible();
    await expect(page.getByRole("row", { name: /Mariam Abdou/ })).toHaveCount(0);
  });

  test("déconnexion", async ({ page }) => {
    const { admin } = readState();
    await login(page, admin.email, admin.password);
    await page.getByRole("button", { name: "Se déconnecter" }).first().click();
    await expect(page).toHaveURL(/connexion/);
    await page.goto("/tableau-de-bord");
    await expect(page).toHaveURL(/connexion/);
  });
});
