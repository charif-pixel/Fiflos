import { expect, test, type Page } from "@playwright/test";
import { adminClient } from "../rls/helpers";
import { readState } from "./shared";

const SHOTS = process.env.SHOTS_DIR;
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
};
let EDITION_ID = "";
async function login(page: Page, email: string, password: string) {
  // édition de test sélectionnée par cookie : l'édition de référence réelle n'est jamais modifiée
  if (EDITION_ID) await page.context().addCookies([{ name: "filfos_edition", value: EDITION_ID, url: "http://localhost:3000" }]);
  await page.goto("/connexion");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/connexion"));
}
/** Clique jusqu'à ce que la page soit hydratée et la fenêtre ouverte. */
async function openDialog(page: Page, name: string | RegExp) {
  const d = page.locator("dialog[open]");
  await expect(async () => {
    await page.getByRole("button", { name }).first().click();
    await expect(d).toBeVisible({ timeout: 1000 });
  }).toPass();
  return d;
}
const toast = (page: Page, text: string | RegExp) => expect(page.locator("[data-sonner-toast]", { hasText: text }).first()).toBeVisible();

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF");

test.describe.serial("Modules métier", () => {
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const inThreeDays = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  let editionId = "";

  test.beforeAll(async () => {
    const admin = adminClient();
    const { admin: a, member } = readState();
    const { data, error } = await admin
      .from("editions")
      .insert({ name: "Forum 2026 (test automatisé)", year: 2026, theme: "Femmes, leadership et institutions", start_date: inThreeDays, end_date: inThreeDays, city: "Niamey", country: "Niger", venue: "Palais des congrès", status: "preparation", is_current: false, created_by: a.id })
      .select("id")
      .single();
    if (error || !data) throw error;
    editionId = data.id;
    EDITION_ID = data.id;
    const { data: com } = await admin.from("commissions").insert({ edition_id: editionId, name: "Logistique", lead_id: a.id }).select("id").single();
    await admin.from("commission_members").insert({ commission_id: com!.id, profile_id: member.id });
  });

  test("invités → protocole : une ministre apparaît avec sa fiche protocolaire", async ({ page }) => {
    const { admin } = readState();
    await login(page, admin.email, admin.password);
    await page.goto("/invites");
    const d = await openDialog(page, /Ajouter un invité/);
    await d.getByLabel("Prénom").fill("Aïssata");
    await d.locator("#last_name").fill("Diallo");
    await d.getByLabel("Fonction").fill("Ministre de la Promotion de la femme");
    await d.getByLabel("Catégorie").selectOption("ministre");
    await d.getByRole("button", { name: /Ajouter|Enregistrer/ }).last().click();
    await expect(page).toHaveURL(/\/invites\/[0-9a-f-]{36}/);
    await page.goto("/protocole");
    await expect(page.getByRole("link", { name: "Aïssata Diallo" })).toBeVisible();
    await page.getByRole("link", { name: "Aïssata Diallo" }).click();
    await page.getByLabel("Titre officiel").fill("Son Excellence Madame la Ministre");
    await page.getByLabel("Ordre protocolaire (rang)").fill("1");
    await page.getByLabel("Arrivée", { exact: true }).fill(`${inThreeDays}T08:30`);
    await page.getByLabel("Chauffeur", { exact: true }).fill("Ibrahim Moussa");
    await page.getByLabel("Zone de placement").fill("Tribune officielle");
    await page.getByRole("button", { name: "Enregistrer la fiche protocolaire" }).click();
    await toast(page, "Fiche protocolaire enregistrée");
    await page.goto("/protocole");
    await expect(page.getByRole("cell", { name: "Tribune officielle" })).toBeVisible();
    await page.getByLabel("Statut d'accueil").last().selectOption("accueilli");
    await toast(page, /mis à jour|enregistr/i);
    await shot(page, "20-protocole");
    const xlsx = await page.request.get("/api/export/protocole");
    expect(xlsx.status()).toBe(200);
    expect(xlsx.headers()["content-type"]).toContain("spreadsheetml");
  });

  test("intervenants et programme avec export PDF", async ({ page }) => {
    const { admin } = readState();
    await login(page, admin.email, admin.password);
    await page.goto("/intervenants");
    let d = await openDialog(page, "Ajouter un intervenant");
    await d.getByLabel("Nom complet").fill("Dr Mariama Keïta");
    await d.getByLabel("Institution").fill("Université Abdou Moumouni");
    await d.getByLabel("Statut de confirmation").selectOption("confirme");
    await d.getByLabel("Thème d'intervention").fill("Gouvernance inclusive");
    await d.getByLabel("Biographie").fill("Professeure de sciences politiques.");
    await d.getByRole("button", { name: "Ajouter l'intervenant" }).click();
    await expect(page).toHaveURL(/\/intervenants\/[0-9a-f-]{36}/);
    await expect(page.getByText("Gouvernance inclusive")).toBeVisible();
    await page.locator("label", { hasText: "Ajouter des fichiers" }).locator("input").setInputFiles({ name: "biographie.pdf", mimeType: "application/pdf", buffer: PDF });
    await toast(page, "Fichier ajouté");
    await expect(page.getByRole("button", { name: "biographie.pdf", exact: true })).toBeVisible();
    await shot(page, "21-intervenant");

    await page.goto("/programme");
    d = await openDialog(page, /Salles/);
    await d.getByLabel("Nom de la salle").fill("Salle plénière");
    await d.getByLabel("Capacité").fill("800");
    await d.getByRole("button", { name: "Ajouter" }).click();
    await toast(page, "Salle ajoutée");
    await page.keyboard.press("Escape");
    d = await openDialog(page, "Ajouter une session");
    await d.getByLabel("Titre").fill("Panel : les femmes au cœur des institutions");
    await d.getByLabel("Date").fill(inThreeDays);
    await d.getByLabel("Salle").selectOption({ label: "Salle plénière" });
    await d.getByLabel("Début (GMT)").fill("10:00");
    await d.getByLabel("Fin (GMT)").fill("11:30");
    await d.getByLabel("Ajouter un intervenant").selectOption({ index: 1 });
    await d.getByRole("button", { name: "Ajouter", exact: true }).click();
    await d.getByLabel("Rôle").selectOption("moderateur");
    await d.getByRole("button", { name: "Ajouter la session" }).click();
    await toast(page, "Session ajoutée au programme");
    await expect(page.getByRole("heading", { name: "Panel : les femmes au cœur des institutions" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Modération : Dr Mariama Keïta/ })).toBeVisible();
    await shot(page, "22-programme");
    const pdf = await page.request.get("/api/export/programme");
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()["content-type"]).toBe("application/pdf");
    expect((await pdf.body()).subarray(0, 4).toString()).toBe("%PDF");
  });

  test("tâches : création, vues, commentaire, urgence", async ({ page }) => {
    const { admin } = readState();
    await login(page, admin.email, admin.password);
    await page.goto("/taches");
    let d = await openDialog(page, "Nouvelle tâche");
    await d.getByLabel("Titre").fill("Réserver les véhicules du protocole");
    await d.getByLabel("Commission").selectOption({ label: "Logistique" });
    await d.getByLabel("Responsable").selectOption({ label: "Fatou Ndiaye" });
    await d.getByLabel("Échéance").fill(yesterday);
    await d.getByLabel("Priorité").selectOption("haute");
    await d.getByRole("button", { name: "Créer la tâche" }).click();
    await toast(page, "Tâche créée");
    d = page.locator("dialog[open]");
    await expect(d.getByRole("heading", { name: "Réserver les véhicules du protocole" })).toBeVisible();
    await d.getByLabel("Commentaire").fill("Prévoir 6 véhicules avec chauffeurs.");
    await d.getByRole("button", { name: "Commenter" }).click();
    await toast(page, "Commentaire ajouté");
    await expect(d.getByText("Prévoir 6 véhicules avec chauffeurs.")).toBeVisible();
    await shot(page, "23-tache-detail");
    await page.keyboard.press("Escape");
    await expect(page.getByText("1 j de retard").first()).toBeVisible();
    await shot(page, "24-taches-tableau");
    await page.goto("/taches?vue=kanban");
    await expect(page.getByRole("region", { name: "À faire" }).getByText("Réserver les véhicules du protocole")).toBeVisible();
    await shot(page, "25-taches-kanban");
    await page.goto("/taches?vue=calendrier&mois=" + yesterday.slice(0, 7));
    await expect(page.getByRole("link", { name: "Réserver les véhicules du protocole" })).toBeVisible();
    await shot(page, "26-taches-calendrier");
    await page.goto("/taches?vue=commissions");
    await expect(page.getByRole("heading", { name: "Logistique" })).toBeVisible();

    await page.goto("/preparatifs");
    await expect(page.getByText("En retard (1)")).toBeVisible();
    d = await openDialog(page, "Signaler une urgence");
    await d.getByLabel("Objet").fill("Groupe électrogène en panne");
    await d.getByLabel("Gravité").selectOption("critique");
    await d.getByLabel("Responsable désigné").selectOption({ label: "Fatou Ndiaye" });
    await d.getByRole("button", { name: "Signaler l'urgence" }).click();
    await toast(page, "Urgence signalée");
    await expect(page.getByRole("heading", { name: "Groupe électrogène en panne" })).toBeVisible();
    await shot(page, "27-preparatifs");
  });

  test("le membre reçoit ses notifications et fait avancer sa tâche", async ({ page }) => {
    const { member } = readState();
    await login(page, member.email, member.password);
    await page.goto("/notifications");
    await expect(page.getByText("Nouvelle tâche").or(page.getByText(/attribuée/i)).first()).toBeVisible();
    await expect(page.getByText(/Groupe électrogène en panne/).first()).toBeVisible();
    await shot(page, "28-notifications");
    await page.getByRole("button", { name: "Tout marquer comme lu" }).click();
    await toast(page, "Toutes les notifications");
    await page.goto("/taches?mes=1");
    await page.getByLabel("Statut").last().selectOption("en_cours");
    await toast(page, "Statut mis à jour");
    // un membre ne voit pas le budget
    await page.goto("/budget");
    await expect(page).toHaveURL(/acces=refuse/);
    await expect(page.getByText("Votre rôle ne donne pas accès à ce module.")).toBeVisible();
  });

  test("budget : catégorie, dépense, justificatif, synthèse et export", async ({ page }) => {
    const { admin } = readState();
    await login(page, admin.email, admin.password);
    await page.goto("/budget?onglet=categories");
    await expect(async () => {
      await page.getByLabel("Catégorie", { exact: true }).fill("Logistique");
      await page.getByLabel("Montant prévu (FCFA)").fill("2 000 000");
      await page.getByRole("button", { name: "Ajouter" }).click();
      await toast(page, "Catégorie ajoutée");
    }).toPass();
    const d = await openDialog(page, "Nouvelle dépense");
    await d.getByLabel("Libellé").fill("Location de 6 véhicules");
    await d.getByLabel("Montant (FCFA)").fill("2 400 000");
    await d.getByLabel("Catégorie").selectOption({ label: "Logistique" });
    await d.getByRole("button", { name: "Enregistrer la dépense" }).click();
    await toast(page, "Dépense enregistrée");
    const m = page.locator("dialog[open]");
    await m.locator("label", { hasText: "Ajouter des fichiers" }).locator("input").setInputFiles({ name: "devis.pdf", mimeType: "application/pdf", buffer: PDF });
    await toast(page, "Fichier ajouté");
    await page.keyboard.press("Escape");
    await page.goto("/budget");
    await expect(page.getByText(/Dépassement/)).toBeVisible();
    await expect(page.getByText("-400 000 FCFA").first()).toBeVisible();
    await shot(page, "29-budget");
    await page.goto("/budget?onglet=historique");
    await expect(page.getByText(/Dépense « Location de 6 véhicules » créée/)).toBeVisible();
    const x = await page.request.get("/api/export/budget");
    expect(x.status()).toBe(200);
  });

  test("médiathèque et documents : envoi, aperçu, accès", async ({ page }) => {
    const { admin } = readState();
    await login(page, admin.email, admin.password);
    await page.goto("/mediatheque");
    let d = await openDialog(page, "Ajouter des fichiers");
    await d.locator("input[type=file]").setInputFiles({ name: "affiche-forum.png", mimeType: "image/png", buffer: PNG });
    await d.getByLabel("Mots-clés").fill("affiche, ouverture");
    await d.getByRole("button", { name: "Envoyer" }).click();
    await toast(page, "Fichier ajouté");
    await expect(page.getByText("affiche-forum", { exact: true })).toBeVisible();
    await expect(page.locator("main li").getByText("Affiche", { exact: true }).first()).toBeVisible();
    await shot(page, "30-mediatheque");

    await page.goto("/documents");
    d = await openDialog(page, "Ajouter un document");
    await d.locator("input[type=file]").setInputFiles({ name: "note-cadrage.pdf", mimeType: "application/pdf", buffer: PDF });
    await d.getByLabel("Titre").fill("Note de cadrage du forum");
    await d.getByLabel("Type").selectOption("note_interne");
    await d.getByRole("button", { name: "Enregistrer" }).click();
    await toast(page, "Document ajouté");
    await expect(page.getByText("Note de cadrage du forum")).toBeVisible();
    const req = page.context().waitForEvent("request", (r) => r.url().includes("/storage/v1/object/sign/documents/"));
    await page.getByRole("row", { name: /Note de cadrage/ }).getByRole("button", { name: "Télécharger" }).click();
    expect((await req).url()).toContain("download=");
    await shot(page, "31-documents");
  });

  test("archives, export complet et tableau de bord", async ({ page }) => {
    const { admin } = readState();
    await login(page, admin.email, admin.password);
    await page.goto("/archives");
    await expect(page.getByRole("heading", { name: "Forum 2026 (test automatisé)" })).toBeVisible();
    await shot(page, "32-archives");
    const x = await page.request.get(`/api/export/edition/${editionId}`);
    expect(x.status()).toBe(200);
    expect((await x.body()).length).toBeGreaterThan(5000);
    await page.goto("/tableau-de-bord");
    await expect(page.getByText(/tâche\(s\) en retard/)).toBeVisible();
    await expect(page.getByText("Avancement par commission")).toBeVisible();
    await shot(page, "33-tableau-de-bord");
  });
});
