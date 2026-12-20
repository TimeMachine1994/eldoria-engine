# Agent notes

## Commands
- Install: `pnpm install` (pnpm 11, Node 22). `minimumReleaseAge` in pnpm-workspace.yaml keeps installs to versions 7+ days old; do not weaken it.
- Typecheck + unit tests: `pnpm turbo typecheck test`.
- Engine only: `cd packages/engine && npx vitest run` (602+ tests incl. the golden replay, hash `ca1bcbcb`).
- Content parity: `cd packages/content-eldoria && npx vitest run`; `pnpm convert` there rewrites campaign.json.
- Web: `cd apps/web && pnpm typecheck` (svelte-check), `pnpm exec vitest run`, `pnpm exec drizzle-kit generate|migrate`.
- E2E: `cd apps/web && pnpm test:e2e`. Locally Playwright may lack its own browser; set
  `CHROMIUM_PATH=$HOME/Library/Caches/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-mac-arm64/chrome-headless-shell`.
- Commit with `git commit -F <file>`: macOS bash 3.2 mis-parses apostrophes in `$(cat <<'EOF' ...)` messages.

## Conventions
- Game logic is pure TypeScript in packages/engine (no DOM, no Phaser); randomness only through `rules/rng.ts`.
- All packages use `verbatimModuleSyntax`: import types with `import type` / `type` specifiers.
- Imports inside apps/web use `#lib/...` with the file extension (`#lib/ui/index.ts`).
- The battle HUD contract is packages/renderer/src/hud.ts; BattleScene draws only the board.
- UI follows the Laws of UX (see the comments at the top of each component): one primary button per state, 48 px targets, progressive disclosure via `can(feature)`.
- Commit only after checking exit codes (`pnpm turbo typecheck test > /tmp/turbo.log; echo $?`); a `| grep` hides failures.
- Local dev: `cd apps/web && pnpm exec drizzle-kit migrate && pnpm exec vite dev`; `.env` needs `BETTER_AUTH_SECRET` (32+ chars) and `AI_KEY_ENCRYPTION_SECRET` (base64 32 bytes).
- Built-in campaigns: `builtin:eldoria` keeps the reference battle code (FIELD_BATTLES); every other campaign runs encounters through `engine/campaign/play.ts`.
- The board can be isometric (default) or square (Settings > Map view, `?view=`). Drawing on the battle board or field follows `.devin/skills/eldoria-isometric-rendering/SKILL.md`: ground in square space on a FlatLayer, upright things at `proj.center`/`proj.depth`, taps via `proj.pick`.
