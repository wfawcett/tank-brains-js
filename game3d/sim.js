import { ARENA, HALF, spawnList, genObstacles, RING_R } from './arena.js';
import { diff, clamp, dist, normAngle, avoidObstacles } from './brains.js';

export const DT = 1/60;
export const TANK_R = 20, MAX_SPEED = 150, ACCEL = 320;
export const TURN_RATE = 1.6, TURRET_RATE = 3.2, RADAR_RATE = 3.6;
export const RADAR_RANGE = 430, FOV = 1.0;
export const SHELL_SPEED = 480, FIRE_CD = 0.4;
export const ENERGY_MAX = 100, REGEN = 14;
export const HP_MAX = 100, TIME_LIMIT = 150;

export const TEAMS = [
  { name: 'Red',    color: 0xe8564a, css: '#e8564a' },
  { name: 'Blue',   color: 0x4aa3e8, css: '#4aa3e8' },
  { name: 'Yellow', color: 0xf2c94c, css: '#f2c94c' },
  { name: 'Green',  color: 0x7ac74f, css: '#7ac74f' },
  { name: 'Purple', color: 0xb56ee8, css: '#b56ee8' },
];

function losBlocked(x0, z0, x1, z1, obstacles){
  const dx = x1 - x0, dz = z1 - z0;
  const len2 = dx*dx + dz*dz;
  for (const o of obstacles){
    let t = len2 ? ((o.x - x0)*dx + (o.z - z0)*dz) / len2 : 0;
    t = clamp(t, 0, 1);
    const px = x0 + dx*t, pz = z0 + dz*t;
    if (Math.hypot(o.x - px, o.z - pz) < o.r * 0.85) return true;
  }
  return false;
}

// roster: [{ name, team (index into TEAMS), makeBrain: () => brainObj }]
export function newMatch(seed, roster){
  const spawns = spawnList(roster.length);
  const obstacles = genObstacles(seed, spawns);
  const tanks = roster.map((r, i) => {
    const sp = spawns[i];
    const team = TEAMS[r.team % TEAMS.length];
    const toC = Math.atan2(-sp.z, -sp.x);                 // face center
    return {
      id: i, name: r.name || team.name, color: team.color, css: team.css,
      x: sp.x, z: sp.z,
      heading: toC,
      speed: 0, turretHeading: toC,
      radarHeading: toC + (i % 2 ? 1.2 : -1.2),
      health: HP_MAX, energy: ENERGY_MAX, cooldown: 0,
      alive: true, kills: 0, brainErrors: 0, impactCd: 0,
      brain: r.makeBrain ? r.makeBrain() : null,
      lastIntent: '', mesh: null, turret: null,
    };
  });
  return { seed, roster, obstacles, tanks, shells: [], time: 0, over: false, winner: null, fx: null };
}

function sense(st, s, obstacles){
  const contacts = [];
  for (const o of st.tanks){
    if (o === s || !o.alive) continue;
    const d = dist(s.x, s.z, o.x, o.z);
    if (d > RADAR_RANGE) continue;
    const bearing = Math.atan2(o.z - s.z, o.x - s.x);
    // dusk rule: the flashlight IS the gun — a tank is only sensed inside the
    // turret's light cone (the rendered spotlight uses the same FOV/range)
    if (Math.abs(diff(bearing, s.turretHeading)) > FOV/2) continue;
    if (losBlocked(s.x, s.z, o.x, o.z, obstacles)) continue;
    contacts.push({ id: o.id, name: o.name, x: o.x, z: o.z, distance: d, heading: bearing, health: o.health });
  }
  contacts.sort((a, b) => a.distance - b.distance);
  return contacts;
}

function impactDamage(st, s, v){
  if (v <= 55 || s.impactCd > 0 || !s.alive) return;
  s.impactCd = 0.6;
  s.health -= Math.min(18, (v - 55) * 0.18);
  if (st.fx) st.fx.onExplode(s.x, s.z, 0.35);
  if (s.health <= 0) killTank(st, s, null);
}

function collide(s, st){
  const m = TANK_R + 6;
  let hitWall = false, impact = 0;
  if (s.x < -HALF + m){ s.x = -HALF + m; hitWall = true; }
  if (s.x >  HALF - m){ s.x =  HALF - m; hitWall = true; }
  if (s.z < -HALF + m){ s.z = -HALF + m; hitWall = true; }
  if (s.z >  HALF - m){ s.z =  HALF - m; hitWall = true; }
  if (hitWall) s.speed *= 0.4;
  // solid boulder ring: clamp tank center to the circle (impact = crash damage)
  const rr = Math.hypot(s.x, s.z);
  if (rr > RING_R && rr > 0.001){
    impact = Math.max(impact, Math.abs(s.speed));
    s.x *= RING_R/rr; s.z *= RING_R/rr;
    s.speed *= 0.4;
  }
  for (const o of st.obstacles){
    const minD = TANK_R + o.r*0.82;
    const dx = s.x - o.x, dz = s.z - o.z, d = Math.hypot(dx, dz);
    if (d < minD && d > 0.001){
      impact = Math.max(impact, Math.abs(s.speed));
      s.x = o.x + dx/d*minD; s.z = o.z + dz/d*minD;
      s.speed *= 0.5;
    }
  }
  for (const t of st.tanks){
    if (t === s || !t.alive) continue;
    const minD = TANK_R*2 + 4;
    const dx = s.x - t.x, dz = s.z - t.z, d = Math.hypot(dx, dz);
    if (d < minD && d > 0.001){
      impact = Math.max(impact, Math.abs(s.speed));
      const push = (minD - d)/2;
      s.x += dx/d*push; s.z += dz/d*push;
      t.x -= dx/d*push; t.z -= dz/d*push;
      impactDamage(st, t, impact * 0.7);          // the rammed tank takes a share too
    }
  }
  if (impact > 0) impactDamage(st, s, impact);
}

function fireShell(st, s, power){
  const cost = 18 + 22*power;
  s.energy -= cost;
  s.cooldown = FIRE_CD;
  const mx = s.x + Math.cos(s.turretHeading)*30;
  const mz = s.z + Math.sin(s.turretHeading)*30;
  st.shells.push({ x: mx, z: mz, heading: s.turretHeading, power, owner: s.id, trail: [] });
  if (st.fx) st.fx.onFire(mx, mz, s.turretHeading, s);
}

function killTank(st, t, killer){
  t.alive = false; t.health = 0;
  if (killer) killer.kills++;
  if (st.fx) st.fx.onKill(t, killer);
  checkWin(st);
}

function checkWin(st){
  const alive = st.tanks.filter(t => t.alive);
  if (alive.length <= 1){
    st.over = true;
    st.winner = alive.length ? alive[0] : null;
  }
}

export function step(st){
  if (st.over) return;
  st.time += DT;
  if (st.time >= TIME_LIMIT){
    const alive = st.tanks.filter(t => t.alive).sort((a, b) => b.health - a.health);
    st.over = true;
    st.winner = alive.length ? alive[0] : null;
    return;
  }
  for (const s of st.tanks){
    if (!s.alive) continue;
    const c = { speed: 0, heading: null, turretHeading: null, radarHeading: null, fire: 0, intent: '' };
    const sensors = {
      t: st.time, dt: DT, health: s.health, energy: s.energy, speed: s.speed,
      x: s.x, z: s.z, heading: s.heading, turretHeading: s.turretHeading, radarHeading: s.radarHeading,
      arena: { width: ARENA, height: ARENA },
      self: { id: s.id, name: s.name, color: s.css },
      near: st.obstacles
        .map(o => ({ x: o.x, z: o.z, r: o.r, distance: dist(s.x, s.z, o.x, o.z), bearing: Math.atan2(o.z - s.z, o.x - s.x) }))
        .filter(o => o.distance < o.r + 220)
        .sort((a, b) => a.distance - b.distance),
      radar: sense(st, s, st.obstacles),
    };
    if (s.brain){
      try {
        s.brain.tick(sensors, c, { diff, clamp, dist, normAngle, TAU: Math.PI*2 });
        avoidObstacles(sensors, c, { diff, clamp, dist });
      } catch (e){
        s.brainErrors++;
        if (s.brainErrors > 3) s.brain = null;
      }
    }
    s.lastIntent = c.intent;
    // apply command
    if (c.heading != null){
      const d = diff(c.heading, s.heading);
      // tracked vehicles turn sluggishly, and even slower at speed
      const mt = TURN_RATE * (1 - 0.45*Math.min(1, Math.abs(s.speed)/MAX_SPEED)) * DT;
      s.heading += clamp(d, -mt, mt);
    }
    const target = c.speed*MAX_SPEED;
    let v = s.speed;
    const dv = clamp(target - v, -ACCEL*DT, ACCEL*DT);
    v += dv;
    if (Math.abs(v) < 2 && Math.abs(target) < 2) v = 0;
    s.speed = v;
    s.x += Math.cos(s.heading)*v*DT;
    s.z += Math.sin(s.heading)*v*DT;
    collide(s, st);
    if (!s.alive) continue;                            // impact damage can kill
    if (c.turretHeading != null){
      const d = diff(c.turretHeading, s.turretHeading);
      s.turretHeading += clamp(d, -TURRET_RATE*DT, TURRET_RATE*DT);
    }
    if (c.radarHeading != null){
      const d = diff(c.radarHeading, s.radarHeading);
      s.radarHeading += clamp(d, -RADAR_RATE*DT, RADAR_RATE*DT);
    }
    s.energy = Math.min(ENERGY_MAX, s.energy + REGEN*DT);
    s.cooldown -= DT;
    s.impactCd -= DT;
    if (c.fire > 0 && s.cooldown <= 0){
      const power = clamp(c.fire, 0, 1);
      if (s.energy >= 18 + 22*power) fireShell(st, s, power);
    }
  }
  // shells
  for (let i = st.shells.length - 1; i >= 0; i--){
    const sh = st.shells[i];
    sh.trail.push({ x: sh.x, z: sh.z });
    if (sh.trail.length > 6) sh.trail.shift();
    sh.x += Math.cos(sh.heading)*SHELL_SPEED*DT;
    sh.z += Math.sin(sh.heading)*SHELL_SPEED*DT;
    let dead = false;
    if (Math.hypot(sh.x, sh.z) > RING_R + 6 || sh.x < -HALF || sh.x > HALF || sh.z < -HALF || sh.z > HALF){
      if (st.fx) st.fx.onExplode(sh.x, sh.z, 0.5);
      dead = true;
    }
    if (!dead) for (const o of st.obstacles){
      if (dist(sh.x, sh.z, o.x, o.z) < o.r + 4){
        if (st.fx) st.fx.onExplode(sh.x, sh.z, 0.6);
        dead = true; break;
      }
    }
    if (!dead) for (const t of st.tanks){
      if (t.id === sh.owner || !t.alive) continue;
      if (dist(sh.x, sh.z, t.x, t.z) < TANK_R + 4){
        t.health -= 8 + 30*sh.power;
        if (st.fx) st.fx.onExplode(sh.x, sh.z, 0.8);
        if (t.health <= 0) killTank(st, t, st.tanks[sh.owner]);
        dead = true; break;
      }
    }
    if (dead) st.shells.splice(i, 1);
  }
}