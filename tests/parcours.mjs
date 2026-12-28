// Parcours complets coach et élève dans un vrai navigateur, à partir d'une base vide.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const URL_ = process.env.APP_URL ?? "http://localhost:3100", shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch();
const errors = [];
const open = async (options) => { const ctx = await browser.newContext({ locale: "fr-FR", ...options }); await ctx.addInitScript(() => { const get = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return get.call(this, k) ?? (k.startsWith("nouveautes:") ? "9" : k.startsWith("programme-vu:") ? "9e15" : k.startsWith("place:") && !get.call(this, "test-place") ? "9" : k.startsWith("niveaux:") && !get.call(this, "test-niveaux") ? JSON.stringify({ muscle_up: 999, traction: 999, dips: 999, squat: 999 }) : null); }; }); const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && !/Failed to load resource|ERR_INTERNET/.test(m.text()) && errors.push(m.text())); page.on("dialog", (d) => d.accept(d.type() === "prompt" ? page.answers?.shift() ?? "" : undefined)); return page; };
const shot = async (p, name) => { if (await p.locator(".wheel").count()) await p.waitForTimeout(900); if (shots) await p.screenshot({ path: `${shots}/${name}.png`, fullPage: true }); const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(over <= 0, `débordement horizontal ${name}: ${over}px`); };
const step = async (name, fn) => { try { await fn(); console.log("  ✓", name); } catch (e) { for (const p of [coach, eleve]) console.log("page:", p.url(), (await p.locator("body").innerText()).slice(0, 500)); if (shots) { await coach.screenshot({ path: `${shots}/ECHEC-coach.png` }); await eleve.screenshot({ path: `${shots}/ECHEC-eleve.png` }); } throw new Error(`${name}\n${e.message}`); } };
const coach = await open({ viewport: { width: 1200, height: 900 } }), eleve = await open(devices["iPhone 13"]);
const see = (p, t) => p.getByText(t).first().waitFor();
let link, sessionUrl;

const fiche = async () => { await coach.goto(`${URL_}/coach/eleves`); await coach.locator("main ul a", { hasText: "Alex Martin" }).click(); await coach.waitForURL(/eleves\/.{36}/); };
// Déplie un exercice dans la séance.
const deplie = (p, name) => p.getByRole("button", { name: new RegExp(`^${name}`), expanded: false }).click();
const dossier = async (k) => { await coach.waitForURL(/eleves\/.{36}/); await coach.locator(`main ul a[href$="?d=${k}"]`).click(); await coach.waitForURL(`**?d=${k}`); };
await step("installation : mauvais code refusé, puis compte coach créé", async () => {
  await coach.goto(`${URL_}/installation`);
  const fill = async (code) => { await coach.getByLabel("Code d'installation").fill(code); await coach.getByLabel("Ton nom").fill("Sam Coach"); await coach.getByLabel("Email").fill("coach@test.fr"); await coach.getByLabel("Nouveau mot de passe").fill("motdepasse-coach"); await coach.getByLabel("Répète le mot de passe").fill("motdepasse-coach"); await coach.getByRole("button", { name: "Créer mon compte" }).click(); };
  await fill("mauvais"); await see(coach, "Code d'installation incorrect");
  await fill("code-de-test-local"); await coach.waitForURL("**/coach");
  await eleve.goto(`${URL_}/installation`); await eleve.waitForURL("**/connexion"); await shot(eleve, "01-connexion");
});
await step("bibliothèque d'exercices : base, ajout, modification", async () => {
  await coach.goto(`${URL_}/coach/exercices`); await coach.getByRole("button", { name: "Ajouter les 25 exercices" }).click(); await see(coach, "Développé couché");
  await coach.getByText("Ajouter un exercice", { exact: true }).click(); const f = coach.locator("form").filter({ has: coach.getByRole("button", { name: "Ajouter", exact: true }) });
  await f.getByLabel("Nom").fill("Kettlebell swing"); await f.getByLabel("Muscle", { exact: true }).fill("Fessiers"); await f.getByLabel("Lien vidéo").fill("https://example.com/swing"); await f.getByRole("button").click(); await see(coach, "Exercice ajouté");
  await coach.locator("summary", { hasText: "Kettlebell swing" }).waitFor();
});
await step("création d'un programme et duplication de semaine", async () => {
  await coach.goto(`${URL_}/coach/programmes`); await coach.getByLabel("Titre").fill("Full body"); await coach.getByLabel("Nombre de semaines").fill("1"); await coach.getByRole("button", { name: "Créer", exact: true }).click(); await coach.waitForURL(/programmes\/.{36}/);
  for (let d = 1; d <= 2; d++) await coach.getByRole("button", { name: "+ Ajouter une séance" }).click();
  // Une séance aujourd'hui, l'autre un autre jour.
  const day = ((new Date(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date())).getUTCDay() + 6) % 7) + 1;
  await coach.getByLabel("Jour").nth(0).selectOption(String(day)); await coach.getByLabel("Jour").nth(1).selectOption(String(day === 7 ? 1 : 7));
  await coach.getByLabel("Séance", { exact: true }).nth(0).fill("Séance A");
  const add = coach.getByLabel("Ajouter un exercice"); await add.nth(0).selectOption({ label: "Squat" }); await add.nth(0).selectOption({ label: "Kettlebell swing" }); await add.nth(1).selectOption({ label: "Planche" });
  await coach.getByLabel("Séries").first().fill("2"); await coach.getByLabel("Reps").first().fill("8-10"); await coach.getByLabel("Charge").first().fill("60 kg"); await coach.getByLabel("RPE").first().fill("8"); await coach.getByLabel("Commentaire").first().fill("Descends lentement"); await coach.getByLabel("Charge").nth(1).fill("20 kg");
  coach.answers = ["Gainage latéral", "Abdominaux"]; await coach.getByRole("button", { name: "Nouvel exercice" }).nth(1).click(); await coach.getByLabel("Exercice", { exact: true }).nth(3).waitFor();
  await coach.getByRole("button", { name: "Dupliquer la semaine" }).click(); await coach.getByRole("button", { name: "Enregistrer le programme" }).click(); await see(coach, "Programme enregistré");
  await coach.reload(); assert.equal(await coach.getByLabel("Exercice", { exact: true }).count(), 4); await coach.getByRole("button", { name: "S2" }).click(); assert.equal(await coach.getByLabel("Exercice", { exact: true }).count(), 4); await shot(coach, "02-editeur");
  await coach.setViewportSize({ width: 390, height: 844 }); await shot(coach, "03-editeur-mobile"); await coach.setViewportSize({ width: 1200, height: 900 });
});
await step("invitation d'un élève et assignation", async () => {
  await coach.goto(`${URL_}/coach/eleves`); await coach.getByLabel("Nom", { exact: true }).fill("Alex Martin"); await coach.getByLabel("Email", { exact: true }).fill("alex@test.fr"); await coach.getByLabel("Objectif (facultatif)").fill("Prise de muscle"); await coach.getByRole("button", { name: "Créer son accès" }).click();
  link = await coach.getByLabel("Lien d'accès").inputValue(); assert.match(link, /\/invitation\/.{40,}/);
  await coach.locator("main ul a", { hasText: "Alex Martin" }).click(); await dossier("programme"); await coach.getByText("Assigner un programme").click(); await coach.getByRole("button", { name: "Assigner", exact: true }).click(); await coach.waitForURL(/programmes\/.{36}/); await see(coach, "Programme personnel de Alex Martin");
});
await step("l'élève ouvre son lien, choisit son mot de passe et son consentement", async () => {
  await eleve.goto(link); assert.equal(await eleve.getByLabel("Ton email").inputValue(), "alex@test.fr"); await eleve.getByLabel("Nouveau mot de passe").fill("motdepasse-alex"); await eleve.getByLabel("Répète le mot de passe").fill("motdepasse-alex"); await eleve.getByRole("button", { name: "Accéder à mon espace" }).click();
  await see(eleve, "Bienvenue Alex"); await shot(eleve, "04-consentement"); await eleve.getByRole("button", { name: "J'accepte" }).click(); await see(eleve, "Prêt à t'entraîner ?"); await see(eleve, "Séance A"); await shot(eleve, "05-aujourdhui");
// Lien retouché : l'élève connecté entre directement, un autre appareil passe par la connexion.
  await eleve.goto(link); await eleve.waitForURL(`${URL_}/eleve`); await see(eleve, "Prêt à t'entraîner ?");
  const other = await open(); await other.goto(link); await other.waitForURL("**/connexion?lien=1"); await see(other, "Ce lien a déjà servi"); assert.equal(await other.getByLabel("Nouveau mot de passe").count(), 0); await other.goto(`${URL_}/invitation/nimportequoi`); await other.waitForURL("**/connexion?lien=1"); await other.context().close();
  // La connexion est gardée plus d'un an sur le téléphone.
  const kept = (await eleve.context().cookies()).filter((c) => c.name.includes("auth-token")); assert.ok(kept.length && kept.every((c) => c.httpOnly && c.expires * 1000 > Date.now() + 365 * 86400_000), "connexion gardée");
});
await step("mode séance : série cochée, chrono, reprise après coupure réseau", async () => {
  assert.equal(await eleve.getByText("Comment tu te sens").count(), 0); await eleve.getByRole("navigation", { name: "Menu" }).getByRole("link", { name: "Forme" }).click(); await eleve.waitForURL("**/forme");
  for (const b of ["Fatigue : Élevée", "Sommeil : Moyen", "Articulations : Rien"]) await eleve.getByRole("button", { name: b }).click();
  await eleve.getByRole("button", { name: "Valider ma forme" }).click(); await see(eleve, "Ta forme du jour"); await shot(eleve, "05b-forme"); await eleve.goto(`${URL_}/eleve`);
  await eleve.getByRole("link", { name: "Commencer la séance" }).click(); await eleve.waitForURL(/seance/); sessionUrl = eleve.url();
  assert.equal(await eleve.getByLabel("Squat, série 1, charge en kg").inputValue(), "60");
  await eleve.getByRole("button", { name: "-10 % sur le renfo" }).click(); await deplie(eleve, "Kettlebell swing"); assert.equal(await eleve.getByLabel("Kettlebell swing, série 1, charge en kg").inputValue(), "18"); assert.equal(await eleve.getByLabel("Squat, série 1, charge en kg").count(), 0); await deplie(eleve, "Squat"); assert.equal(await eleve.getByLabel("Squat, série 1, charge en kg").inputValue(), "60");
  await eleve.getByLabel("Squat, série 1, charge en kg").fill("62,5"); await eleve.getByRole("button", { name: "Squat, série 1 faite" }).click(); await eleve.getByRole("timer").waitFor(); await see(eleve, "✓ Enregistré"); await shot(eleve, "06-seance");
  await eleve.context().setOffline(true); await eleve.getByRole("button", { name: "Squat, série 2 faite" }).click(); await see(eleve, "Pas de réseau"); await eleve.getByLabel("Kettlebell swing, série 1, charge en kg").waitFor(); // passage automatique au suivant
  await eleve.context().setOffline(false); await see(eleve, "✓ Enregistré"); await eleve.reload(); await eleve.getByLabel("Kettlebell swing, série 1, charge en kg").waitFor(); await shot(eleve, "06b-seance"); await deplie(eleve, "Squat");
  assert.equal(await eleve.getByLabel("Squat, série 1, charge en kg").inputValue(), "62,5"); assert.equal(await eleve.getByRole("button", { name: "Squat, série 2 faite" }).getAttribute("aria-pressed"), "true");
});
await step("fin de séance avec commentaire", async () => {
  assert.equal(await eleve.getByText("Ton ressenti").count(), 0); await eleve.getByLabel("Commentaire pour ton coach").fill("Super séance"); await eleve.getByRole("button", { name: "Terminer la séance" }).click(); await see(eleve, "Bien joué, séance terminée"); await see(eleve, "✓ Enregistré");
  await eleve.getByRole("link", { name: "Programme", exact: true }).click(); await see(eleve, "Faite"); await shot(eleve, "07-programme");
});
await step("poids et courbes de l'élève", async () => {
  await eleve.goto(`${URL_}/eleve/progres`); await eleve.getByLabel("Poids (kg)").fill("71,4"); await eleve.getByRole("button", { name: "Ajouter", exact: true }).click(); await see(eleve, "Catégorie : -73 kg"); await see(eleve, "71,4 kg"); await see(eleve, "62,5 kg"); await shot(eleve, "08-progres");
});
await step("le coach voit la séance et remplit la fiche", async () => {
  await coach.goto(`${URL_}/coach`); await see(coach, "Super séance"); await see(coach, /1 \/ 2 faites/); await see(coach, "Fatigue élevée"); await shot(coach, "09-suivi"); await fiche(); await dossier("fiche");
  await coach.getByLabel("Blessures et douleurs").fill("Genou gauche"); await coach.getByLabel("Notes privées").fill("NOTE-SECRETE"); await coach.getByRole("button", { name: "Enregistrer", exact: true }).click(); await see(coach, "Fiche enregistrée"); await shot(coach, "10-fiche");
  await eleve.goto(`${URL_}/eleve/profil`); await see(eleve, "Genou gauche"); assert.ok(!(await eleve.content()).includes("NOTE-SECRETE")); await shot(eleve, "11-profil");
});
await step("le coach modifie un programme en cours sans perdre la séance faite", async () => {
  await fiche(); await dossier("programme"); await coach.getByRole("link", { name: "Modifier", exact: true }).click(); await coach.getByLabel("Charge").first().fill("65 kg"); await coach.getByRole("button", { name: "Enregistrer le programme" }).click(); await see(coach, "Programme enregistré");
  await eleve.goto(sessionUrl); await see(eleve, "65 kg"); await deplie(eleve, "Squat"); assert.equal(await eleve.getByLabel("Squat, série 1, charge en kg").inputValue(), "62,5");
});
await step("programme donné à l'invitation, vague, EMOM et exercice libre", async () => {
  await coach.goto(`${URL_}/coach/programmes`); await coach.getByText("Créer un programme").click(); await coach.getByLabel("Titre").fill("Formats"); await coach.getByLabel("Nombre de semaines").fill("2"); await coach.getByRole("button", { name: "Créer", exact: true }).click(); await coach.waitForURL(/programmes\/.{36}/);
  await coach.getByRole("button", { name: "+ Ajouter une séance" }).click(); const add = coach.getByLabel("Ajouter un exercice"); const rows = [["Squat", "3", "5 / 3 / 1", "100 / 107,5 / 115 kg (TEST)"], ["Dips", "2", "1 EMOM", "+2,5 kg"], ["Pompes", "1", "Libre", ""], ["Hip thrust", "1", "15", "PDC"]];
  for (const [i, [name, sets, reps, load]] of rows.entries()) { await add.selectOption({ label: name }); await coach.getByLabel("Séries").nth(i).fill(sets); await coach.getByLabel("Reps").nth(i).fill(reps); await coach.getByLabel("Charge").nth(i).fill(load); }
  await coach.getByRole("button", { name: "Enregistrer le programme" }).click(); await see(coach, "Programme enregistré");
  await coach.goto(`${URL_}/coach/eleves`); await coach.getByText("Inviter un élève").click(); await coach.getByLabel("Nom", { exact: true }).fill("Nora Essai"); await coach.getByLabel("Email", { exact: true }).fill("nora@test.fr"); await coach.getByLabel("Son programme").selectOption({ label: "Formats" }); await shot(coach, "14-invitation"); await coach.getByRole("button", { name: "Créer son accès" }).click(); await see(coach, "Programme « Formats » donné");
  const nora = await open(devices["iPhone 13"]); await nora.goto(await coach.getByLabel("Lien d'accès").inputValue()); await nora.getByLabel("Nouveau mot de passe").fill("motdepasse-nora"); await nora.getByLabel("Répète le mot de passe").fill("motdepasse-nora"); await nora.getByRole("button", { name: "Accéder à mon espace" }).click(); await nora.getByRole("button", { name: "J'accepte" }).click(); await nora.waitForURL("**/eleve");
  await nora.goto(`${URL_}/eleve/programme`); await see(nora, "Formats"); assert.equal(await nora.getByText("Full body").count(), 0); await nora.locator('a[href*="/eleve/seance/"]').first().click(); await nora.waitForURL(/seance/);
  const kg = (x) => nora.getByLabel(`${x}, charge en kg`).inputValue(), reps = (x) => nora.getByLabel(`${x}, répétitions`).inputValue();
  assert.deepEqual([await kg("Squat, série 1"), await kg("Squat, série 2"), await kg("Squat, série 3"), await reps("Squat, série 1"), await reps("Squat, série 3")], ["100", "107,5", "115", "5", "1"]); await deplie(nora, "Hip thrust"); assert.equal(await kg("Hip thrust, série 1"), ""); await deplie(nora, "Dips"); assert.equal(await kg("Dips, série 1"), "2,5");
  await see(nora, "EMOM 2 min · 1 par minute"); await nora.getByRole("button", { name: "Lancer le chrono EMOM" }).click(); await see(nora, "Prépare-toi"); await see(nora, "Minute 1 / 2"); await shot(nora, "15-emom"); await nora.getByRole("button", { name: "Arrêter" }).click();
  await deplie(nora, "Pompes"); await nora.getByLabel("Pompes, série 1, répétitions").fill("20"); await nora.getByRole("button", { name: "Pompes, série 1 faite" }).click(); await nora.getByRole("button", { name: "+ Ajouter une série" }).click(); await nora.getByRole("button", { name: "Pompes, série 2 faite" }).click(); await see(nora, "✓ Enregistré"); await nora.reload(); await deplie(nora, "Pompes"); assert.equal(await reps("Pompes, série 2"), "20");
  await nora.goto(sessionUrl); await see(nora, /introuvable|n'existe/i); await nora.context().close();
  await coach.goto(`${URL_}/coach/eleves`); await coach.locator("main ul a", { hasText: "Nora Essai" }).click(); await dossier("programme");
  // Un programme dont toutes les dates sont passées : alerte sur le suivi, la liste et le dossier, puis disparition.
  const give = async (start) => { await coach.locator("#assigner").evaluate((x) => { x.open = true; }); const f = coach.locator("#assigner form"); await f.getByLabel("Modèle").selectOption({ label: "Formats" }); await f.getByLabel("Semaine de départ").fill(start); await f.getByRole("button", { name: "Assigner" }).click(); await coach.waitForURL(/programmes\/.{36}/); };
  await give("2025-01-06"); await coach.setViewportSize({ width: 390, height: 844 }); await coach.goto(`${URL_}/coach/eleves`); await see(coach, "🏁 Programme fini"); await shot(coach, "47-eleves-dossiers"); await coach.goto(`${URL_}/coach`); await coach.getByRole("region", { name: "Programmes finis" }).getByText("Nora Essai").waitFor(); await shot(coach, "48-alerte"); await coach.setViewportSize({ width: 1200, height: 900 });
  await coach.getByRole("link", { name: "Donner la suite" }).click(); await coach.waitForURL(/d=programme/); await give(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)); await coach.goto(`${URL_}/coach`); await see(coach, "Suivi de la semaine"); assert.equal(await coach.getByText("Programme fini").count(), 0);
  await coach.goto(`${URL_}/coach/eleves`); await coach.locator("main ul a", { hasText: "Nora Essai" }).click(); await dossier("acces"); await coach.getByText("Supprimer définitivement").click(); await coach.getByLabel("Écris SUPPRIMER").fill("SUPPRIMER"); await coach.getByRole("button", { name: "Supprimer l'élève et ses données" }).click(); await coach.waitForURL("**/coach/eleves");
});
await step("calendrier : compétition ajoutée, vue par l'élève, modifiée, supprimée", async () => {
  const plus = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  await coach.goto(`${URL_}/coach/eleves`); await coach.locator("main ul a", { hasText: "Alex Martin" }).click(); await dossier("calendrier"); await coach.getByText("Ajouter une compétition ou une date").click();
  const f = coach.locator("form").filter({ has: coach.getByRole("button", { name: "Ajouter au calendrier" }) });
  await f.getByLabel("Titre").fill("Open de Paris"); await f.getByLabel("Date", { exact: true }).fill(plus(40)); await f.getByLabel("Dernier jour").fill(plus(39)); await f.getByRole("button").click(); await see(coach, "Le dernier jour doit être après");
  await f.getByLabel("Dernier jour").fill(plus(41)); await f.getByLabel("Lieu").fill("Paris"); await f.getByLabel("Objectifs").fill("Ouverture traction 50 kg"); await f.getByRole("button").click(); await see(coach, "Ajouté au calendrier"); await shot(coach, "16-calendrier-coach");
  await coach.goto(`${URL_}/coach`); await see(coach, "Compétitions et dates à venir"); await see(coach, /^J-(39|40|41)$/); await shot(coach, "17-suivi");
  await eleve.goto(`${URL_}/eleve`); await see(eleve, "Prochaine compétition"); await see(eleve, "Open de Paris"); await shot(eleve, "18-accueil"); await eleve.getByRole("navigation", { name: "Menu" }).getByRole("link", { name: "Calendrier" }).click(); await eleve.waitForURL("**/calendrier"); await see(eleve, "Ouverture traction 50 kg"); await see(eleve, "Séance A"); await shot(eleve, "19-calendrier");
  const day = eleve.getByRole("button", { name: /Open de Paris/ }); for (let i = 0; i < 3 && !(await day.count()); i++) await eleve.getByRole("button", { name: "Mois suivant" }).click(); await day.first().click(); await see(eleve, "Compétition"); await shot(eleve, "20-mois-competition");
  await coach.goto(`${URL_}/coach/eleves`); await coach.locator("main ul a", { hasText: "Alex Martin" }).click(); await dossier("calendrier"); await coach.locator("summary", { hasText: "Open de Paris" }).click(); const g = coach.locator("details[open]").filter({ hasText: "Open de Paris" }); await g.getByLabel("Titre").fill("Open de Lyon"); await g.getByRole("button", { name: "Enregistrer", exact: true }).click(); await coach.locator("summary", { hasText: "Open de Lyon" }).waitFor();
  await coach.getByRole("button", { name: "Supprimer cette date" }).click(); await coach.locator("summary", { hasText: "Open de Lyon" }).waitFor({ state: "detached" }); await eleve.goto(`${URL_}/eleve`); assert.equal(await eleve.getByText("Prochaine compétition").count(), 0);
});
await step("records, objectifs, pourcentages et nouveau record", async () => {
  await fiche(); await shot(coach, "44-dossier"); await dossier("records"); await coach.getByText("Ajouter un record").click(); const f = coach.locator("form").filter({ has: coach.getByRole("button", { name: "Ajouter ce record" }) });
  await f.getByLabel("Mouvement").selectOption({ label: "Squat" }); await f.getByLabel("Charge pour 1 rep").fill("100"); await f.getByRole("button").click(); await see(coach, "Record enregistré");
  await coach.getByText("Fixer ses objectifs").click(); await coach.getByLabel("Squat (kg)").fill("120"); await coach.getByRole("button", { name: "Enregistrer les objectifs" }).click(); await see(coach, "Objectif 120 kg");
  await fiche(); await dossier("programme"); await coach.getByRole("link", { name: "Modifier", exact: true }).click(); await coach.getByRole("button", { name: "S2" }).click(); await coach.getByLabel("Charge").first().fill("80 %"); await see(coach, "= 80 kg (max squat 100 kg)");
  await coach.getByText("Ajuster les charges de la semaine").click(); await coach.locator('select:has(option[value="other"])').selectOption("other"); await coach.getByRole("button", { name: "+ 2,5 kg" }).click(); assert.equal(await coach.getByLabel("Charge").nth(1).inputValue(), "22,5 kg"); await shot(coach, "21-editeur-pourcentage");
  await coach.getByRole("button", { name: "Enregistrer le programme" }).click(); await see(coach, "Programme enregistré");
  await eleve.goto(`${URL_}/eleve/programme`); await eleve.getByRole("button", { name: /^Semaine 2/ }).click(); await eleve.getByRole("heading", { name: "Semaine 2" }).waitFor(); await shot(eleve, "07b-semaine2"); await eleve.locator("main").getByRole("link", { name: /Séance A/ }).click(); await eleve.waitForURL(/seance/);
  await see(eleve, "80 kg (80 %)"); assert.equal(await eleve.getByLabel("Squat, série 1, charge en kg").inputValue(), "80"); await eleve.getByText("Disques pour 80 kg").click(); await see(eleve, "1 × 25 + 1 × 5");
  await eleve.getByLabel("Squat, série 1, charge en kg").fill("105"); await eleve.getByRole("button", { name: "Squat, série 1 faite" }).click(); await eleve.getByRole("button", { name: "Terminer la séance" }).click(); await see(eleve, "Nouveau record"); await shot(eleve, "22-record");
  await eleve.getByRole("button", { name: "Valider ce record" }).click(); await eleve.getByText("Nouveau record").waitFor({ state: "detached" }); await eleve.goto(`${URL_}/eleve/progres`); await see(eleve, "+5 kg depuis le début"); await see(eleve, "Trophées"); await shot(eleve, "23-progres");
});
await step("feuille de match remplie par l'élève, vue par le coach", async () => {
  await fiche(); await dossier("calendrier"); await coach.getByText("Ajouter une compétition ou une date").click(); const f = coach.locator("form").filter({ has: coach.getByRole("button", { name: "Ajouter au calendrier" }) });
  await f.getByLabel("Titre").fill("Open de Nice"); await f.getByLabel("Date", { exact: true }).fill(new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10)); await f.getByRole("button").click(); await see(coach, "Ajouté au calendrier");
  await eleve.goto(`${URL_}/eleve`); await eleve.getByRole("link", { name: /Prochaine compétition/ }).click(); await eleve.waitForURL(/competition/); await eleve.getByRole("button", { name: "Proposer des essais" }).click();
  assert.deepEqual(await Promise.all([1, 2, 3].map((n) => eleve.getByLabel(`Squat, essai ${n}, charge en kg`).inputValue())), ["95", "100", "107,5"]);
  await eleve.getByRole("button", { name: "Squat, essai 1 validé" }).click(); await eleve.getByRole("button", { name: "Enregistrer la feuille" }).click(); await see(eleve, "Feuille de match enregistrée"); await eleve.reload(); assert.equal(await eleve.getByRole("button", { name: "Squat, essai 1 validé" }).getAttribute("aria-pressed"), "true"); await shot(eleve, "24-match");
  await fiche(); await dossier("calendrier"); await coach.locator("summary", { hasText: "Open de Nice" }).click(); assert.equal(await coach.getByLabel("Squat, essai 3, charge en kg").inputValue(), "107,5"); await shot(coach, "25-fiche");
  await coach.setViewportSize({ width: 390, height: 844 }); await shot(coach, "26-fiche-mobile"); await fiche(); await shot(coach, "45-dossier-mobile"); for (const k of ["seances", "progression", "forme", "fiche"]) { await coach.goto(coach.url().split("?")[0] + `?d=${k}`); await coach.getByRole("navigation", { name: "Autres dossiers" }).waitFor(); await shot(coach, `46-${k}`); } await coach.goto(`${URL_}/coach/eleves`); await see(coach, "Records de l'équipe"); await shot(coach, "27-eleves-mobile"); await coach.setViewportSize({ width: 1200, height: 900 });
});
await step("retour du coach sur une séance, réponse de l'élève", async () => {
  await coach.goto(`${URL_}/coach`); const c = coach.locator(".card", { hasText: "Super séance" }).last(); await c.getByText("Faire un retour").click(); await c.getByRole("textbox").fill("Belle profondeur au squat"); await c.getByRole("button", { name: "Envoyer mon retour" }).click(); await see(coach, "Tu as répondu");
  await eleve.goto(`${URL_}/eleve`); await eleve.getByRole("link", { name: "Messages, 1 non lu" }).click(); await see(eleve, "Belle profondeur au squat"); await eleve.getByRole("link", { name: "Messages", exact: true }).waitFor();
  await eleve.getByLabel("Ton message").fill("Merci coach"); await eleve.getByRole("button", { name: "Envoyer" }).click(); await eleve.locator("ol").getByText("Merci coach").waitFor(); await shot(eleve, "28-messages");
  await coach.goto(`${URL_}/coach`); await see(coach, "1 message non lu"); await coach.getByRole("navigation", { name: "Menu" }).getByRole("link", { name: "Messages, 1 non lu" }).waitFor(); await shot(coach, "29-suivi"); await coach.setViewportSize({ width: 390, height: 844 }); await shot(coach, "30-suivi-mobile"); await coach.goto(`${URL_}/coach/messages`); await see(coach, "Merci coach"); await shot(coach, "31-messages"); await coach.locator("main ul a").first().click(); await coach.waitForURL(/messages\/.{36}/); await see(coach, "Lu"); await coach.setViewportSize({ width: 1200, height: 900 });
});
await step("guides, outils, calendrier d'équipe et aperçu élève", async () => {
  await coach.goto(`${URL_}/coach/guides`); await coach.getByText("Écrire un guide").click(); await coach.getByLabel("Titre", { exact: true }).fill("Le jour J"); await coach.getByLabel("Rubrique").fill("Compétition"); await coach.getByLabel("Texte").fill("## Matin\n- Pesée\n- Repas léger"); await coach.getByRole("button", { name: "Ajouter le guide" }).click(); await see(coach, "Guide ajouté");
  await eleve.goto(`${URL_}/eleve/guides`); await eleve.getByText("Le jour J").click(); await see(eleve, "Repas léger"); await shot(eleve, "32-guides");
  await eleve.goto(`${URL_}/eleve/outils`); await eleve.getByRole("button", { name: "Squat" }).click(); await eleve.getByLabel("Barre visée").fill("100"); await see(eleve, "1 × 25 + 1 × 15"); await shot(eleve, "33-outils"); await eleve.goto(`${URL_}/eleve/profil`); await shot(eleve, "34-profil"); await eleve.goto(`${URL_}/eleve`); await shot(eleve, "35-accueil");
  await coach.goto(`${URL_}/coach/calendrier`); await see(coach, /Alex Martin/); await shot(coach, "36-equipe"); await coach.goto(`${URL_}/coach/outils`); await see(coach, "Pourcentages de ton max");
  await fiche(); await coach.getByRole("link", { name: "Voir son écran" }).click(); await see(coach, "Aperçu"); await see(coach, "Prêt à t'entraîner ?"); await shot(coach, "37-apercu");
});
await step("photo de fond de l'élève : choisie, visible par lui seul, retirée", async () => {
  await eleve.goto(`${URL_}/eleve/profil`); assert.equal(await eleve.locator(".photo").count(), 0);
  // Fausse photo : ciel dégradé et montagnes, dessinée dans la page.
  const url = await eleve.evaluate(() => { const c = document.createElement("canvas"); c.width = 1800; c.height = 2600; const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 2600); g.addColorStop(0, "#ffd9a0"); g.addColorStop(0.5, "#e0567a"); g.addColorStop(1, "#2b1d5a"); x.fillStyle = g; x.fillRect(0, 0, 1800, 2600); x.fillStyle = "#1a1238"; x.beginPath(); x.moveTo(0, 2600); for (const [a, b] of [[0, 1700], [500, 1100], [900, 1600], [1300, 1000], [1800, 1500], [1800, 2600]]) x.lineTo(a, b); x.fill(); return c.toDataURL("image/png").split(",")[1]; });
  const file = eleve.locator('input[type="file"]'); await file.setInputFiles({ name: "x.jpg", mimeType: "image/jpeg", buffer: Buffer.from("pas une image") }); await see(eleve, "Cette photo n'est pas utilisable");
  await file.setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: Buffer.from(url, "base64") }); await eleve.getByLabel("Aperçu de ton fond").waitFor(); await eleve.getByRole("slider").fill("55"); await eleve.getByRole("button", { name: "Enregistrer mon fond" }).click(); await see(eleve, "Fond enregistré"); await eleve.locator(".photo").waitFor({ state: "attached" }); await shot(eleve, "40-fond-profil");
  const accent = (p) => p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim()), own = await accent(eleve), app = await accent(coach); assert.match(own, /^#[0-9a-f]{6}$/); assert.notEqual(own, app);
  const src = (await eleve.locator(".photo").getAttribute("style")).match(/\/fond\?v=[^"&]+/)[0], r = await eleve.request.get(URL_ + src); assert.equal(r.status(), 200); assert.equal(r.headers()["content-type"], "image/jpeg"); assert.ok((await r.body()).length < 700_000);
  assert.equal((await coach.request.get(URL_ + src)).status(), 404); assert.equal((await (await open()).request.get(URL_ + src)).status(), 403);
  await eleve.goto(`${URL_}/eleve`); await eleve.waitForLoadState("networkidle"); await shot(eleve, "41-fond-accueil"); await eleve.goto(`${URL_}/eleve/progres`); await shot(eleve, "42-fond-progres");
  await eleve.goto(`${URL_}/eleve/profil`); await eleve.getByLabel("Accorder les couleurs").uncheck(); await eleve.getByRole("button", { name: "Enregistrer mon fond" }).click(); await eleve.waitForFunction((c) => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() === c, app); await eleve.reload(); await eleve.getByLabel("Accorder les couleurs").check(); await eleve.locator("input[name=colors]:not([value=''])").waitFor({ state: "attached" }); await eleve.getByRole("button", { name: "Enregistrer mon fond" }).click(); await eleve.waitForFunction((c) => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() === c, own);
  await eleve.getByRole("button", { name: "Retirer ma photo" }).click(); await eleve.locator(".photo").waitFor({ state: "detached" }); await eleve.waitForFunction((c) => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() === c, app);
});
await step("couleur du texte choisie par l'élève, pour lui seul", async () => {
  const ink = (p) => p.evaluate(() => getComputedStyle(document.querySelector("main h2, main h1:not(.sr-only)")).color), press = async (name) => { await eleve.getByRole("button", { name, exact: true }).click(); await eleve.locator(`button[aria-pressed="true"]${name === "D'origine" ? "" : `[aria-label="${name}"]`}`).first().waitFor(); await see(eleve, "✓ Couleur appliquée"); };
  await eleve.goto(`${URL_}/eleve/profil`); const before = await ink(eleve); await press("Bleu"); assert.equal(await ink(eleve), "rgb(124, 192, 255)"); await shot(eleve, "49-couleur-texte");
  await eleve.goto(`${URL_}/eleve`); assert.equal(await ink(eleve), "rgb(124, 192, 255)"); await eleve.waitForLoadState("networkidle"); await shot(eleve, "50-couleur-accueil"); await coach.goto(`${URL_}/coach`); assert.equal(await ink(coach), before);
  await eleve.goto(`${URL_}/eleve/profil`); await eleve.getByLabel("Autre couleur").fill("#101010"); await eleve.getByRole("button", { name: "Appliquer" }).click(); await see(eleve, "✓ Couleur appliquée"); assert.ok(Number((await ink(eleve)).match(/\d+/)[0]) > 120, "couleur illisible non corrigée");
  await eleve.reload(); await eleve.getByRole("button", { name: "D'origine" }).click(); await eleve.waitForFunction(() => !document.documentElement.style.getPropertyValue("--ink")); assert.equal(await ink(eleve), before);
});
await step("accueil élève : les jours défilent, le menu suit le jour choisi", async () => {
  await eleve.goto(`${URL_}/eleve`); const strip = eleve.locator(".days"), menu = eleve.getByRole("navigation", { name: "Menu" }), days = strip.getByRole("button"), n = await days.count(); assert.equal(n, 14);
  const view = async () => strip.evaluate((x) => x.scrollLeft); assert.ok((await view()) < 5); await strip.evaluate((x) => x.scrollBy({ left: 400 })); await eleve.waitForFunction(() => document.querySelector(".days").scrollLeft > 200);
  const free = strip.getByRole("button", { name: /repos$/ }).last(); await free.click(); await menu.getByText("Repos", { exact: true }).waitFor(); await see(eleve, "Repos ce jour-là.");
  await strip.getByRole("button", { name: /Séance 2/ }).last().click(); await menu.locator(".wheel-center", { hasText: "Séance 2" }).waitFor(); await see(eleve, "Ouvrir la séance"); await shot(eleve, "54-jours");
  assert.match(await menu.locator(".wheel-center").getAttribute("href"), /\/eleve\/seance\//); await eleve.getByRole("button", { name: "Aujourd'hui", exact: true }).click(); await menu.locator(".wheel-center", { hasText: "Séance A" }).waitFor(); await eleve.waitForTimeout(500); await shot(eleve, "55-jours-retour");
});
await step("pop-up : nouveautés, programme modifié, nouvelle version", async () => {
  const pop = (p) => p.getByRole("dialog"), set = (p, k, v) => p.evaluate(([k, v]) => localStorage.setItem(k, v), [k, v]), wake = (p) => p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await eleve.goto(`${URL_}/eleve`); const id = (await (await eleve.request.get(`${URL_}/eleve/profil`)).text()).match(/api\/export\/([0-9a-f-]{36})/)[1];
  // Avoir fermé le pop-up avec un autre compte sur ce téléphone ne le masque pas ici.
  await set(eleve, "nouveautes:autre-compte", "9"); await set(eleve, `programme-vu:${id}`, "1"); await set(eleve, `nouveautes:${id}`, "0"); await eleve.reload();
  await pop(eleve).getByText("Ton programme a changé").waitFor(); await eleve.waitForTimeout(400); await eleve.screenshot(shots ? { path: `${shots}/56-popup-programme.png` } : {}); await pop(eleve).getByRole("button", { name: "Voir mon programme" }).click(); await eleve.waitForURL("**/eleve/programme"); await eleve.reload();
  await pop(eleve).getByText("vrais résultats de compétition").waitFor(); await eleve.waitForTimeout(400); await eleve.screenshot(shots ? { path: `${shots}/57-popup-nouveautes.png` } : {}); await pop(eleve).getByRole("button", { name: "C'est parti" }).click(); await pop(eleve).waitFor({ state: "detached" }).catch(() => {}); await eleve.reload(); await see(eleve, "Full body"); await eleve.waitForTimeout(300); assert.equal(await pop(eleve).count(), 0);
  // Une version plus récente est en ligne pendant que l'application est ouverte ; jamais pendant une séance.
  const live = async (route) => { const r = await route.fetch(), body = await r.json(); await route.fulfill({ json: { ...body, app: "2999-01-01.1" } }); };
  await eleve.route("**/api/version", live); await eleve.goto(sessionUrl); await see(eleve, "Séance A"); await Promise.all([eleve.waitForResponse("**/api/version"), wake(eleve)]); await eleve.waitForTimeout(300); assert.equal(await pop(eleve).count(), 0);
  await eleve.getByRole("link", { name: "Programme", exact: true }).click(); await pop(eleve).getByText("Mise à jour disponible").waitFor(); await eleve.waitForTimeout(400); await eleve.screenshot(shots ? { path: `${shots}/58-popup-version.png` } : {});
  await eleve.unroute("**/api/version"); await Promise.all([eleve.waitForNavigation(), pop(eleve).getByRole("button", { name: "Mettre à jour" }).click()]); await see(eleve, "Full body"); await eleve.waitForTimeout(300); assert.equal(await pop(eleve).count(), 0);
  assert.equal((await (await open()).request.get(`${URL_}/api/version`)).status(), 403);
});
await step("défilement fluide : barre du bas transparente et immobile", async () => {
  await coach.setViewportSize({ width: 390, height: 844 });
  const pages = [[eleve, "/eleve", "eleve"], [eleve, "/eleve/programme"], [eleve, "/eleve/calendrier"], [eleve, "/eleve/progres", "progres"], [eleve, "/eleve/profil", "profil"], [coach, "/coach", "coach"], [coach, "/coach/eleves"], [coach, "/coach/programmes"], [coach, "/coach/exercices"], [coach, "/coach/personnalisation"]];
  for (const [p, path, name] of pages) {
    const { width: w, height: h } = p.viewportSize();
    await p.goto(URL_ + path); await p.waitForLoadState("networkidle"); await p.mouse.move(w / 2, h / 2); await p.waitForTimeout(700);
    let first;
    // Sous la barre, l'image ne change pas d'un pixel, sans laisser à la page le temps de se recaler.
    for (const [y, tag] of [[0, "haut"], [130, ""], [260, "milieu"], [1e6, "bas"]]) {
      await p.evaluate((y) => scrollTo(0, y), y); const bar = await p.screenshot({ clip: { x: 0, y: h - 56, width: w, height: 56 } }); first ??= bar;
      assert.ok(bar.equals(first), `${path} : la barre change à ${y} px`); if (shots && name && tag) await p.screenshot({ path: `${shots}/59-barre-${name}-${tag}.png` });
    }
    // Défiler ne déclenche ni animation ni recalcul de la page.
    assert.equal(await p.evaluate(() => document.getAnimations().filter((a) => a.timeline !== document.timeline).length), 0, `${path} : animation liée au défilement`);
    const cdp = await p.context().newCDPSession(p); await cdp.send("Performance.enable"); const count = async () => (await cdp.send("Performance.getMetrics")).metrics.find((m) => m.name === "LayoutCount").value;
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(100); const before = await count(); for (let i = 0; i < 15; i++) { await p.mouse.wheel(0, 40); await p.waitForTimeout(16); } const n = (await count()) - before; await cdp.detach(); assert.ok(n <= 3, `${path} : ${n} mises en page pendant le défilement`);
  }
  assert.equal(await eleve.locator(".dock").evaluate((e) => getComputedStyle(e).backgroundColor + getComputedStyle(e).backdropFilter), "rgba(0, 0, 0, 0)none"); await coach.setViewportSize({ width: 1200, height: 900 });
});
await step("niveaux : fête, paliers et image à partager", async () => {
  const pop = eleve.locator(".level-up"), row = (n) => eleve.locator("[aria-label=Niveaux] li", { hasText: n });
  await eleve.goto(`${URL_}/eleve/progres`); await row("Squat").getByText("Intermédiaire", { exact: true }).waitFor(); await see(eleve, "Plus que 22,5 kg avant Confirmé"); await row("Niveau général").getByText("Débutant", { exact: true }).waitFor(); await row("Dips").getByText("À débloquer").waitFor();
  await eleve.evaluate(() => localStorage.setItem("test-niveaux", "1")); await eleve.reload(); await eleve.waitForTimeout(700); assert.equal(await pop.isVisible(), false); // première visite : rien
  const add = async (lift, kg) => { const d = eleve.locator("details", { hasText: "Charge pour 1 rep" }); if (!(await d.evaluate((e) => e.open))) await eleve.getByText("Ajouter un record").click(); await eleve.getByLabel("Mouvement").selectOption({ label: lift }); await eleve.getByLabel("Charge pour 1 rep").fill(kg); await eleve.getByRole("button", { name: "Ajouter ce record" }).click(); };
  await add("Dips", "130"); await pop.getByRole("heading", { name: "Légende" }).waitFor(); await pop.getByText("Total : Intermédiaire").waitFor(); await eleve.waitForTimeout(1000); if (shots) await eleve.screenshot({ path: `${shots}/60-niveau.png` });
  const [file] = await Promise.all([eleve.waitForEvent("download"), pop.getByRole("button", { name: "Partager l'image" }).click()]); if (shots) await file.saveAs(`${shots}/61-partage.png`);
  await pop.getByRole("button", { name: "Continuer" }).click(); await add("Dips", "132,5"); await pop.getByText("Nouveau record").waitFor(); await pop.getByText("+2,5 kg").waitFor(); await pop.getByRole("button", { name: "Continuer" }).click();
  await eleve.reload(); await eleve.waitForTimeout(700); assert.equal(await pop.isVisible(), false); await eleve.getByText("Voir tous les paliers").click(); await see(eleve, "Paliers en kg pour la catégorie -73 kg."); await shot(eleve, "62-niveaux");
  await fiche(); await dossier("records"); await see(coach, "Ses niveaux"); await fiche(); await dossier("fiche"); await see(coach, "Actuelle : -73 kg"); const cat = coach.locator('select[name=weight_class]'); await cat.selectOption("-66 kg"); await coach.getByRole("button", { name: "Enregistrer", exact: true }).first().click(); await see(coach, "Actuelle : -66 kg"); await cat.selectOption(""); await coach.getByRole("button", { name: "Enregistrer", exact: true }).first().click(); await see(coach, "Actuelle : -73 kg"); await coach.goto(`${URL_}/coach/eleves`); await see(coach, "Intermédiaire"); await shot(coach, "63-equipe");
});
await step("où en es-tu : le programme se cale sur la séance choisie", async () => {
  const pop = eleve.locator("dialog[open]", { hasText: "Où en es-tu ?" });
  await eleve.goto(`${URL_}/eleve`); await eleve.waitForTimeout(800); assert.equal(await pop.count(), 0);
  await eleve.evaluate(() => localStorage.setItem("test-place", "1")); await eleve.reload(); await pop.waitFor(); await eleve.waitForTimeout(400); if (shots) await eleve.screenshot({ path: `${shots}/64-ou.png` });
  await pop.getByRole("button", { name: "Plus tard" }).click(); await eleve.reload(); await eleve.waitForTimeout(800); assert.equal(await pop.count(), 0); // reposée demain seulement
  await eleve.getByRole("button", { name: /Recaler mon programme/ }).click(); await pop.getByRole("button", { name: "Semaine 2" }).click(); await pop.getByLabel("Séance 2").check(); await pop.getByRole("button", { name: "Demain" }).click();
  await pop.getByRole("button", { name: "Caler mon programme" }).click(); await pop.waitFor({ state: "hidden" });
  const label = await eleve.evaluate(() => { const t = new Date(Date.now() + 864e5); return new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" }).format(t); });
  await eleve.locator(".days").getByRole("button", { name: `${label} : Séance 2` }).waitFor(); assert.equal(await eleve.getByRole("heading", { name: "À rattraper" }).count(), 0);
  await fiche(); await dossier("programme"); await see(coach, "Calé par l'élève à partir du"); await shot(coach, "65-cale-coach");
  await coach.getByRole("button", { name: "Lui redemander" }).click(); await see(coach, "n'a pas encore indiqué"); await eleve.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith("place:")) localStorage.removeItem(k); }); await eleve.goto(`${URL_}/eleve`); await pop.waitFor(); await eleve.evaluate(() => localStorage.removeItem("test-place"));
});
await step("relief animé : suit le pointeur, se désactive", async () => {
  // En bas de page, toutes les cartes visibles sont redressées et nettes.
  await coach.setViewportSize({ width: 390, height: 844 });
  for (const [p, path] of [[eleve, "/eleve"], [eleve, "/eleve/programme"], [eleve, "/eleve/progres"], [eleve, "/eleve/profil"], [coach, "/coach"], [coach, "/coach/eleves"], [coach, "/coach/programmes"], [coach, "/coach/personnalisation"]]) {
    await p.goto(URL_ + path); await p.evaluate(async () => { scrollTo(0, 1e6); await new Promise((r) => setTimeout(r, 700)); });
    const dim = await p.evaluate(() => [...document.querySelectorAll("main :is(.card, .list, .athlete, .folder)")].filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && Number(getComputedStyle(e).opacity) < 0.99; }).map((e) => e.innerText.slice(0, 40)));
    assert.deepEqual(dim, [], `cartes ternes en bas de ${path}`);
  }
  await coach.setViewportSize({ width: 1200, height: 900 });
  const slope = (p) => p.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".wheel")).getPropertyValue("--ry")) || 0);
  for (const [p, home, set] of [[coach, "/coach", "/coach/personnalisation"], [eleve, "/eleve", "/eleve/profil"]]) {
    await p.goto(URL_ + home); await p.waitForLoadState("networkidle"); await p.mouse.move(10, 300); await p.waitForFunction(() => parseFloat(document.querySelector(".wheel").style.getPropertyValue("--ry")) < -8);
    await shot(p, `53-relief${home.replace("/", "-")}`); await p.goto(URL_ + set); await p.getByLabel("Relief animé").uncheck(); await p.goto(URL_ + home); await p.waitForLoadState("networkidle"); await p.mouse.move(20, 300); await p.waitForTimeout(400); assert.equal(await slope(p), 0); assert.equal(await p.locator(".dust").isVisible(), false);
    await p.goto(URL_ + set); await p.getByLabel("Relief animé").check();
  }
});
await step("photo de fond du coach, sans toucher à ses élèves", async () => {
  await coach.setViewportSize({ width: 390, height: 844 }); await coach.goto(`${URL_}/coach/personnalisation`);
  await coach.locator('input[type="file"]').first().setInputFiles("public/fonds/tempete-rouge.jpg"); await coach.getByLabel("Aperçu de ton fond").waitFor(); await coach.getByRole("button", { name: "Enregistrer mon fond" }).click(); await see(coach, "Fond enregistré"); await coach.locator(".photo").waitFor({ state: "attached" });
  await coach.goto(`${URL_}/coach`); assert.equal(await coach.locator(".photo").count(), 1); await shot(coach, "43-fond-coach"); const [r, g, b] = await coach.evaluate(() => { const c = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim(); return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); }); assert.ok(r > 200 && g < 100 && b < 100, `rouge attendu : ${[r, g, b]}`); await coach.goto(`${URL_}/coach/eleves`); await shot(coach, "66-tempete-eleves"); await coach.goto(`${URL_}/coach`); await coach.waitForTimeout(700); await coach.evaluate(() => scrollTo(0, 230)); if (shots) await coach.screenshot({ path: `${shots}/67-tempete-defile.png` }); await eleve.goto(`${URL_}/eleve`); assert.equal(await eleve.locator(".photo").count(), 0);
  await coach.goto(`${URL_}/coach/personnalisation`); await coach.getByRole("button", { name: "Retirer ma photo" }).click(); await coach.locator(".photo").waitFor({ state: "detached" }); await coach.setViewportSize({ width: 1200, height: 900 });
});
await step("personnalisation : nom, couleur, logo, thème, textes, rubriques", async () => {
  await coach.goto(`${URL_}/coach/personnalisation`); await coach.getByLabel("Nom de l'application").fill("Sam Training"); await coach.getByLabel("Accueil de l'élève").fill("On y va !"); await coach.getByRole("button", { name: "Bleu" }).click(); await coach.getByLabel("Clair, uni").check(); await coach.getByLabel("RPE dans les programmes").uncheck(); await coach.getByLabel("Bouton « Contacter mon coach »").fill("06 12 34 56 78");
  const png = await eleve.screenshot(); await coach.locator('input[type="file"]').last().setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: png }); await coach.waitForFunction(() => document.querySelector('input[name="logo"]').value.length > 100);
  await coach.getByRole("button", { name: "Publier les modifications" }).click(); await see(coach, "Modifications publiées"); await shot(coach, "12-personnalisation");
  await eleve.goto(`${URL_}/eleve`); await see(eleve, "On y va !"); await see(eleve, "Sam Training"); assert.equal(await eleve.locator("html").getAttribute("data-theme"), "clair"); assert.equal(await eleve.getByRole("link", { name: "Contacter mon coach" }).getAttribute("href"), "tel:0612345678"); await shot(eleve, "13-theme-clair");
  await eleve.goto(sessionUrl); assert.equal(await eleve.getByText("RPE 8").count(), 0);
  const m = await (await eleve.request.get(`${URL_}/manifest.webmanifest`)).json(); assert.equal(m.name, "Sam Training");
  for (const i of m.icons) { const r = await eleve.request.get(URL_ + i.src); assert.equal(r.status(), 200); const b = await r.body(); assert.equal(`${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`, i.sizes); }
});
await step("inviter et supprimer un élève depuis Mon app", async () => {
  await coach.setViewportSize({ width: 390, height: 844 }); await coach.goto(`${URL_}/coach/personnalisation`); await coach.getByText("Inviter un élève").click(); await coach.getByLabel("Nom", { exact: true }).fill("Zoé Test"); await coach.getByLabel("Email", { exact: true }).fill("zoe@test.fr"); await coach.getByRole("button", { name: "Créer son accès" }).click(); assert.match(await coach.getByLabel("Lien d'accès").inputValue(), /invitation/);
  const z = coach.locator(".list details", { hasText: "Zoé Test" }); await z.locator("summary").click(); await shot(coach, "38-gerer"); await z.getByLabel("Écris SUPPRIMER").fill("non"); await z.getByRole("button", { name: "Supprimer Zoé Test" }).click(); await see(coach, "Écris SUPPRIMER pour confirmer.");
  await z.getByLabel("Écris SUPPRIMER").fill("SUPPRIMER"); await z.getByRole("button", { name: "Supprimer Zoé Test" }).click(); await coach.waitForURL("**/coach/eleves"); await see(coach, "Alex Martin"); assert.equal(await coach.getByText("Zoé Test").count(), 0); await coach.setViewportSize({ width: 1200, height: 900 });
});
await step("cloisonnement des pages et export des données", async () => {
  await eleve.goto(`${URL_}/coach/eleves`); await eleve.waitForURL("**/eleve"); await eleve.goto(`${URL_}/eleve/profil`);
  const mine = await eleve.getByRole("link", { name: "Télécharger mes données" }).getAttribute("href"); const r = await eleve.request.get(URL_ + mine); assert.equal(r.status(), 200); const j = await r.text(); assert.ok(j.includes("Super séance") && !j.includes("NOTE-SECRETE"));
  assert.equal((await eleve.request.get(`${URL_}/api/export/00000000-0000-4000-8000-000000000000`)).status(), 403); assert.equal((await (await open()).request.get(URL_ + mine)).status(), 403);
});
await step("page de secours hors connexion", async () => {
  await eleve.evaluate(() => navigator.serviceWorker.ready); await eleve.reload(); await eleve.context().setOffline(true); await eleve.goto(`${URL_}/eleve/programme`); await see(eleve, "Pas de connexion"); await eleve.context().setOffline(false);
});
await step("désactivation, réactivation, nouveau lien, suppression", async () => {
  await coach.goto(`${URL_}/coach/eleves`); await coach.locator("main ul a", { hasText: "Alex Martin" }).click(); await dossier("acces"); await coach.getByRole("button", { name: "Désactiver l'accès" }).click(); await coach.getByRole("button", { name: "Réactiver l'accès" }).waitFor();
  await eleve.goto(`${URL_}/eleve`); await see(eleve, "Accès suspendu"); await coach.getByRole("button", { name: "Réactiver l'accès" }).click(); await coach.getByRole("button", { name: "Désactiver l'accès" }).waitFor(); await eleve.goto(`${URL_}/eleve`); await see(eleve, "On y va !");
  await coach.getByRole("button", { name: "Créer un nouveau lien d'accès" }).click(); assert.notEqual(await coach.getByLabel("Lien d'accès").inputValue(), link);
  await coach.getByText("Supprimer définitivement").click(); await coach.getByLabel("Écris SUPPRIMER").fill("SUPPRIMER"); await coach.getByRole("button", { name: "Supprimer l'élève et ses données" }).click(); await coach.waitForURL("**/coach/eleves"); await see(coach, "Tes élèves apparaîtront ici");
  await eleve.goto(`${URL_}/eleve`); await eleve.waitForURL("**/connexion"); await eleve.getByLabel("Email").fill("alex@test.fr"); await eleve.getByLabel("Mot de passe").fill("motdepasse-alex"); await eleve.getByRole("button", { name: "Se connecter" }).click(); await see(eleve, "Email ou mot de passe incorrect");
});
await browser.close();
assert.deepEqual(errors, [], "erreurs dans la console du navigateur");
console.log("Parcours coach et élève réussis");
