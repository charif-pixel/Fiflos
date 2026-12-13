# Plateforme « cours → vidéo pédagogique » — Analyse et architecture

*Document de travail, décembre 2026. Phase 1 (moteur vidéo) réalisée dans `video-engine/`.*

## 1. Environnement existant

- Ce dépôt contient déjà **une autre application : FILFOS** (gestion du Forum international du leadership féminin) : Next.js 16.5, React 19, Tailwind 4, Supabase (auth, RLS, migrations), Zod 4, Vitest, Playwright.
- Aucune trace de Remotion, de Claude API ou d'ElevenLabs avant ce travail.
- Le moteur vidéo a donc été créé dans un dossier **isolé** (`video-engine/`) pour ne rien casser.
- **Recommandation** : créer un dépôt GitHub dédié à la plateforme EdTech avant la phase 4 (espace étudiant), avec son propre projet Supabase. Mélanger deux produits dans un même dépôt et une même base compliquerait la sécurité et la facturation. On pourra réutiliser des briques de FILFOS (authentification Supabase, règles RLS, tests).
- Machine de travail : Node 22, ffmpeg et Chromium disponibles, 4 cœurs.

## 2. Licence Remotion — ce qui est vérifié, ce qui ne l'est pas

Texte lu dans `node_modules/remotion/LICENSE.md` (version 4.0.549) et sur GitHub :

- **Licence gratuite** pour : un particulier ; **une entreprise à but lucratif de 3 employés au maximum** ; une association ; ou une phase d'évaluation **sans usage commercial**.
- Pour ces bénéficiaires, l'usage **commercial** est autorisé « pour créer des vidéos et des images ».
- Interdit à tous : revendre ou relicencier Remotion lui-même (un « dérivé » de Remotion).
- **Au-delà de 3 employés, une licence entreprise payante est obligatoire.**
- Le texte annonce que la licence **changera légèrement avec Remotion 5.0**.

Non vérifié (les pages remotion.dev et remotion.pro étaient inaccessibles depuis cet environnement) :
- le **cas précis d'un SaaS qui génère automatiquement des vidéos pour ses clients** ; la licence entreprise de Remotion prévoit, à ma connaissance, une tarification spécifique pour le rendu automatisé (« automators »), mais **je n'ai pas pu le confirmer** ;
- les **tarifs** actuels, la façon de compter les freelances, et ce qui se passe au passage du seuil.

**Action pour vous** : lire https://www.remotion.dev/docs/license et sa FAQ, et en cas de doute écrire à Remotion (hi@remotion.dev) en décrivant exactement le produit : « SaaS, les étudiants importent un cours et reçoivent une vidéo rendue automatiquement ». Gardez la réponse écrite. **Ne lancez pas la commercialisation avant cette confirmation.** Le code est prêt : la clé de licence se règle par la variable `REMOTION_LICENSE_KEY`.

## 3. Services et clés nécessaires

| Service | Pour quoi | Quand | Où l'obtenir |
|---|---|---|---|
| **Claude API** (Anthropic) | Analyse des cours, scénarios JSON, relecture de fidélité | Phase 2 | console.anthropic.com → API Keys (facturation à l'usage, distincte de l'abonnement Claude Pro) |
| **ElevenLabs API** | Voix off, avec horodatage pour la synchronisation | Phase 3 | elevenlabs.io → Profile → API Keys (vérifier que l'offre choisie autorise l'usage commercial) |
| **Supabase** (nouveau projet) | Comptes, base de données, stockage des cours et vidéos | Phase 4 | supabase.com → New project (région la plus proche des utilisateurs) |
| **Serveur de rendu** | Exécuter Remotion (Chrome + ffmpeg) hors du site web | Phase 4 | VPS ou conteneur (Fly.io, Railway, Hetzner…) ; plus tard Remotion Lambda sur AWS |
| **Licence Remotion** | Droit d'utilisation | Avant le lancement commercial | remotion.dev |
| **Cloudflare R2** (facultatif) | Stocker les vidéos à grande échelle sans frais de sortie | Quand le volume augmente | dash.cloudflare.com |
| **Paiement mobile** (Orange Money, Wave, MTN, cartes) | Achat de crédits | Phase 5+ | Agrégateur de paiement à choisir (comparer frais et documentation) |

Règle : **aucune clé dans le code**. Elles iront dans les variables d'environnement du serveur (Vercel, serveur de rendu), jamais côté navigateur. Ne me les collez pas dans la conversation : je vous indiquerai où les saisir.

## 4. Architecture proposée

```
Étudiant (téléphone / ordinateur)
   │
   ▼
Application Next.js (Vercel) ── Supabase Auth, RLS
   │  1. import PDF/DOCX/PPTX → Supabase Storage (bucket privé)
   │  2. crée un « job » dans la table generation_jobs
   ▼
File de tâches (table Postgres + verrouillage)  ◄── l'étudiant peut fermer la page
   │
   ▼
Worker (serveur Node séparé, toujours actif)
   ├─ Extraction du texte avec marqueurs de pages (pdf, docx, pptx)
   ├─ Claude API → plan des chapitres → scénario JSON (validé par Zod)
   ├─ Contrôle de fidélité : déterministe (déjà fait) + relecture par Claude
   ├─ [validation facultative du scénario par l'étudiant]
   ├─ ElevenLabs → une piste audio par phrase + durée mesurée
   ├─ Remotion → MP4 (le moteur de video-engine/)
   └─ Envoi du MP4 dans le stockage, mise à jour du job, coûts réels enregistrés
   │
   ▼
Bibliothèque de l'étudiant : lecture, téléchargement, « Vérifier avec mon cours »
```

Points clés :
- **Le rendu ne tourne jamais dans le site web** (les fonctions Vercel sont limitées en durée) : il tourne dans le worker.
- **Fournisseur de voix interchangeable** : une interface `VoiceProvider` (ElevenLabs aujourd'hui, autre demain).
- **Crédits** : grand livre de transactions (jamais un simple solde modifié), « réservation » des crédits au lancement, « capture » à la réussite, **remboursement automatique** si l'échec vient de la plateforme ; clé d'idempotence par génération contre les doubles débits ; contrainte SQL interdisant un solde négatif.
- **Coût réel par vidéo** : chaque appel (Claude : jetons, ElevenLabs : caractères, rendu : secondes de calcul, stockage : Mo) est journalisé dans la table des coûts, ce qui donne la marge par vidéo et par utilisateur dans l'espace administrateur.

## 5. Plan de développement

| Phase | Contenu | État |
|---|---|---|
| 1 | Moteur Remotion : 12 scènes, 3 styles, horizontal/vertical, minutage synchronisable, contrôle de fidélité, vidéo de 5 min sur un cours de test | **Fait** |
| 2 | Extraction PDF/DOCX/PPTX + Claude API → scénario JSON (Zod) + relecture de fidélité par l'IA | À faire |
| 3 | ElevenLabs : audio par phrase, durées réelles, sous-titres mot à mot | À faire |
| 4 | Nouveau projet Supabase, comptes, import, file de tâches, worker, bibliothèque, suivi de progression | À faire |
| 5 | Crédits, grand livre, remboursements, préparation paiements mobiles | À faire |
| 6 | Administration : utilisateurs, coûts, revenus, marges, erreurs | À faire |
| 7 | Tests de formats, durées, erreurs, coûts ; optimisation | À faire |
