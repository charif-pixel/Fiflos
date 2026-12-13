# Moteur vidéo pédagogique (phase 1)

Ce dossier transforme un **scénario pédagogique** (fichier JSON) en **vidéo MP4 animée**, avec Remotion.
Il est indépendant de l'application FILFOS qui se trouve dans le reste du dépôt.

## Ce que fait le moteur

1. **Valide** le scénario (structure vérifiée par Zod, messages d'erreur en français).
2. **Contrôle la fidélité** au cours : chaque passage cité, chaque définition, chaque chiffre, chaque date doit exister dans le texte du document. Sinon, **le rendu est refusé**.
3. **Calcule le minutage** : chaque phrase de narration a une durée ; les éléments visuels apparaissent au moment où la voix en parle.
4. **Assemble** les scènes animées avec transitions, sous-titres, rappel de la source (« Ton cours · Chapitre 2 · p. 2 ») et signalements (« Exemple fictif · pas dans le cours », « Comparaison pour t'aider »).
5. **Produit** un MP4 en 1920×1080 (horizontal) ou 1080×1920 (vertical, pour téléphone).

## Les 12 types de scènes

| Type | Composant | Pour quel contenu |
|---|---|---|
| `title` | AnimatedTitle | Ouverture de la vidéo |
| `text` | AnimatedText | Explication, mot à mot, mots-clés surlignés, illustration facultative |
| `definition` | DefinitionCard | Définition **recopiée mot pour mot** du cours |
| `diagram` | DiagramScene | Causes → notion → conséquences, avec flèches animées |
| `timeline` | TimelineScene | Dates et événements |
| `statistics` | StatisticsScene | Chiffres (barres ou compteurs), le texte exact du cours s'affiche |
| `comparison` | ComparisonScene | Tableau comparatif ligne par ligne |
| `formula` | FormulaScene | Équations et formules (`CO_2`, `x^2`, `->`) avec légende |
| `process` | ProcessScene | Étapes successives |
| `illustration` | IllustrationScene | Dessin animé (plante, cellule, chloroplaste, feuille, soleil, livre, flacon, globe) avec étiquettes |
| `quiz` | QuizScene | Question, temps de réflexion, révélation de la réponse |
| `summary` | SummaryScene | « À retenir » coché point par point |

Trois styles visuels : `lagune` (clair, bleu-vert), `savane` (chaud, terracotta), `ardoise` (sombre).

## Commandes

```bash
cd video-engine
npm install

npm run validate -- courses/photosynthese   # contrôle du scénario + fidélité + durée
npm test                                     # tests automatiques
npm run studio                               # aperçu interactif dans le navigateur
npm run render -- courses/photosynthese      # vidéo MP4 dans out/
npm run render -- courses/photosynthese --portrait --theme=ardoise
npm run stills -- courses/photosynthese      # une image par scène (contrôle rapide)
```

Dans un environnement où Chrome est déjà installé, indiquez son chemin :
`REMOTION_BROWSER_EXECUTABLE=/chemin/vers/chrome-headless-shell`.

## Format d'un cours de test

Un dossier dans `courses/` contient :
- `cours.md` : le texte du document, découpé avec des marqueurs `--- page N ---` (en phase 2, ce texte sera extrait automatiquement des PDF, DOCX et PPTX) ;
- `scenario.json` : le scénario (en phase 2, il sera produit par Claude puis vérifié).

Chaque scène du scénario contient obligatoirement sa **traçabilité** :

```json
"source": { "chapter": "Chapitre 3", "pages": [3], "excerpts": ["passage copié tel quel du cours"] },
"concepts": ["glucose"],
"reformulations": [{ "original": "phrase du cours", "reformulated": "phrase simplifiée" }],
"fictionalExamples": [],
"analogies": []
```

C'est ce qui permettra le bouton « Vérifier avec mon cours » dans l'espace étudiant.

## Voix off (phase 3)

Chaque phrase de narration accepte déjà un champ `audio` :

```json
{ "text": "…", "audio": { "src": "https://…/phrase-3.mp3", "durationMs": 4120 } }
```

Quand il est présent, la durée réelle de l'audio remplace l'estimation et le son est joué au bon moment. Il n'y aura donc rien à changer dans les scènes pour synchroniser la voix.

## Licence Remotion

Le rendu passe `licenseKey: "free-license"` tant que la variable `REMOTION_LICENSE_KEY` n'est pas définie.
Voir `../docs/edtech/ARCHITECTURE.md`, section « Licence Remotion », avant toute mise en production.
