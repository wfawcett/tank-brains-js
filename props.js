import * as THREE from 'three';
import { height } from './env.js';

// Decorative scatter only — gameplay obstacles live in arena.js.
export function buildProps(scene){
  const rnd = (a, b) => a + Math.random()*(b - a);
  const boulderTex = new THREE.TextureLoader().load('assets/rock_boulder_cracked_diff.jpg');
  boulderTex.wrapS = boulderTex.wrapT = THREE.RepeatWrapping;
  boulderTex.colorSpace = THREE.SRGBColorSpace; boulderTex.anisotropy = 8;
  const boulderNor = new THREE.TextureLoader().load('assets/rock_boulder_cracked_nor.jpg');
  boulderNor.wrapS = boulderNor.wrapT = THREE.RepeatWrapping; boulderNor.anisotropy = 8;
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xd8d2c6, roughness: 1, flatShading: true,
    map: boulderTex, normalMap: boulderNor, normalScale: new THREE.Vector2(0.9, 0.9),
  });
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  for (let i = 0; i < 130; i++){
    const a = rnd(0, Math.PI*2), r = rnd(660, 770);
    const x = Math.cos(a)*r, z = Math.sin(a)*r;
    const m = new THREE.Mesh(rockGeo, rockMat);
    const s = rnd(18, 46);
    m.position.set(x, height(x, z) + s*0.15, z);
    m.scale.set(s*rnd(0.8, 1.5), s*rnd(0.45, 0.9), s*rnd(0.8, 1.5));
    m.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3));
    m.castShadow = true;
    scene.add(m);
  }
}