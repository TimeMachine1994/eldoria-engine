# Props atlas (optional)

On the isometric board, walls, palisades, doors, houses, trees, undergrowth, graves, shrubs and rubble stand up
as props. The engine draws them in code (`packages/renderer/src/props.ts`). Put a Phaser atlas here to replace any of
them with art. No code change is needed. A prop with no frame keeps its code-drawn look.

## Files

| File | What it holds |
| --- | --- |
| `props.png` | The sprite sheet. Transparent background. |
| `props.json` | The frame list, in the Phaser atlas format (the same format as `../sprites/<id>.json`). |

Both files are needed. The square board never shows props.

## Frame names

The terrain id comes from the map: battle `wall`, `woodwall`, `doorClosed`, `doorOpen`, `forest`, `grave`,
`rubble`; field `wall`, `building`, `door`, `tree`, `shrub`. The engine looks for, in order:

1. `<terrain>/L<l>R<r>`: blocks only (walls, palisades, doors, buildings). `l` and `r` are 1 when that side face
   shows. The left face is the square's down-left side, the right face its down-right side. A face is hidden where the
   neighbour is a block of the same kind (walls and doors join, buildings join). Four frames: `L0R0`, `L1R0`, `L0R1`,
   `L1R1`.
2. `<terrain>/<n>`: variants `0`, `1`, `2`, ... picked per square by a fixed hash, so a map looks the same on every
   load.
3. `<terrain>`: one frame for every square.

## Size and anchor

- Draw each frame 96 px wide: one square of the diamond board is 96 x 48 px.
- The square's ground diamond is the bottom 48 px of the frame; its centre is 24 px above the bottom edge. The engine
  puts that point on the square's centre. Everything above it stands up from the ground.
- A prop as tall as one square (a stone wall) is 96 x 96: 48 px of wall above the 48 px diamond.

Example `props.json` for a stone wall with all four face frames in a row of 96 x 96 frames:

```json
{
  "frames": {
    "wall/L0R0": { "frame": { "x": 0, "y": 0, "w": 96, "h": 96 } },
    "wall/L1R0": { "frame": { "x": 96, "y": 0, "w": 96, "h": 96 } },
    "wall/L0R1": { "frame": { "x": 192, "y": 0, "w": 96, "h": 96 } },
    "wall/L1R1": { "frame": { "x": 288, "y": 0, "w": 96, "h": 96 } }
  },
  "meta": { "image": "props.png", "size": { "w": 384, "h": 96 }, "scale": "1" }
}
```
