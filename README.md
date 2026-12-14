<div align="center">

# ⚔ Tank Battle 3D

**A spectator tank battler where you don't drive — you program.**

Assemble up to five tanks, give each one a JavaScript AI *brain*, and watch them duel to the
death across a seeded battlefield under a shimmering aurora. It's dusk, and every tank's
flashlight **is** its sensor — so each brain only sees what it chooses to illuminate.

<img src="screenshots/hero.png" alt="Tank Battle 3D — four AI tanks dueling across a seeded arena beneath an animated aurora" width="820">

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
&nbsp;•&nbsp; *No build step · No install · Runs in your browser*

</div>

---

## Why it's fun

- **You're the engineer, not the driver.** Every tank is a pile of equal steel except for its
  brain. Win by out-thinking the other players' code, not by out-clicking them.
- **The flashlight is the radar.** A tank only detects enemies inside the cone its *turret*
  points at (~57° wide, ~645 range) with line of sight. Sweep your light, hide in the dark,
  and ambush from behind a rock. What you see on screen is exactly what the AI sees.
- **Deterministic, seeded arenas.** Same seed → same battlefield. Share a seed and a roster and
  everyone gets the identical, reproducible match.
- **Zero friction.** Plain HTML + ES modules + Three.js from a CDN. No bundler, no package
  install, no toolchain. Serve the folder and play.

## Screenshots

| The garage — pick tanks, brains & seed | Chase cam — lock onto a tank and watch its brain think |
|---|---|
| <img src="screenshots/garage.png" alt="The setup garage: roster of tanks with brain dropdowns, seed control and a BATTLE button" width="400"> | <img src="screenshots/chase.png" alt="Chase camera locked onto a tank mid-battle, flashlight cone sweeping the dusk terrain" width="400"> |

## Quick start

The game uses ES modules, so it must be served over HTTP (opening `index.html` from `file://`
will be blocked by the browser). Any static file server works:

```bash
# from the repository root
python -m http.server 8000
# then open http://localhost:8000
```

Other options: `npx serve`, `caddy file-server`, or your editor's Live Server extension.

> **Note:** Three.js (r160) is loaded from the jsDelivr CDN, so the first load needs an internet
> connection. To play fully offline, download `three.module.js` and point the import map in
> `index.html` at your local copy.

## How to play

1. **Assemble a roster** in the garage — 2 to 5 tanks, each with a name and a brain.
2. **Pick a seed** (or roll 🎲 for a random battlefield).
3. Hit **⚔ BATTLE!** and enjoy the show.

### During the match

| Input | Action |
|---|---|
| **Click a tank** or its stat card | Lock the chase camera onto it |
| **1 – 5** | Jump the camera to tank *n* |
| **Esc** / *Overview* button | Return to the full-arena overview |
| **P** | Pause / resume |
| **Restart** | Replay the same arena seed |
| **New game** | Roll a fresh seed and return to the garage |
| **Speed** selector | 1× / 2× / 4× simulation speed |

A tank wins by being the last one running — or by having the most health when the 150-second
clock runs out. Shots drain energy (which regenerates), bigger shots hit harder, and ramming
rocks, walls and each other hurts too.

## Programming the brains

This is the heart of the game (and the spirit of [RTanque](https://github.com/awilliams/RTanque)).
A brain is a plain JavaScript object with a single `tick` method, called every simulation step:

```js
const brain = {
  name: 'My Brain',
  tick(s, c, u) {
    // --- s: sensors -----------------------------------------------------
    // s.t, s.dt               match time (s), step size (1/60 s)
    // s.health, s.energy      0–100 each
    // s.speed                 current speed
    // s.x, s.z                position in the arena
    // s.heading               hull heading (radians, 0 = +x)
    // s.turretHeading         turret heading (this is your flashlight)
    // s.radarHeading          radar sweep heading
    // s.arena                 { width, height }
    // s.self                  { id, name, color }
    // s.radar                 nearest-first list of ENEMIES YOUR LIGHT IS ON:
    //                         { id, name, x, z, distance, heading, health }
    // s.near                  nearest-first obstacles in range:
    //                         { x, z, r, distance, bearing }

    // --- c: command (mutate it) -----------------------------------------
    // c.speed                 -1 (reverse) … 1 (full forward)
    // c.heading               desired hull heading (radians), or null to hold
    // c.turretHeading         desired turret heading, or null to hold
    // c.radarHeading          desired radar sweep, or null to hold
    // c.fire                  0…1 shot power (more power = more damage + energy)
    // c.intent                short string shown on your stat card

    // --- u: utils --------------------------------------------------------
    // u.diff(a, b)            signed smallest angle between a and b
    // u.clamp(v, lo, hi)      u.dist(ax, az, bx, bz)
    // u.normAngle(a)          u.TAU                    (2π)
  }
};
```

Open the garage, click **🧠 Create a brain…**, and write your `brain` object in the built-in
editor (it has syntax highlighting and autocomplete for the API). Saved brains live in your
browser's `localStorage` and show up under **My brains** for every tank.

Two rules the engine enforces for you:

- **Sensing is the flashlight cone.** `s.radar` only contains enemies inside your turret's light
  cone, within range, with line of sight. Rocks and trees block it. Point your turret to see.
- **Obstacle avoidance is automatic.** The engine steers around nearby rocks and un-pins you from
  head-on collisions on top of whatever your brain commands, so you can focus on tactics.

### Built-in brains

| Brain | Style |
|---|---|
| **Seek & Destroy** | Balanced hunter — advances on targets, backs off when too close |
| **Camper** | Picks a spot, holds it, and shoots anything that wanders into its light |
| **Dodger** | Weaves between random waypoints, strafing away from threats |
| **Rusher** | Charges the nearest enemy and circle-strafes at knife range |
| **Sniper** | Keeps its distance, strafes, and lands full-power shots |
| **Hit & Run** | Closes in, empties a volley, reverses out, repeats |
| **Berserker** | Relentlessly charges and rams — impacts hurt both ways |
| **Ambusher** | Hides beside rocks and trees, then lunges when contact appears |

Every brain in the library is real, readable JavaScript — click **👁 View** in **🗂 Manage brains…**
to see the exact source each one runs, then fork it into your own.

## How it works

```
index.html   Game shell: renderer, cameras, HUD, minimap, main loop
sim.js       Deterministic simulation — tanks, shells, sensing, collisions, win logic
brains.js    Brain API, the 8 built-in brains, auto obstacle avoidance, custom-brain compiler
arena.js     Seeded arena generation — spawns, obstacles, the solid boulder ring
env.js       Sky, dusk gradient, animated aurora shader, terrain, clouds, lighting
props.js     Decorative boulders and scenery
tanks.js     Tank mesh construction
effects.js   Muzzle flashes, explosions, particles, scorch
setup.js     The garage UI — roster, brain pickers, seed, brain manager
edkit.js     Dependency-free code editor (highlighting + API autocomplete)
assets/      CC0 textures (Poly Haven)
```

The simulation is a fixed-timestep (60 Hz) headless model decoupled from rendering, so the match
is fully deterministic for a given seed. Tanks are tracked vehicles with sluggish, speed-dependent
turning; the arena is a 1400×1400 field ringed by solid boulders.

## Credits

- **[Three.js](https://threejs.org/) r160** — 3D rendering (loaded from CDN).
- **[Poly Haven](https://polyhaven.com/)** — CC0 rock and sand textures.
- **[RTanque](https://github.com/awilliams/RTanque)** — the original inspiration for
  programming-your-own-tank combat.

## License

Released under the [MIT License](LICENSE) — see [LICENSE](LICENSE) for details.