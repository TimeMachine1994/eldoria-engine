# Eldoria Engine

A tactics-RPG engine that runs in the browser, on phones and desktops. Fights use D&D 3.5e d20 rules on a square
grid, in the style of the GBA Fire Emblem games. Players sign in and play published campaigns with cloud saves. GMs
build their own campaigns in the Studio. The first campaign is **Eldoria**, ported from
[FE-ELDORIA](https://github.com/charliemarketplace/FE-ELDORIA).

| Package | What it is |
| --- | --- |
| `apps/web` | SvelteKit app (Vercel): landing, accounts, home, play, studio, API. Turso via Drizzle, Better Auth. |
| `packages/engine` | Pure TypeScript rules (d20 combat, AI), RPG state, story engine, field world, encounter builder. No DOM. |
| `packages/schema` | The campaign document: Zod schemas, migrations, `validateCampaign`, engine adapters. |
| `packages/renderer` | Phaser scenes that draw the board and the field. The HUD is Svelte (`hud.ts` is the contract). |
| `packages/content-eldoria` | The Eldoria campaign as one `campaign.json`, converted from the FE-ELDORIA content with parity tests. |
| `packages/content-tutorial` | Learn to play: the drill yard tutorial campaign. |
| `packages/sandbox` | QuickJS sandbox for GM scripts (effects and conditions only). |

Live: <https://eldoria-engine.vercel.app> (deploys on every push to `main`).

## Run it

```sh
pnpm install
cp apps/web/.env.example apps/web/.env      # fill BETTER_AUTH_SECRET (openssl rand -base64 32)
pnpm --filter @eldoria/web exec drizzle-kit migrate
pnpm --filter @eldoria/web dev              # http://localhost:5173
```

`/dev/battle?seed=123&fight=ghouls|mummy` opens the plain prototype battle without an account.

## Checks

```sh
pnpm turbo typecheck test                   # tsc, svelte-check, vitest everywhere
pnpm --filter @eldoria/engine test:golden   # the golden replay must keep its hash
pnpm --filter @eldoria/engine test:balance  # win-rate runs (slow)
pnpm --filter @eldoria/content-eldoria convert   # rewrite campaign.json from the reference content
pnpm --filter @eldoria/web test:e2e         # Playwright, desktop + phone
```

## Deploy (Vercel + Turso)

1. Create a Turso database (`turso db create eldoria`) and a token (`turso db tokens create eldoria`).
2. In Vercel, import the repo with root directory `apps/web` (framework: SvelteKit) and set:
   `DATABASE_URL` (libsql://…), `DATABASE_AUTH_TOKEN`, `ORIGIN` (https://your-domain), `BETTER_AUTH_SECRET`,
   `AI_KEY_ENCRYPTION_SECRET` (`openssl rand -base64 32`), and optionally `BLOB_READ_WRITE_TOKEN` (add a Blob store),
   `RESEND_API_KEY` + `AUTH_EMAIL_FROM`, `GOOGLE_CLIENT_ID/SECRET`, `DISCORD_CLIENT_ID/SECRET`.
3. Run the migrations against Turso once per schema change:
   `DATABASE_URL=… DATABASE_AUTH_TOKEN=… pnpm --filter @eldoria/web exec drizzle-kit migrate`.
4. Make yourself a moderator: `update user set role = 'admin' where email = 'you@example.com';`

Without `BLOB_READ_WRITE_TOKEN`, uploads and published versions are kept on local disk / in the database (dev only).

UX decisions are recorded in [docs/ux-audit.md](docs/ux-audit.md).
