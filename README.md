# Tank Battle

A cartoon-style tank battle game inspired by [RTanque](https://github.com/awilliams/RTanque), in a single self-contained `index.html`. No build step, no dependencies — just open the file in a browser.

## Play

Double-click `index.html` (or drag it into a browser window). Four AI tanks fight to the death on an isometric battlefield while you watch from above.

### Controls

| Key / Button | Action |
|---|---|
| **P** or ⏸ Pause | Pause / resume the match |
| **H** or 🎮 Drive Tank 1 | Take manual control of the red tank (WASD/arrows to drive, mouse to aim turret, click or Space to fire) |
| ▶ Play / ↻ Restart | Restart with the same arena seed |
| 🎲 New Arena | Generate a fresh random battlefield |
| Speed selector | 0.5× / 1× / 2× / 4× simulation speed |
| ✏️ Edit Brains | Open the in-page JavaScript brain editor |

### The sidebar

- **Top down view** — a radar minimap: tank positions, headings, radar cones and shells.
- **Stat cards** — one per tank: health, energy, kills, current AI intent, and status badge (`AI`, `YOU`, or `ERR` if its brain is throwing exceptions).

## Programming the brains (the RTanque spirit)

Tanks are equal in every way except their brains. Each brain is a plain JavaScript object with one method:

```js
const brain = {
  name: 'MyBrain',
  tick(sensors, command, utils) {
    // sensors.t            — match time (s)
    // sensors.dt           — simulation step (1/60 s)
    // sensors.health       — your health (0–100)
    // sensors.energy       — your energy (0–100), shots cost 18–40
    // sensors.speed        — your current speed
    // sensors.x, sensors.y — your position in the arena
    // sensors.heading      — hull heading (radians)
    // sensors.turretHeading, sensors.radarHeading
    // sensors.arena        — { width, height }
    // sensors.self         — { id, name, color }
    // sensors.radar        — nearest-first list of visible enemies:
    //                        { id, name, x, y, distance, heading, health }
    //
    // command (mutate it):
    //   command.speed          — -1 (reverse) … 1 (full forward)
    //   command.heading        — desired hull heading (radians), or null to hold
    //   command.turretHeading  — desired turret heading, or null to hold
    //   command.radarHeading   — desired radar sweep heading, or null to hold
    //   command.fire           — 0…1 shot power (bigger = more damage + energy)
    //   command.intent         — short string shown on your stat card
    //
    // utils: { diff, normAngle, dist, clamp, TAU }
  }
};
```

Radar only sees enemies within range, inside its field of view, and with line of sight (trees, rocks and crates block it). Click **✏️ Edit Brains**, write your `brain` object for Tank 1, and hit **Apply** — it's saved in your browser's localStorage and used on every new match.

## Arena

Each match gets a seeded random arena: grass field with trees (block shots and radar), rocks and crates for cover, and four spawn corners. The seed is shown under the canvas — same seed, same battlefield.