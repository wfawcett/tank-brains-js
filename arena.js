import * as THREE from 'three';
import { height } from './env.js';

export const ARENA = 1400, HALF = 700;
// The decorative boulder ring (props.js) starts at r≈660; treat it as a solid
// circular wall for tank centers at RING_R so tanks can't drive through it.
export const RING_R = 640;

export function mulberry32(a){
  return function(){
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Spawns: n-gon around the arena center (first tank at the top), so 2–5
// tanks all get fair, symmetric starting positions. World coords, origin-centered.
const SPAWN_R = 520;
export function spawnWorld(i, n = 4){
  const a = -Math.PI/2 + (i / n) * Math.PI * 2;
  return { x: Math.cos(a) * SPAWN_R, z: Math.sin(a) * SPAWN_R };
}
export function spawnList(n){
  return Array.from({ length: n }, (_, i) => spawnWorld(i, n));
}

const OBSTACLE_COUNT = 14;

// Deterministic obstacle layout: trees and rocks only (crates removed).
export function genObstacles(seed, spawns){
  const rnd = mulberry32(seed);
  const sp = spawns || spawnList(4);
  const obs = [];
  let attempts = 0;
  while (obs.length < OBSTACLE_COUNT && attempts < 800){
    attempts++;
    const roll = rnd();
    const type = roll < 0.45 ? 'tree' : 'rock';
    const r = type === 'tree' ? 26 + rnd()*14 : 30 + rnd()*26;
    const x = 90 + rnd()*(ARENA - 180) - HALF;
    const z = 90 + rnd()*(ARENA - 180) - HALF;
    if (Math.hypot(x, z) > 555) continue;          // keep obstacles inside the boulder ring
    if (sp.some(p => Math.hypot(x - p.x, z - p.z) < 200)) continue;
    if (obs.some(o => Math.hypot(x - o.x, z - o.z) < o.r + r + 75)) continue;
    obs.push({ type, r, x, z });
  }
  return obs;
}

let _boulderTex, _boulderNor, _rockMat, _crateMat, _trunkMat, _frondMat, _frondGeo;
function mats(){
  if (_rockMat) return;
  _boulderTex = new THREE.TextureLoader().load('assets/rock_boulder_cracked_diff.jpg');
  _boulderTex.wrapS = _boulderTex.wrapT = THREE.RepeatWrapping;
  _boulderTex.colorSpace = THREE.SRGBColorSpace; _boulderTex.anisotropy = 8;
  _boulderNor = new THREE.TextureLoader().load('assets/rock_boulder_cracked_nor.jpg');
  _boulderNor.wrapS = _boulderNor.wrapT = THREE.RepeatWrapping; _boulderNor.anisotropy = 8;
  _rockMat = new THREE.MeshStandardMaterial({
    color: 0xd8d2c6, roughness: 1, flatShading: true,
    map: _boulderTex, normalMap: _boulderNor, normalScale: new THREE.Vector2(0.9, 0.9),
  });
  _trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5c3a, roughness: 1 });
  _frondMat = new THREE.MeshStandardMaterial({ color: 0x6a8a4a, roughness: 1, side: THREE.DoubleSide });
  _frondGeo = new THREE.PlaneGeometry(26, 9, 6, 1);
  _frondGeo.rotateX(-Math.PI/2);
  const fp = _frondGeo.attributes.position;
  for (let i = 0; i < fp.count; i++){
    const t = (fp.getX(i) + 13) / 26;
    fp.setZ(i, fp.getZ(i) * (1 - t*0.7));
  }
  _frondGeo.translate(13, 0, 0);
}

function makePalm(r){
  const p = new THREE.Group();
  const h = 44 + (r - 26) * 1.2;
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(2, 3.2, h, 6), _trunkMat);
  tr.position.y = h/2; p.add(tr);
  for (let f = 0; f < 7; f++){
    const fr = new THREE.Mesh(_frondGeo, _frondMat);
    fr.position.y = h;
    fr.rotation.order = 'YZX';
    fr.rotation.y = f/7*Math.PI*2;
    fr.rotation.z = 0.18 + Math.random()*0.22;
    p.add(fr);
  }
  p.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return p;
}

export function buildObstacles(scene, obstacles){
  mats();
  const group = new THREE.Group();
  for (const o of obstacles){
    let m;
    if (o.type === 'rock'){
      m = new THREE.Mesh(new THREE.DodecahedronGeometry(o.r, 0), _rockMat);
      m.position.set(o.x, height(o.x, o.z) + o.r*0.35, o.z);
      m.scale.set(1.15, 0.75, 1);
      m.rotation.y = Math.random()*3;
    } else {
      m = makePalm(o.r);
      m.position.set(o.x, height(o.x, o.z), o.z);
    }
    if (m.traverse) m.traverse(c => { if (c.isMesh){ c.castShadow = true; c.receiveShadow = true; } });
    group.add(m);
  }
  scene.add(group);
  return group;
}