# FILFOS

Forum International Leadership – Management & Operations System : plateforme interne de gestion du Forum international du leadership féminin.

- Architecture, schéma, permissions et plan : [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- Maquettes : [`docs/maquettes/`](docs/maquettes) · Captures de l'application : [`docs/captures/`](docs/captures)

## Démarrer

```bash
cp .env.example .env.local   # puis renseigner l'URL et les clés Supabase
npm install
npm run dev                  # http://localhost:3000
```

| Variable | Usage |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL du projet Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clé publiable (navigateur, soumise aux règles RLS) |
| `SUPABASE_SECRET_KEY` | Clé secrète, **serveur uniquement** (création de comptes) |
| `NEXT_PUBLIC_SITE_URL` | Facultatif : URL publique utilisée dans les e-mails |

## Base de données

Les migrations SQL sont dans `supabase/migrations/` (à appliquer dans l'ordre, par exemple dans l'éditeur SQL de Supabase).
Les inscriptions publiques sont désactivées dans Supabase Auth : seuls les administrateurs créent les comptes.

## Tests

```bash
npm test           # tests unitaires + règles d'accès RLS sur la vraie base (comptes de test créés puis supprimés)
npm run build && npm run test:e2e   # parcours complets dans le navigateur (ordinateur + mobile)
```
