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
        c.turretHeading = s.heading;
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
        c.turretHeading = s.heading;
        c.radarHeading = s.radarHeading + 0.5;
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
        c.speed = 0.9;
        const nearWall = s.x < -HALF + 150 || s.x > HALF - 150 || s.z < -HALF + 150 || s.z > HALF - 150;
        if (nearWall) c.heading = Math.atan2(-s.z, -s.x);
        else c.heading = s.heading + 0.3;
      }
    }
  };
}

// Shared avoidance: steer around the nearest obstacle ahead, slow when close.
// Applied to AI tanks only (human driver keeps full control).
export function avoidObstacles(s, c, u){
  const near = s.near || [];
  if (!near.length) return;
  const o = near[0];
  const clearance = o.distance - o.r;
  const ahead = Math.abs(u.diff(o.bearing, s.heading));
  if (ahead > 1.25 || clearance > 95) return;          // not a threat
  // pick the perpendicular that points at the more open direction
  const cand = [o.bearing - Math.PI/2, o.bearing + Math.PI/2];
  const score = h => {
    let worst = 1e9;
    for (const q of near){
      const sep = Math.abs(u.diff(q.bearing, h));
      if (sep < 0.9) worst = Math.min(worst, q.distance - q.r);
    }
    return worst;
  };
  c.heading = score(cand[0]) >= score(cand[1]) ? cand[0] : cand[1];
  if (clearance < 40) c.speed = Math.min(c.speed, 0.35);
}

export const ARENA = 1400, HALF = 700;
export const DEFAULT_BRAINS = [brainSeekDestroy, brainCamper, brainDodger, brainRusher];