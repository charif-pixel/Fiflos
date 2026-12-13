import { expect, test } from "@playwright/test";
import { readState } from "./shared";

test("mobile : connexion, menu latéral et tableau de bord", async ({ page }) => {
  const { admin } = readState();
  await page.goto("/connexion");
  if (process.env.SHOTS_DIR) await page.screenshot({ path: `${process.env.SHOTS_DIR}/08-mobile-connexion.png` });
  await page.getByLabel("Adresse e-mail").fill(admin.email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(admin.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/tableau-de-bord/);
  // pas de défilement horizontal
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  if (process.env.SHOTS_DIR) await page.screenshot({ path: `${process.env.SHOTS_DIR}/09-mobile-tableau-de-bord.png` });
  await page.getByRole("button", { name: "Ouvrir le menu" }).click();
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
  if (process.env.SHOTS_DIR) await page.screenshot({ path: `${process.env.SHOTS_DIR}/10-mobile-menu.png` });
  await page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "Paramètres et utilisateurs" }).click();
  await expect(page).toHaveURL(/parametres\/utilisateurs/);
  const overflow2 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow2).toBeLessThanOrEqual(1);
});

test("mobile : tous les modules s'affichent sans défilement horizontal", async ({ page }) => {
  const { admin } = readState();
  await page.goto("/connexion");
  await page.getByLabel("Adresse e-mail").fill(admin.email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(admin.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/tableau-de-bord/);
  for (const path of ["/invites", "/protocole", "/intervenants", "/programme", "/taches", "/taches?vue=kanban", "/taches?vue=calendrier", "/preparatifs", "/notifications", "/mediatheque", "/budget", "/documents", "/archives"]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `défilement horizontal sur ${path}`).toBeLessThanOrEqual(1);
    if (process.env.SHOTS_DIR) await page.screenshot({ path: `${process.env.SHOTS_DIR}/m-${path.replace(/[/?=]/g, "_")}.png` });
  }
});
