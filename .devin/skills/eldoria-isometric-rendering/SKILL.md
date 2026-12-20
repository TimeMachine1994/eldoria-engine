---
name: eldoria-isometric-rendering
description: Rules for drawing anything on the Eldoria battle board or field now that it can be isometric. Use whenever you add or change a tile, highlight, overlay, figure, label, floater, camera move, tap handler or e2e tap in packages/renderer/src/BattleScene.ts or WorldScene.ts, or add new map art.
---

# Drawing on the Eldoria map (square and isometric)

The battle and the field draw through a `Projection` (`packages/engine/src/view/view.ts`). Isometric is the default; Settings > Map view or `?view=square` switches to the flat board. The d20 rules (`packages/engine/src/rules/`) never see the view.

## The two kinds of things

| Kind | Examples | How to draw |
| --- | --- | --- |
| Flat, on the ground | tiles, the painted map, the grid, move/danger/AoE highlights, grease/web/fire, walk dots, rings, the route, the cursor | In **square space** (`x * TILE`, `y * TILE`) on a graphics or image inside a `FlatLayer`. The layer projects it. |
| Upright | figures, HP bars, labels, initials, floaters, objects, speech anchors | At `proj.center(p)` in world px, with depth `proj.depth(p, bias)`. |

Layers per scene:
- Battle: `ground` (scene depth 0): tiles 0, painting 0.5, changed tiles 0.6, grid 1, fields 2, overlay 3. `groundTop` (scene depth 40): route 0, cursor 1, spell flash 5.
- Field: `ground` (depth 0): tiles 0, painting 0.5, changed tiles 0.6, interaction ring 5.

Create objects for a layer with `scene.make.*(…, false)` and add them with `layer.add(obj, depth)`. Change a child's depth with `layer.setDepthOf`, never `setDepth` alone (a Container ignores child depth).

## Standing props (iso only)

- What stands up is one table: `propFor(kind, terrain)` in `packages/engine/src/view/props.ts` (shape, height, family, the ground drawn under it, depth bias, tall). Add a terrain there, not in the scenes.
- `PropPainter` (`packages/renderer/src/props.ts`) draws props as upright images at `proj.center` with `proj.depth(p, spec.bias)`. Low props (bushes, graves, stones) have bias -0.2: behind a figure on their own square.
- The tile under a prop is `groundOf(terrain)`, with edges worked out from ground ids too, so nothing is drawn twice.
- Blocks of one family join: `faceMask` hides a side face toward a same-family neighbour that is at least as tall. Repaint the 3x3 around any terrain change (the battle's `terrain` event and `syncAll` already do, through `paintTile`).
- Each frame, `props.fade(targets, worldView)` hides off-screen props and fades tall props nearer than a figure or the cursor (`occluders`). Keep new upright things in the targets if they can hide behind props.
- On the iso board, maps skip their painting (it was painted from above) and draw tiles plus props. The square board has no props.
- Art slot: `props/props.png` + `props/props.json` in the pack replace code-drawn art by frame name (`<terrain>/L<l>R<r>`, `<terrain>/<n>`, `<terrain>`); contract in `apps/web/static/packs/eldoria/props/README.md`.
- Fill rate matters on software WebGL: code-drawn textures are trimmed to their pixels, and the field border has props only in its first 2 squares (`BORDER_PROPS`).

## Rules

1. Never compute a world position as `x * TILE + TILE / 2` for an upright thing. Use `proj.center`.
2. Never turn pointer pixels into a square by dividing by `TILE`. Use `proj.pick(wx, wy)` (the square under the point) or `proj.gridOf` (the nearest centre, for a token's own square). Measure distances in square space with `proj.unproject`.
3. Depth of upright things comes only from `proj.depth`. Leader bias 0.5, followers `0.4 − i·0.01`, others 0. In iso every depth stays in [10, 30); keep new overlays that must cover figures at 40 or more.
4. Map size for cameras and clamping is `proj.bounds`; one square on screen is `proj.cell` (48×48 square, 96×48 iso). Tap sizes use `cell.h`.
5. Arrow keys follow the grid in both views (Up = grid north, drawn up-right in iso). Don't remap them to screen directions.
6. Square view must stay as it was: the square projection is the identity. Add a test when you touch the maths.

## Checklist before a PR

- `pnpm turbo typecheck test` (incl. `packages/engine/tests/view.test.ts` and the golden replay); check the exit code.
- `cd apps/web && pnpm test:e2e`; e2e taps go through `__proto.tileToClient`.
- Screenshots of the change on desktop and a phone, in both views (`/dev/battle?seed=7&view=iso|square`, and the field after starting a run).

## Files

- `packages/engine/src/view/view.ts`: `makeProjection`, `currentMapView`, `?view=` override (set in `apps/web/src/lib/game/phaser.ts`).
- `packages/renderer/src/flatLayer.ts`: the ground container.
- `packages/renderer/src/BattleScene.ts`, `WorldScene.ts`: the users.
- `packages/engine/src/view/battleUx.ts` (`frameUnits` takes `project`/`cell`), `layout.ts` (`squareOnScreen` takes `cellH`).
- Later phases: native isometric tiles, paintings and diagonal sprite frames; upright props that fade when a unit is behind them; height; camera rotation; shaders and animated backgrounds (`pixel-game-shaders`, `animated-pixel-backgrounds`).
