# FILFOS — Dossier d'architecture (v1, à valider)

> Forum International Leadership – Management & Operations System
> Plateforme interne, privée et multi-éditions, pour l'organisation du Forum international du leadership féminin.

---

## 1. Analyse du cahier des charges

| Contrainte | Conséquence pour l'architecture |
|---|---|
| Accès réservé, aucune inscription publique | Inscriptions désactivées dans Supabase Auth ; comptes créés **uniquement** par invitation d'un administrateur (côté serveur, clé secrète). |
| 8 rôles, dont un rôle par commission | Rôle global sur le profil + appartenance aux commissions. Permissions vérifiées **3 fois** : interface (masquage), serveur (Server Actions), base (RLS). |
| Données sensibles (protocole, finance) | Tables séparées avec des règles RLS strictes. Une donnée protocolaire ou financière n'est jamais renvoyée à un rôle non autorisé, même par appel direct à l'API. |
| Réutilisable d'une édition à l'autre, sans mélange | Table `editions` ; **chaque** table métier porte `edition_id NOT NULL`. Une édition archivée passe en lecture seule (RLS). |
| Statistiques réelles | Calculs faits en SQL (vues et fonctions), jamais en dur dans l'interface. |
| Régie en direct | Supabase Realtime sur le programme et les alertes ; interface plein écran à fort contraste. |
| Notifications et rappels | Table `notifications` alimentée par des triggers PostgreSQL + tâches planifiées `pg_cron` (échéances, retards). |
| Historique financier | Journal d'audit alimenté par des triggers (impossible à contourner depuis l'application). |
| Fichiers (photos, contrats, justificatifs) | Supabase Storage, compartiments **privés**, accès par URL signée à durée limitée. |
| Aucune fonctionnalité simulée | Développement par phases : un module n'apparaît dans la barre latérale que lorsqu'il fonctionne réellement. |

## 2. Architecture technique

```
Navigateur (ordinateur / tablette / smartphone)
   │  HTML rendu côté serveur + composants interactifs
   ▼
Next.js (App Router, TypeScript) — hébergé sur Vercel (recommandé)
   ├─ Server Components   → lecture des données (client Supabase serveur, session de l'utilisateur)
   ├─ Server Actions      → écritures, validées par Zod + contrôle du rôle
   ├─ Route Handlers      → exports (CSV, Excel, PDF), import de fichiers
   ├─ Middleware          → rafraîchissement de session, redirection vers /connexion
   └─ Client admin        → clé secrète, UNIQUEMENT dans `lib/supabase/admin.ts` (import "server-only")
   ▼
Supabase
   ├─ Auth       (e-mail + mot de passe, invitations, réinitialisation)
   ├─ PostgreSQL (tables, RLS, triggers, vues statistiques, pg_cron)
   ├─ Storage    (compartiments privés + politiques)
   └─ Realtime   (régie, notifications)
```

**Bibliothèques retenues**

| Besoin | Choix |
|---|---|
| Interface | Tailwind CSS, composants maison inspirés de shadcn/ui (Radix UI pour l'accessibilité), Lucide Icons |
| Formulaires et validation | React Hook Form + Zod (schémas partagés client/serveur) |
| Tableaux | TanStack Table (tri, filtres, pagination côté serveur) |
| Graphiques | Recharts |
| Kanban | dnd-kit |
| Calendrier | Vue calendrier maison (mois/semaine) avec date-fns |
| Import | Papaparse (CSV), ExcelJS (Excel) |
| Export | CSV, ExcelJS (Excel), @react-pdf/renderer (programme PDF) |
| Notifications à l'écran | Sonner (messages de succès / d'erreur) |
| Tests | Vitest (unitaires), Playwright (parcours complets, mobile inclus), tests RLS avec de vrais comptes de test |

**Identité visuelle (design tokens)**

| Rôle | Couleur |
|---|---|
| Principale (bleu marine) | `#0B1F3A`, nuances jusqu'à `#E8EDF5` |
| Accent (doré discret) | `#B8963E` (usage limité : indicateurs actifs, filets, chiffres clés) |
| Surfaces | `#FFFFFF`, `#F6F7F9`, bordures `#E4E7EC` |
| États | succès `#1F7A4D`, alerte `#B7791F`, erreur `#B42318`, désaturés |

Typographies : **Inter** pour l'interface, **Cormorant Garamond** ou **Playfair Display** pour les titres de page et le logotype. Rayons de 8 à 12 px, ombres très légères, aucun dégradé.

## 3. Schéma de la base de données

Conventions : clé primaire `id uuid`, colonnes `created_at`, `updated_at`, `created_by`. Toutes les tables métier ont `edition_id` (sauf les tables transversales marquées ⊕).

### 3.1 Socle

| Table | Champs principaux |
|---|---|
| ⊕ `profiles` | id (= auth.users.id), full_name, email, phone, avatar_path, **role** (enum), is_active, last_seen_at |
| ⊕ `editions` | name, year, theme, city, country, start_date, end_date, **status** (`preparation`, `active`, `archived`), is_current |
| `commissions` | edition_id, name, description, lead_id → profiles |
| `commission_members` | commission_id, profile_id |
| ⊕ `audit_log` | table_name, record_id, action, old_data jsonb, new_data jsonb, actor_id, at |
| ⊕ `app_settings` | clé/valeur (délais de rappel, etc.) |

Enum `app_role` : `admin`, `direction`, `commission_lead`, `member`, `protocol`, `finance`, `communication`, `control_room`.

### 3.2 Invités et protocole

| Table | Champs principaux |
|---|---|
| `guests` | edition_id, first_name, last_name, photo_path, title_function, organization, country, **category** (enum de 9 valeurs), email, phone, **invitation_status** (`a_inviter`, `invite`, `relance`, `decline`), **attendance** (`en_attente`, `confirme`, `absent`), notes, is_vip |
| `guest_companions` | guest_id, full_name, role, phone |
| `protocol_profiles` | guest_id (1–1), official_title, precedence_rank, delegation_name, arrival_at, departure_at, arrival_place, transport_mode, driver_name, driver_phone, vehicle, accommodation, room_details, seating_zone, seat_number, special_instructions, **reception_status** (`prevu`, `en_route`, `accueilli`, `installe`, `parti`) |
| `delegation_members` | protocol_profile_id, full_name, title, role |

Les données sensibles du protocole sont isolées dans `protocol_profiles` : un membre d'équipe peut voir qu'un invité existe sans voir ses horaires, son hôtel ou son chauffeur.

### 3.3 Intervenants et programme

| Table | Champs principaux |
|---|---|
| `speakers` | edition_id, guest_id (facultatif), full_name, photo_path, bio, title_function, institution, country, topic, email, phone, **confirmation_status** |
| `rooms` | edition_id, name, capacity, location |
| `sessions` | edition_id, **type** (`conference`, `panel`, `ceremonie`, `pause`, `atelier`), title, description, room_id, starts_at, ends_at, position, moderator_id → speakers, **live_status** (`a_venir`, `en_cours`, `termine`, `reporte`, `annule`), actual_start_at, actual_end_at, delay_minutes |
| `session_speakers` | session_id, speaker_id, role (`intervenant`, `moderateur`), speaking_order, is_present, checked_in_at |
| `speaker_documents` | speaker_id, file_path, label |
| `live_messages` | edition_id, session_id (facultatif), kind (`info`, `changement`, `alerte`), message, is_resolved |

### 3.4 Tâches, préparatifs et urgences

| Table | Champs principaux |
|---|---|
| `tasks` | edition_id, title, description, assignee_id → profiles, commission_id, due_date, **priority** (`basse`, `normale`, `haute`, `urgente`), **status** (`a_faire`, `en_cours`, `en_attente`, `termine`, `annule`), is_blocked, blocked_reason, position (Kanban), completed_at |
| `task_comments` | task_id, author_id, body |
| `task_attachments` | task_id, file_path, file_name, size |
| `incidents` | edition_id, title, description, severity, task_id (facultatif), assignee_id, reported_by, status (`ouvert`, `en_traitement`, `resolu`), resolved_at |

« En retard » est **calculé** (`due_date < aujourd'hui` et statut ≠ terminé/annulé), jamais stocké, pour rester toujours exact.

### 3.5 Budget

| Table | Champs principaux |
|---|---|
| `budget_categories` | edition_id, name, planned_amount |
| `suppliers` | edition_id, name, contact, email, phone, notes |
| `expenses` | edition_id, category_id, supplier_id, label, amount, currency, **status** (`engagee`, `payee`, `en_attente`, `annulee`), committed_at, paid_at, responsible_id, notes |
| `expense_receipts` | expense_id, file_path, file_name |

Le budget total, l'engagé, le payé, le solde et les dépassements sont calculés par une vue SQL (`v_budget_summary`). Toute modification d'une dépense est inscrite dans `audit_log`.

### 3.6 Médiathèque et documents

| Table | Champs principaux |
|---|---|
| `media_folders` | edition_id, parent_id, name |
| `media_files` | edition_id, folder_id, **category** (photo, vidéo, affiche, logo, visuel de panel, communiqué, discours, présentation), file_path, mime_type, size, title, tags[], visibility (`tous`, `communication`, `direction`) |
| `documents` | edition_id, **type** (invitation, lettre officielle, courrier, contrat, convention, rapport, note interne, document protocolaire), title, reference, file_path, confidentiality (`interne`, `restreint`, `confidentiel`), document_date, is_archived |

### 3.7 Notifications

| Table | Champs principaux |
|---|---|
| `notifications` | recipient_id, edition_id, type, title, body, link, read_at |
| `notification_preferences` | profile_id, type, enabled, reminder_days_before |

Événements générés automatiquement (triggers) : attribution et modification de tâche, urgence signalée, modification du programme, annonce importante. Rappels quotidiens (`pg_cron`) : échéances proches et tâches en retard.

### 3.8 Relations principales

```
editions 1─n commissions 1─n commission_members n─1 profiles
editions 1─n guests 1─1 protocol_profiles 1─n delegation_members
                guests 1─n guest_companions
editions 1─n speakers n─n sessions (via session_speakers) ; sessions n─1 rooms
editions 1─n tasks n─1 commissions ; tasks n─1 profiles (responsable)
                tasks 1─n task_comments / task_attachments ; incidents n─1 tasks
editions 1─n budget_categories 1─n expenses n─1 suppliers ; expenses 1─n expense_receipts
editions 1─n media_folders 1─n media_files ; editions 1─n documents
profiles 1─n notifications
```

## 4. Rôles et permissions

L = lecture, E = écriture (créer/modifier), S = suppression, — = aucun accès.

| Module | Admin | Direction | Resp. commission | Membre | Protocole | Finance | Communication | Régie |
|---|---|---|---|---|---|---|---|---|
| Tableau de bord | L (complet) | L (complet) | L (sa commission) | L (ses tâches) | L (protocole) | L (budget) | L (médias) | L (programme) |
| Invités | LES | LE | L | L | LE | — | L | L |
| Protocole | LES | L | — | — | LES | — | — | L (arrivées, placement) |
| Intervenants | LES | LE | L | L | L | — | LE | L |
| Programme | LES | LE | L | L | L | — | L | LE (statut en direct) |
| Tâches | LES | LES | LES (sa commission) | L + E statut/commentaires (ses tâches) | ses tâches | ses tâches | ses tâches | ses tâches |
| Préparatifs / urgences | LES | LES | L + signaler (sa commission) | signaler | signaler | signaler | signaler | signaler |
| Médiathèque | LES | L | L | L (visibilité « tous ») | L | — | LES | L |
| Régie en direct | LES | L | — | — | L | — | — | LES |
| Budget | LES | L | — | — | — | LES | — | — |
| Documents | LES | LE | L (interne) | L (interne) | LE (protocolaires) | LE (contrats) | L (interne) | — |
| Archives | LES | L | L (limité à son rôle) | — | L (limité) | L (limité) | L (limité) | — |
| Utilisateurs / paramètres | LES | L | — | — | — | — | — | — |

**Mise en œuvre**

1. **Base de données (RLS)** — fonctions SQL `security definer` : `current_role()`, `has_any_role(roles[])`, `is_commission_lead(commission_id)`, `edition_is_writable(edition_id)`. Chaque table a ses règles SELECT / INSERT / UPDATE / DELETE. Un compte désactivé (`is_active = false`) n'a plus accès à rien.
2. **Serveur** — chaque Server Action appelle `requireRole([...])` avant toute écriture, puis valide les données avec Zod.
3. **Interface** — la barre latérale et les boutons ne s'affichent que si l'utilisateur a le droit. C'est un confort d'usage, pas une sécurité : la sécurité repose sur les points 1 et 2.
4. **Stockage** — compartiments privés `avatars`, `guests`, `speakers`, `media`, `documents`, `receipts`, `task-files`, chacun avec ses politiques. Les justificatifs financiers ne sont lisibles que par Admin, Direction et Finance.
5. **Comptes** — l'administrateur invite par e-mail ; l'utilisateur choisit son mot de passe. Désactivation = blocage du compte Auth + `is_active = false`. Suppression = suppression Auth, avec conservation de l'historique (auteur affiché « Utilisateur supprimé »).

## 5. Arborescence du projet

```
filfos/
├─ supabase/
│  ├─ migrations/            # SQL versionné : schéma, RLS, triggers, vues, pg_cron
│  └─ seed.sql               # uniquement les données de référence (aucune donnée fictive)
├─ src/
│  ├─ app/
│  │  ├─ (auth)/connexion/ · mot-de-passe-oublie/ · invitation/
│  │  ├─ (app)/
│  │  │  ├─ layout.tsx       # sidebar, en-tête, sélecteur d'édition
│  │  │  ├─ tableau-de-bord/
│  │  │  ├─ invites/ · invites/[id]/ · invites/import/
│  │  │  ├─ protocole/
│  │  │  ├─ intervenants/ · intervenants/[id]/
│  │  │  ├─ programme/
│  │  │  ├─ taches/          # ?vue=tableau|kanban|calendrier|commission
│  │  │  ├─ preparatifs/
│  │  │  ├─ mediatheque/
│  │  │  ├─ regie/           # plein écran, temps réel
│  │  │  ├─ budget/
│  │  │  ├─ documents/
│  │  │  ├─ archives/
│  │  │  ├─ notifications/
│  │  │  └─ parametres/ (utilisateurs, commissions, éditions, salles, rappels)
│  │  └─ api/export/…        # Route Handlers : CSV, Excel, PDF
│  ├─ components/
│  │  ├─ ui/                 # boutons, champs, tableaux, dialogues, badges…
│  │  ├─ layout/             # sidebar, topbar, navigation mobile
│  │  └─ charts/
│  ├─ features/<module>/     # par module : actions.ts, queries.ts, schemas.ts, composants
│  ├─ lib/
│  │  ├─ supabase/ (client.ts, server.ts, admin.ts, middleware.ts)
│  │  ├─ auth/ (requireUser, requireRole, permissions.ts)
│  │  └─ utils/
│  └─ types/database.ts      # types générés depuis le schéma Supabase
├─ tests/ (unit/, e2e/, rls/)
├─ middleware.ts
└─ .env.example
```

Chaque module est autonome dans `features/<module>` : les ajouts futurs n'impactent pas les autres modules.

## 6. Risques techniques identifiés

| Risque | Impact | Mesure proposée |
|---|---|---|
| **Accès à la base pour appliquer les migrations** : l'URL et les clés API ne suffisent pas à créer des tables. | Bloquant | Il faut **l'un** des accès suivants : le mot de passe de la base (chaîne de connexion), ou un jeton d'accès personnel Supabase. Sinon, je fournis les fichiers SQL et vous les exécutez dans l'éditeur SQL de Supabase. |
| Erreur dans une règle RLS = fuite de données | Élevé | Tests automatisés avec un compte de test par rôle : chaque rôle doit voir exactement ce qui est prévu, ni plus ni moins. |
| Fuite de la clé secrète | Élevé | Clé confinée à un seul fichier marqué `server-only` ; vérification du bundle navigateur à chaque phase. |
| Mélange des éditions | Moyen | `edition_id NOT NULL` + contrôle RLS ; édition sélectionnée côté serveur (cookie), jamais déduite du navigateur seul. |
| Fichiers volumineux (vidéos) | Moyen | Envoi direct du navigateur vers Storage par URL signée ; limite de taille configurable (offre Supabase gratuite : 50 Mo par fichier). |
| Imports Excel mal formés | Moyen | Aperçu avant import, correspondance des colonnes, rapport ligne par ligne, détection des doublons (e-mail, nom + organisation). |
| Régie le jour J : réseau instable | Moyen | Reconnexion automatique de Realtime, chronomètre calculé localement à partir de l'heure de début réelle, indicateur « connexion perdue ». |
| Envoi d'e-mails (invitations de comptes) | Moyen | Le service d'e-mail intégré à Supabase est très limité en volume. Pour la production : configurer un SMTP (Resend, Brevo, ou le SMTP de l'organisation). |
| Sauvegardes | Moyen | Offre gratuite : pas de sauvegarde quotidienne récupérable. Recommandation : offre Pro pendant la période du forum, + export complet (Excel/CSV) depuis les paramètres. |
| Fuseau horaire | Faible | Dates stockées en UTC (`timestamptz`), affichées dans le fuseau de l'édition. |

## 7. Plan de développement par phases

Chaque phase se termine par : tests (unitaires, e2e, RLS), vérification mobile, contrôle de sécurité, compte rendu « terminé / reste à faire ».

| Phase | Contenu | Livrable vérifiable |
|---|---|---|
| **0. Fondations** | Projet Next.js, design system, connexion Supabase, schéma socle (profils, éditions, commissions, audit), authentification, mise en page (sidebar responsive), gestion des utilisateurs et des invitations, sélecteur d'édition | Un administrateur se connecte, invite un utilisateur, lui attribue un rôle ; l'utilisateur ne voit que ses modules |
| **1. Invités et protocole** | Fiches, accompagnateurs, recherche, filtres, import CSV/Excel, export, module protocole complet | Import réel d'une liste, fiche protocolaire inaccessible à un membre |
| **2. Intervenants et programme** | Fiches intervenants, panels, salles, programme chronologique, ordre de passage, export PDF | Programme PDF généré depuis la base |
| **3. Tâches** | Tâches, commissions, commentaires, pièces jointes, vues tableau / Kanban / calendrier / commission | Un responsable gère sa commission, un membre ne voit que ses tâches |
| **4. Préparatifs et notifications** | Tableau des retards, urgences, blocages ; centre de notifications ; rappels planifiés | Une urgence signalée notifie immédiatement le responsable |
| **5. Budget** | Catégories, fournisseurs, dépenses, justificatifs, synthèse, graphiques, historique | Dépassement détecté automatiquement ; module invisible hors Finance/Direction/Admin |
| **6. Médiathèque et documents** | Dossiers, envoi, prévisualisation, téléchargement, recherche, confidentialité | Un document confidentiel est inaccessible même via son lien |
| **7. Régie en direct** | Panel en cours / suivant, chronomètre, présence des intervenants, retards, alertes, temps réel | Deux écrans synchronisés en temps réel |
| **8. Tableau de bord et archives** | Indicateurs et graphiques réels, clôture et archivage d'une édition, consultation en lecture seule, export complet | Statistiques identiques aux données ; édition archivée non modifiable |
| **9. Finalisation** | Audit de sécurité, performance, accessibilité, documentation d'exploitation, mise en production | Application prête pour l'équipe |

## 8. Choix par défaut retenus (modifiables)

| Sujet | Choix |
|---|---|
| Architecture et permissions | Telles que décrites ci-dessus |
| Accès base pour les migrations | Jeton d'accès personnel Supabase, saisi via formulaire sécurisé (jamais dans la conversation) |
| Premier administrateur | Compte e-mail du propriétaire du projet |
| Devise | Franc CFA (FCFA), sans décimales |
| Fuseau horaire | UTC+1 (Afrique de l'Ouest et du Centre), paramétrable par édition |
| Commissions initiales | Protocole, Logistique, Communication, Programme, Partenariats, Accueil (modifiables dans les paramètres) |
| Hébergement | Vercel |
| Langue | Français uniquement |

Les maquettes visuelles sont dans `docs/maquettes/` (données d'illustration uniquement, absentes de l'application réelle).
