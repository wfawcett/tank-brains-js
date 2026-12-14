// AI brains ported from the 2D game. Sensors use world (x, z); heading 0 = +x.
export const TAU = Math.PI*2;
export const diff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const normAngle = a => { a %= TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; };
export const dist = (ax, az, bx, bz) => Math.hypot(bx - ax, bz - az);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function brainSeekDestroy(){
  let locked = null;
  return {
    name: 'Seek & Destroy',
    tick(s, c, u){
      const { radar } = s;
      if (radar.length){
        const t = radar[0];
        locked = t.id;
        const bearing = Math.atan2(t.z - s.z, t.x - s.x);
        c.radarHeading = c.turretHeading = bearing;
        const nearWall = s.x < -HALF + 170 || s.x > HALF - 170 || s.z < -HALF + 170 || s.z > HALF - 170;
        if (t.distance < 150){
          c.speed = -0.7; c.heading = bearing;               // back off, facing them
        } else if (nearWall){
          c.speed = 0.8; c.heading = Math.atan2(-s.z, -s.x); // toward center
        } else {
          c.speed = t.distance > 320 ? 1 : 0.55;
          c.heading = bearing;
        }
        if (Math.abs(u.diff(bearing, s.turretHeading)) < 0.09)
          c.fire = u.clamp(t.distance/480, 0.35, 1);
      } else {
        locked = null;
        c.radarHeading = s.radarHeading + 0.7;
        c.turretHeading = c.radarHeading;              // flashlight sweeps
        const nearWall = s.x < -HALF + 150 || s.x > HALF - 150 || s.z < -HALF + 150 || s.z > HALF - 150;
        if (nearWall){ c.speed = 0.6; c.heading = Math.atan2(-s.z, -s.x); }
        else { c.speed = 0.6; c.heading = s.heading + 0.35; }
      }
    }
  };
}

export function brainCamper(){
  let anchor = null;
  return {
    name: 'Camper',
    tick(s, c, u){
      if (!anchor) anchor = { x: s.x + (Math.random() - 0.5)*300, z: s.z + (Math.random() - 0.5)*300 };
      const dA = u.dist(s.x, s.z, anchor.x, anchor.z);
      c.speed = dA > 70 ? 0.8 : 0;
      if (dA > 70) c.heading = Math.atan2(anchor.z - s.z, anchor.x - s.x);
      const { radar } = s;
      if (radar.length){
        const t = radar[0];
        const bearing = Math.atan2(t.z - s.z, t.x - s.x);
        c.radarHeading = c.turretHeading = bearing;
        if (Math.abs(u.diff(bearing, s.turretHeading)) < 0.07)
          c.fire = u.clamp(1 - t.distance/430 + 0.3, 0.4, 1);
        if (t.distance < 200){                               // flee
          c.heading = Math.atan2(s.z - t.z, s.x - t.x);
          c.speed = 0.6;
        }
      } else {
        c.radarHeading = s.radarHeading + 0.45;
        c.turretHeading = c.radarHeading;              // flashlight sweeps
      }
    }
  };
}

export function brainDodger(){
  let wp = null, retarget = 0;
  return {
    name: 'Dodger',
    tick(s, c, u){
      retarget -= s.dt;
      if (!wp || retarget <= 0 || u.dist(s.x, s.z, wp.x, wp.z) < 90){
        wp = { x: -HALF + 120 + Math.random()*(ARENA - 240), z: -HALF + 120 + Math.random()*(ARENA - 240) };
        retarget = 1.6 + Math.random()*1.6;
      }
      const { radar } = s;
      if (radar.length){
        const t = radar[0];
        const away = Math.atan2(s.z - t.z, s.x - t.x);
        const side = Math.sin(s.t*1.7) > 0 ? 1 : -1;
        c.heading = away + side*1.15;                         // strafe
        c.speed = 1;
        const bearing = Math.atan2(t.z - s.z, t.x - s.x);
        c.radarHeading = c.turretHeading = bearing;
        if (Math.abs(u.diff(bearing, s.turretHeading)) < 0.1 && t.distance < 430)
          c.fire = u.clamp(1 - t.distance/500, 0.3, 0.9);
      } else {
        c.heading = Math.atan2(wp.z - s.z, wp.x - s.x);
        c.speed = 0.75;
        c.turretHeading = c.radarHeading = s.radarHeading + 0.5;   // flashlight sweeps
      }
    }
  };
}

export function brainRusher(){
  return {
    name: 'Rusher',
    tick(s, c, u){
      const { radar } = s;
      if (radar.length){
        const t = radar[0];
        const bearing = Math.atan2(t.z - s.z, t.x - s.x);
        c.radarHeading = c.turretHeading = bearing;
        if (t.distance > 170){ c.speed = 1; c.heading = bearing; }
        else { c.speed = 0.85; c.heading = bearing + Math.PI/2; }  // circle-strafe
        if (Math.abs(u.diff(bearing, s.turretHeading)) < 0.12) c.fire = 1;
      } else {
        c.radarHeading = s.radarHeading + 0.6;
        c.turretHeading = c.radarHeading;              // flashlight sweeps
        c.speed = 0.9;
        const nearWall = s.x < -HALF + 150 || s.x > HALF - 150 || s.z < -HALF + 150 || s.z > HALF - 150;
        if (nearWall) c.heading = Math.atan2(-s.z, -s.x);
        else c.heading = s.heading + 0.3;
      }
    }
  };
}

// ---- AI-generated brains: distinct playstyles written for the setup garage ----

export function brainSniper(){
  let side = 1, flip = 0;
  return {
    name: 'Sniper',
    tick(s, c, u){
      const t = s.radar[0];
      if (t){
        const bearing = Math.atan2(t.z - s.z, t.x - s.x);
        c.radarHeading = c.turretHeading = bearing;
        flip -= s.dt;
        if (flip <= 0){ side = -side; flip = 2 + Math.random()*2; }
        if (t.distance < 190){                                 // too close — back off facing them
          c.speed = -1; c.heading = bearing;
        } else if (t.distance > 400){                          // close the gap
          c.speed = 0.8; c.heading = bearing;
        } else {                                               // stand-off range: strafe
          c.heading = bearing + side * Math.PI/2;
          c.speed = 0.45;
        }
        if (Math.abs(u.diff(bearing, s.turretHeading)) < 0.05 && t.distance < 460)
          c.fire = 1;
      } else {
        c.radarHeading = s.radarHeading + 0.55;
        c.turretHeading = c.radarHeading;              // flashlight sweeps
        c.speed = 0.5;
        const wall = s.x < -HALF + 160 || s.x > HALF - 160 || s.z < -HALF + 160 || s.z > HALF - 160;
        c.heading = wall ? Math.atan2(-s.z, -s.x) : s.heading + 0.3;
      }
    }
  };
}

export function brainHitRun(){
  let phase = 'approach', pt = 0;
  return {
    name: 'Hit & Run',
    tick(s, c, u){
      pt -= s.dt;
      const t = s.radar[0];
      if (!t){
        phase = 'approach';
        c.radarHeading = s.radarHeading + 0.6;
        c.turretHeading = c.radarHeading;              // flashlight sweeps
        c.speed = 0.85;
        const wall = s.x < -HALF + 150 || s.x > HALF - 150 || s.z < -HALF + 150 || s.z > HALF - 150;
        c.heading = wall ? Math.atan2(-s.z, -s.x) : s.heading + 0.35;
        return;
      }
      const bearing = Math.atan2(t.z - s.z, t.x - s.x);
      c.radarHeading = c.turretHeading = bearing;
      const aimed = Math.abs(u.diff(bearing, s.turretHeading)) < 0.09;
      if (phase === 'approach'){
        if (t.distance > 260){ c.speed = 1; c.heading = bearing; }
        else { phase = 'fire'; pt = 1.2; }
        if (aimed && t.distance < 380) c.fire = 0.9;
      } else if (phase === 'fire'){
        c.speed = 0.15; c.heading = bearing;                   // creep while shooting
        if (aimed) c.fire = 1;
        if (pt <= 0){ phase = 'retreat'; pt = 1.6; }
      } else {                                                 // retreat, still facing them
        c.speed = -1; c.heading = bearing;
        if (aimed && t.distance > 300) c.fire = 0.6;
        if (pt <= 0) phase = 'approach';
      }
    }
  };
}

export function brainBerserker(){
  return {
    name: 'Berserker',
    tick(s, c, u){
      const t = s.radar[0];
      if (t){
        const bearing = Math.atan2(t.z - s.z, t.x - s.x);
        c.radarHeading = c.turretHeading = bearing;
        c.speed = 1;                                           // always charging
        c.heading = bearing;
        if (Math.abs(u.diff(bearing, s.turretHeading)) < 0.15) c.fire = 1;
        c.intent = 'CHARGE ' + t.name;
      } else {
        c.radarHeading = s.radarHeading + 0.65;
        c.turretHeading = c.radarHeading;              // flashlight sweeps
        c.speed = 0.95;
        const wall = s.x < -HALF + 140 || s.x > HALF - 140 || s.z < -HALF + 140 || s.z > HALF - 140;
        c.heading = wall ? Math.atan2(-s.z, -s.x) : s.heading + 0.3;
      }
    }
  };
}

export function brainAmbusher(){
  return {
    name: 'Ambusher',
    tick(s, c, u){
      const t = s.radar[0];
      if (t){
        const bearing = Math.atan2(t.z - s.z, t.x - s.x);
        c.radarHeading = c.turretHeading = bearing;
        if (t.distance > 150){ c.speed = 1; c.heading = bearing; }        // lunged!
        else { c.speed = 0.5; c.heading = bearing + Math.PI/2; }          // side-step
        if (Math.abs(u.diff(bearing, s.turretHeading)) < 0.1) c.fire = 1;
        return;
      }
      // no contact: slip beside the nearest rock/tree and sweep for targets
      const near = s.near || [];
      if (!near.length){
        c.radarHeading = s.radarHeading + 0.5;
        c.speed = 0.6;
        c.heading = s.heading + 0.35;
        return;
      }
      const o = near[0];
      const stand = Math.atan2(-o.z, -o.x);                    // obstacle side facing the center
      const px = o.x + Math.cos(stand) * (o.r + 46);
      const pz = o.z + Math.sin(stand) * (o.r + 46);
      if (u.dist(s.x, s.z, px, pz) > 60){
        c.speed = 0.8;
        c.heading = Math.atan2(pz - s.z, px - s.x);
        c.radarHeading = c.turretHeading = s.heading;         // light follows the hull while moving
      } else {
        c.speed = 0;
        c.heading = Math.atan2(-s.z, -s.x);                    // face the middle, wait
        c.radarHeading = s.radarHeading + 0.8;                 // wide sweep
        c.turretHeading = s.radarHeading;                      // gun follows the sweep
      }
    }
  };
}

// Shared avoidance: steer around the nearest obstacle ahead, slow when close,
// and back straight off when pinned head-on.
// Committed-escape memory: once a tank starts backing off, it keeps reversing
// for a moment even if its brain wants to charge again — otherwise charge/pin
// oscillates and the tank grinds against the rock forever. Keyed by tank id;
// reset when sim time jumps backwards (new match).
const escapeState = new Map();               // id -> { since, until, lastT }

export function avoidObstacles(s, c, u){
  const near = s.near || [];
  if (!near.length) return;
  const id = s.self.id;
  const esc = escapeState.get(id);
  if (esc && s.t < esc.lastT) escapeState.delete(id);   // match restarted
  if (esc){
    if (s.t < esc.until){
      const o = near[0];
      c.speed = -0.9;                                  // keep backing away
      c.heading = o.bearing;                           // ...while facing it
      esc.lastT = s.t;
      return;
    }
    escapeState.delete(id);
  }
  // nearest obstacle inside the forward cone that we could actually hit;
  // wide cone + long range because tracked tanks turn (and brake) slowly
  let threat = null, clearance = 0;
  for (const o of near){
    const cl = o.distance - o.r;
    if (cl > 150) continue;
    if (Math.abs(u.diff(o.bearing, s.heading)) < 1.4){ threat = o; clearance = cl; break; }
  }
  if (!threat) return;
  const dir = c.heading != null ? c.heading : s.heading;
  // pinned head-on against a rock: commit to backing straight off
  if (clearance < 36 && Math.abs(u.diff(threat.bearing, dir)) < 1.05){
    escapeState.set(id, { since: s.t, until: s.t + 1.6, lastT: s.t });
    c.speed = -0.85;
    c.heading = threat.bearing;
    return;
  }
  // steer around: take the perpendicular that points at the more open side
  const cand = [threat.bearing - Math.PI/2, threat.bearing + Math.PI/2];
  const score = h => {
    let worst = 1e9;
    for (const q of near){
      const sep = Math.abs(u.diff(q.bearing, h));
      if (sep < 0.9) worst = Math.min(worst, q.distance - q.r);
    }
    return worst;
  };
  c.heading = score(cand[0]) >= score(cand[1]) ? cand[0] : cand[1];
  // brake in stages so we can actually make the turn
  if (clearance < 45) c.speed = Math.min(c.speed, 0.3);
  else if (clearance < 100) c.speed = Math.min(c.speed, 0.6);
}

export const ARENA = 1400, HALF = 700;
export const DEFAULT_BRAINS = [brainSeekDestroy, brainCamper, brainDodger, brainRusher];

// ---- brain registry: what the setup garage offers ----
export const BRAIN_LIB = [
  { key: 'b:seek',      name: 'Seek & Destroy', tag: 'Built-in', factory: brainSeekDestroy },
  { key: 'b:camper',    name: 'Camper',         tag: 'Built-in', factory: brainCamper },
  { key: 'b:dodger',    name: 'Dodger',         tag: 'Built-in', factory: brainDodger },
  { key: 'b:rusher',    name: 'Rusher',         tag: 'Built-in', factory: brainRusher },
  { key: 'g:sniper',    name: 'Sniper',         tag: 'AI-generated', factory: brainSniper,
    desc: 'Keeps its distance, strafes and snipes with full-power shots' },
  { key: 'g:hitrun',    name: 'Hit & Run',      tag: 'AI-generated', factory: brainHitRun,
    desc: 'Closes in, empties a volley, reverses out, repeats' },
  { key: 'g:berserker', name: 'Berserker',      tag: 'AI-generated', factory: brainBerserker,
    desc: 'Charges the nearest enemy and rams — impacts hurt both ways' },
  { key: 'g:ambusher',  name: 'Ambusher',       tag: 'AI-generated', factory: brainAmbusher,
    desc: 'Hides beside rocks and trees, then lunges when contact appears' },
];

// ---- user-created brains + recently used, persisted in localStorage ----
const LS_CUSTOM = 'tankbattle3d.customBrains';
const LS_RECENT = 'tankbattle3d.recentBrains';

export function loadCustoms(){
  try { return JSON.parse(localStorage.getItem(LS_CUSTOM)) || {}; } catch { return {}; }
}
export function saveCustoms(map){
  try { localStorage.setItem(LS_CUSTOM, JSON.stringify(map)); } catch {}
}
export function loadRecent(){
  try { return JSON.parse(localStorage.getItem(LS_RECENT)) || []; } catch { return []; }
}
export function pushRecent(key){
  try {
    const r = loadRecent().filter(k => k !== key);
    r.unshift(key);
    localStorage.setItem(LS_RECENT, JSON.stringify(r.slice(0, 8)));
  } catch {}
}
export function removeRecent(key){
  try {
    const r = loadRecent().filter(k => k !== key);
    localStorage.setItem(LS_RECENT, JSON.stringify(r));
  } catch {}
}

// Compile user code; must define `const brain = { name, tick(s, c, u){...} }`.
export function compileCustom(code){
  const fn = new Function(code + '\nreturn typeof brain !== "undefined" ? brain : null;');
  const b = fn();
  if (!b || typeof b.tick !== 'function')
    throw new Error('Code must define a `brain` object with a tick(sensors, command, utils) method.');
  if (!b.name) b.name = 'Custom';
  return b;
}

export const BRAIN_TEMPLATE = `// Your brain — you are the engineer!
// It's dusk: your flashlight IS your sensor. You only see enemies inside the
// cone your TURRET points at (~57° wide, ~645 range), so sweep the turret.
// sensors: { t, dt, health, energy, speed, x, z, heading, turretHeading, radarHeading,
//            arena:{width,height}, self:{id,name,color},
//            radar:[{ id, name, x, z, distance, heading, health }],  // lit enemies, nearest first
//            near:[{ x, z, r, distance, bearing }] }                 // obstacles within ~220px, nearest first
// command: mutate → { speed(-1..1), heading(rad|null), turretHeading(rad|null),
//                     radarHeading(rad|null), fire(0..1 power), intent(string) }
// utils: u.diff(a,b), u.clamp(v,a,b), u.dist(ax,az,bx,bz), u.normAngle(a), u.TAU
// note: obstacle avoidance is applied on top of your brain automatically.
const brain = {
  name: 'My Brain',
  tick(s, c, u){
    const t = s.radar[0];                       // nearest lit enemy (or undefined)
    if (t){
      c.turretHeading = c.radarHeading = t.heading;
      c.heading = Math.atan2(s.z - t.z, s.x - t.x);   // back away while facing them
      c.speed = -0.8;
      if (Math.abs(u.diff(t.heading, s.turretHeading)) < 0.1) c.fire = 0.9;
      c.intent = 'kiting ' + t.name;
    } else {
      c.radarHeading = c.turretHeading = s.radarHeading + 0.6;   // sweep the flashlight
      c.speed = 0.7;
      c.heading = Math.atan2(-s.z, -s.x);       // patrol toward the center
      c.intent = 'patrolling';
    }
  }
};
`;
