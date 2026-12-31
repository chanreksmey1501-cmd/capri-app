# Capri Architecture · AI Construction Agency OS (Phase 1)

Private internal app. Next.js, TypeScript, Tailwind, Supabase (Postgres, Auth, Storage).

## Set up (about one time only)
1. Install Node 22 or newer.
2. Create a Supabase project. Under Authentication, turn **off** "Allow new users to sign up".
3. Apply the database, either way:
   - CLI: `npx supabase init`, `npx supabase link --project-ref <ref>`, `npx supabase db push`
   - Or paste each file in `supabase/migrations` into the SQL Editor, in order.
4. `cp .env.example .env.local` and fill in the three values.
5. `npm install`
6. Create your account (password 12+ characters):
   `FOUNDER_EMAIL=you@example.com FOUNDER_PASSWORD='...' FOUNDER_NAME='Your Name' npm run founder`
7. `npm run dev`, then open http://localhost:3000

## Commands
| Command | What it does |
|---|---|
| `npm run dev` | Run for development |
| `npm run build` then `npm start` | Run the production build |
| `npm run typecheck` | Check types |
| `ALLOW_DEMO_DATA=yes npm run seed` | Add DEMO records (development database only) |
| `ALLOW_TEST_DATA=yes npm test` | Permission and workflow tests (development only) |
| `ALLOW_TEST_DATA=yes E2E_EMAIL=.. E2E_PASSWORD=.. node --env-file=.env.local tests/e2e.mjs` | Browser walk-through (app must be running; first `npx playwright install chromium`) |

Tests and demo approvals leave records that cannot be deleted. Never point them at your real database.

## Adding a staff member
In Supabase: Authentication > Users > Add user. Then in the SQL Editor:
`insert into users (id, full_name, role) values ('<user id>', 'Name', 'STAFF');`
To remove access: `update users set active = false where id = '<user id>';`

## How it is put together
- `supabase/migrations` — tables, rules, row level security, storage, the 15 AI roles
- `src/proxy.ts` — blocks signed-out visitors
- `src/lib` — database client, server actions (validation), Khmer/English text
- `src/components` — shared forms, tables, modal, badges
- `src/app` — one folder per module

Key rules live in the database, so they hold even if the screens are bypassed: only the Founder
decides approvals or approves tasks, approved budgets change only through an approval, decided
approvals and audit logs cannot be edited, and documents are revised, not overwritten.
