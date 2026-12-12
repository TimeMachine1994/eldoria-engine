# UX audit: the Laws of UX

Audit of FE-ELDORIA (proto-ts, commit e20dc9f) against all 30 laws on lawsofux.com, and what Eldoria Engine does
instead. "Where" points at the code that carries the change.

| Law | FE-ELDORIA problem | Eldoria Engine | Where |
| --- | --- | --- | --- |
| Aesthetic-Usability Effect | 20+ CSS files, windows styled differently | One token set (palette, type scale, space, radius, elevation, motion) and shared components | `apps/web/src/lib/ui/tokens.css`, `lib/ui/*` |
| Choice Overload | 10 menu tiles, 13 settings, 13 battle buttons at once | 3 menu tabs; 5 settings; at most 3 battle commands plus one Tactics menu | `GameMenu.svelte`, `BattleHud.svelte` |
| Chunking | Long dot-joined status strings, one flat journal | Unit card (HP bar, AC, ≤3 condition chips); journal split into Quests / Encyclopedia / Log; studio nav in 5 groups | `UnitCard.svelte`, `GameMenu.svelte`, `routes/studio/[id]/+layout.svelte` |
| Cognitive Bias | Choices with hidden stakes | "What could this lead to?" on every story choice; true hit odds in the forecast | `TalkBox.svelte`, `BattleHud.svelte` |
| Cognitive Load | Round-one panel listed every map key at once | Learners see the board and two buttons; the key is in the encyclopedia and tutorial | `BattleHud.svelte` (`battle.details` gate) |
| Doherty Threshold | Saves blocked the UI; no feedback on slow work | Debounced background cloud saves with a status chip; press feedback under 100 ms; scripts capped at 100 ms; simulator yields to the page | `controller.svelte.ts`, `FieldView.svelte`, `packages/sandbox` |
| Fitts's Law | Small Phaser buttons spread around the HUD | 48 px minimum targets; commands at the bottom (thumb zone); big pad on touch | `tokens.css` `--target`, `BattleHud.svelte`, `GamePad.svelte` |
| Flow | Modal interruptions mid-turn | Coach marks sit in the HUD and never block the board; enemy turn can be sped up by a tap | `BattleHud.svelte` |
| Goal-Gradient Effect | Next step buried in the journal | Current goal always on the field HUD; XP bar to next level; bond bars to rank A; Continue card on Home | `FieldView.svelte`, `HeroSheet.svelte`, `CampTalks.svelte`, `routes/home` |
| Hick's Law | Every action on the bar cycled with one button | Action choice is its own short list with reach and damage; Tactics lists only what applies now | `BattleHud.svelte` |
| Jakob's Law | Toolbar of buttons instead of the genre's flow | Fire Emblem flow: unit card → forecast → commands; social sign-in first | `BattleHud.svelte`, `SocialButtons.svelte` |
| Law of Common Region | HUD text floated with no boundaries | Bounded unit card, forecast, command row; windows on a scrim | `BattleHud.svelte`, `Modal.svelte` |
| Law of Proximity | Labels away from fields | Labels above inputs, errors under them | `TextField.svelte` |
| Law of Prägnanz | Dual/split/over screen modes | One adaptive layout per orientation | `BattleView.svelte` |
| Law of Similarity | Weapons, spells and flasks drawn differently | One row component for every action | `BattleHud.svelte` `.menu` |
| Law of Uniform Connectedness | Dialogue trees edited as YAML | Dialogue graph with arrows for every goto | `lib/studio/DialogueGraph.svelte` |
| Mental Model | Saves were device-only files | Saves live in the account; Continue works on any device | `lib/server/runs.ts` |
| Miller's Law | Up to 13 visible controls | ≤4 choices per group; progressive disclosure of the rest | `packages/engine/src/view/disclosure.ts` |
| Occam's Razor | Separate login and magic-link forms | One email field, two buttons | `routes/(auth)/login` |
| Paradox of the Active User | Rules explained in an encyclopedia | Playable tutorial; controls appear when first needed with one coach line | `packages/content-tutorial`, `disclosure.ts` |
| Pareto Principle | Polish spread evenly | Effort on battle HUD, field, talk and home | — |
| Parkinson's Law | Long creator before first play | Quick-start parties; "Make your own" takes about a minute | `routes/runs/new` |
| Peak-End Rule | Results in a plain window | Victory banner, result window, chapter-end celebration screen | `BattleView.svelte`, `EndScreen.svelte` |
| Postel's Law | Strict inputs | Touch, mouse, keys, pad; studio JSON tolerant while typing, strict on save; old saves upgraded | `JsonEditor.svelte`, engine `rpg/save.ts` |
| Selective Attention | Everything equally loud | Learned controls pulse once; dimmed text for details | `BattleHud.svelte` `.pulse` |
| Serial Position Effect | Arbitrary menu order | Party first, System last; Attack first, End turn last | `GameMenu.svelte`, `BattleHud.svelte` |
| Tesler's Law | Raw modifiers up front | Odds and damage first; full d20 maths one tap away (Detailed) | `BattleHud.svelte` |
| Von Restorff Effect | Several highlighted buttons | One primary button per state; a provoking move turns it red | `Button.svelte`, `BattleHud.svelte` |
| Working Memory | Players had to remember what a choice did | Choice outcomes, item effects and equip changes shown in place | `TalkBox.svelte`, `HeroSheet.svelte`, `ShopWindow.svelte` |
| Zeigarnik Effect | No reminder of unfinished runs | Home leads with Continue; level-up and camp badges | `routes/home`, `GameMenu.svelte` |

Open: formal usability tests with 5 new players and 3 GMs (plan §9) still have to be run before launch.
