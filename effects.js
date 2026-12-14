import * as THREE from 'three';
import { height } from './env.js';

function softTex(inner, outer){
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(64,64,4,64,64,62);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0,0,128,128);
  return new THREE.CanvasTexture(cv);
}

function pool(scene, tex, n, blending){
  const arr = [];
  for (let i = 0; i < n; i++){
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, transparent: true, depthWrite: false, opacity: 0,
      blending: blending || THREE.NormalBlending,
    }));
    s.visible = false; scene.add(s);
    arr.push({ s, life: 0, ttl: 1, vx: 0, vy: 0, vz: 0, grow: 0, grav: 0, kind: '' });
  }
  return arr;
}
const free = p => p.find(q => q.life <= 0);

export function buildEffects(scene){
  const flashTex = softTex('rgba(255,236,170,0.95)', 'rgba(255,140,40,0)');
  const dustTex  = softTex('rgba(216,198,160,0.8)', 'rgba(216,198,160,0)');
  const smokeTex = softTex('rgba(70,66,60,0.7)', 'rgba(70,66,60,0)');
  const ringTex  = softTex('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)');
  const flash = pool(scene, flashTex, 90, THREE.AdditiveBlending);
  const dust  = pool(scene, dustTex, 120);
  const smoke = pool(scene, smokeTex, 140);
  const ring  = pool(scene, ringTex, 12, THREE.AdditiveBlending);

  // shell meshes + tracers
  const shellGeo = new THREE.SphereGeometry(2.6, 8, 6);
  const shellMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  const shells = new Map();   // shell index -> not stable; use array parallel to st.shells
  let shellMeshes = [];
  const tracerMat = new THREE.LineBasicMaterial({ color: 0xffc36a, transparent: true, opacity: 0.65 });

  // scorch decals
  const scorchGeo = new THREE.CircleGeometry(1, 20);
  scorchGeo.rotateX(-Math.PI/2);
  const scorchMat = new THREE.MeshBasicMaterial({ color: 0x2a241c, transparent: true, opacity: 0.55, depthWrite: false });
  const scorches = [];

  // dusk: gunfire and explosions briefly light the whole area
  const boomLight = new THREE.PointLight(0xff9a3c, 0, 950, 1.7);
  const muzzleLight = new THREE.PointLight(0xffd98a, 0, 420, 1.7);
  scene.add(boomLight, muzzleLight);

  // wreck emitters: tank -> smoke timer
  const wreckSmoke = new Map();

  function spawn(p, x, y, z, vx, vy, vz, ttl, scale, grow, grav, kind){
    const q = free(p); if (!q) return;
    q.life = q.ttl = ttl; q.vx = vx; q.vy = vy; q.vz = vz;
    q.grow = grow || 0; q.grav = grav || 0; q.kind = kind || '';
    q.s.visible = true;
    q.s.position.set(x, y, z);
    q.s.scale.setScalar(scale);
    q.s.material.opacity = 1;
    q.s.material.rotation = Math.random()*6;
  }

  function explode(x, y, z, scale){
    boomLight.position.set(x, height(x, z) + 26, z);
    boomLight.intensity = Math.max(boomLight.intensity, 30000*scale);
    const n = Math.round(10*scale);
    for (let i = 0; i < n; i++){
      const a = Math.random()*Math.PI*2, sp = 40 + Math.random()*160*scale;
      spawn(flash, x, y + 4, z, Math.cos(a)*sp, 60 + Math.random()*120, Math.sin(a)*sp,
        0.35 + Math.random()*0.4, 10 + Math.random()*14*scale, 0, 300, 'flash');
    }
    for (let i = 0; i < Math.round(6*scale); i++){
      const a = Math.random()*Math.PI*2, sp = 20 + Math.random()*70;
      spawn(dust, x, y + 3, z, Math.cos(a)*sp, 30 + Math.random()*60, Math.sin(a)*sp,
        0.8 + Math.random()*0.6, 12 + Math.random()*10, 14, -20, 'dust');
    }
    // scorch decal
    const m = new THREE.Mesh(scorchGeo, scorchMat.clone());
    const r = (15 + Math.random()*9)*scale;
    m.scale.setScalar(r);
    m.position.set(x, height(x, z) + 0.6, z);
    m.renderOrder = 1;
    scene.add(m); scorches.push(m);
    if (scorches.length > 40){ const old = scorches.shift(); scene.remove(old); old.material.dispose(); }
  }

  function updateParticles(p, dt){
    for (const q of p){
      if (q.life <= 0) continue;
      q.life -= dt;
      if (q.life <= 0){ q.s.visible = false; continue; }
      const k = q.life / q.ttl;
      q.vy -= q.grav*dt;
      if (q.kind === 'flash') q.vy -= 500*dt*0;  // flashes float
      q.s.position.x += q.vx*dt;
      q.s.position.y += q.vy*dt;
      q.s.position.z += q.vz*dt;
      if (q.grow) q.s.scale.addScalar(q.grow*dt);
      q.s.material.opacity = Math.min(1, k*1.6);
    }
  }

  const fx = {
    reset(){
      boomLight.intensity = muzzleLight.intensity = 0;
      for (const p of [flash, dust, smoke, ring]) for (const q of p){ q.life = 0; q.s.visible = false; }
      for (const m of scorches){ scene.remove(m); m.material.dispose(); }
      scorches.length = 0;
      wreckSmoke.clear();
      while (shellMeshes.length){
        const m = shellMeshes.pop();
        scene.remove(m.mesh); scene.remove(m.tracer);
        m.tracer.geometry.dispose();
      }
    },
    onFire(x, z, heading, tank){
      const y = height(x, z) + 19;
      const mx = x + Math.cos(heading)*4, mz = z + Math.sin(heading)*4;
      muzzleLight.position.set(mx, y, mz);
      muzzleLight.intensity = 6500;
      spawn(flash, mx, y, mz, 0, 0, 0, 0.12, 16, 0, 0, 'flash');
      for (let i = 0; i < 3; i++)
        spawn(dust, mx, y - 6, mz, (Math.random()-0.5)*30, 10 + Math.random()*20, (Math.random()-0.5)*30,
          0.5 + Math.random()*0.3, 6, 10, 0, 'dust');
    },
    onExplode(x, z, scale){
      explode(x, height(x, z), z, scale);
    },
    onKill(t, killer){
      explode(t.x, height(t.x, t.z), t.z, 1.6);
      const q = free(ring);
      if (q){
        q.life = q.ttl = 0.3; q.grow = 280; q.vx = q.vy = q.vz = 0;
        q.s.visible = true; q.s.position.set(t.x, height(t.x, t.z) + 12, t.z);
        q.s.scale.setScalar(8); q.s.material.opacity = 1;
      }
      // debris chunks (dark sprites)
      for (let i = 0; i < 24; i++){
        const a = Math.random()*Math.PI*2, sp = 80 + Math.random()*260;
        spawn(dust, t.x, height(t.x, t.z) + 8, t.z, Math.cos(a)*sp, 100 + Math.random()*240, Math.sin(a)*sp,
          0.6 + Math.random()*0.5, 5 + Math.random()*5, 0, 500, 'debris');
      }
      wreckSmoke.set(t, 0);
    },
    syncShells(st){
      // remove meshes for gone shells
      while (shellMeshes.length > st.shells.length){
        const m = shellMeshes.pop();
        scene.remove(m.mesh); scene.remove(m.tracer);
        m.tracer.geometry.dispose();
      }
      for (let i = 0; i < st.shells.length; i++){
        const sh = st.shells[i];
        let e = shellMeshes[i];
        if (!e){
          const mesh = new THREE.Mesh(shellGeo, shellMat);
          const tg = new THREE.BufferGeometry();
          tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3));
          const tracer = new THREE.Line(tg, tracerMat);
          scene.add(mesh, tracer);
          e = shellMeshes[i] = { mesh, tracer };
        }
        const y = height(sh.x, sh.z) + 17;
        e.mesh.position.set(sh.x, y, sh.z);
        const pos = e.tracer.geometry.attributes.position;
        const pts = sh.trail.concat([{ x: sh.x, z: sh.z }]);
        for (let k = 0; k < 6; k++){
          const p = pts[Math.max(0, pts.length - 6 + k)] || pts[0];
          pos.setXYZ(k, p.x, height(p.x, p.z) + 17, p.z);
        }
        pos.needsUpdate = true;
        e.tracer.geometry.setDrawRange(0, Math.min(6, pts.length));
      }
    },
    update(dt, st){
      boomLight.intensity *= Math.exp(-7*dt);
      muzzleLight.intensity *= Math.exp(-16*dt);
      if (boomLight.intensity < 20) boomLight.intensity = 0;
      if (muzzleLight.intensity < 20) muzzleLight.intensity = 0;
      updateParticles(flash, dt);
      updateParticles(dust, dt);
      updateParticles(smoke, dt);
      updateParticles(ring, dt);
      // wreck smoke
      for (const [t, timer] of wreckSmoke){
        if (!t.mesh || !t.mesh.visible) continue;
        const nt = timer - dt;
        if (nt <= 0){
          wreckSmoke.set(t, 0.3);
          const wx = t.mesh.position.x, wz = t.mesh.position.z;
          spawn(smoke, wx + (Math.random()-0.5)*8, height(wx, wz) + 14, wz + (Math.random()-0.5)*8,
            (Math.random()-0.5)*8, 22 + Math.random()*14, (Math.random()-0.5)*8,
            1.6 + Math.random()*0.8, 10, 9, 0, 'smoke');
        } else wreckSmoke.set(t, nt);
      }
      fx.syncShells(st);
    },
  };
  return fx;
}