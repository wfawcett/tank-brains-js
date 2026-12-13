import * as THREE from 'three';
import { height } from './env.js';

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
  const scatter = (geo, mat, n, r0, r1, s0, s1, yOff) => {
    for (let i = 0; i < n; i++){
      const a = rnd(0, Math.PI*2), r = rnd(r0, r1);
      const x = Math.cos(a)*r, z = Math.sin(a)*r;
      const m = new THREE.Mesh(geo, mat);
      const s = rnd(s0, s1);
      m.position.set(x, height(x, z) + s*yOff, z);
      m.scale.set(s*rnd(0.8, 1.5), s*rnd(0.45, 0.9), s*rnd(0.8, 1.5));
      m.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3));
      m.castShadow = true;
      scene.add(m);
    }
  };
  scatter(rockGeo, rockMat, 130, 660, 770, 18, 46, 0.15);   // ridge ring
  scatter(rockGeo, rockMat, 14, 120, 520, 8, 20, 0.2);     // arena boulders
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 1 });
  for (let i = 0; i < 9; i++){
    const x = rnd(-480, 480), z = rnd(-480, 480);
    if (Math.hypot(x, z) < 140) continue;
    const m = new THREE.Mesh(new THREE.BoxGeometry(15, 15, 15), crateMat);
    m.position.set(x, height(x, z) + 7.5, z);
    m.rotation.y = rnd(0, 3);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5c3a, roughness: 1 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x6a8a4a, roughness: 1, side: THREE.DoubleSide });
  const frondGeo = new THREE.PlaneGeometry(26, 9, 6, 1);
  {
    frondGeo.rotateX(-Math.PI/2);
    const fp = frondGeo.attributes.position;
    for (let i = 0; i < fp.count; i++){
      const t = (fp.getX(i) + 13) / 26;             // 0 at base, 1 at tip
      fp.setZ(i, fp.getZ(i) * (1 - t*0.7));         // taper toward the tip
    }
    frondGeo.translate(13, 0, 0);
  }
  for (let i = 0; i < 5; i++){
    const a = i/5*Math.PI*2 + 0.7;
    const x = Math.cos(a)*rnd(430, 560), z = Math.sin(a)*rnd(430, 560);
    const p = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(2, 3.2, 44, 6), trunkMat);
    tr.position.y = 22; p.add(tr);
    for (let f = 0; f < 7; f++){
      const fr = new THREE.Mesh(frondGeo, frondMat);
      fr.position.y = 44;
      fr.rotation.order = 'YZX';
      fr.rotation.y = f/7*Math.PI*2;
      fr.rotation.z = 0.18 + Math.random()*0.22;
      p.add(fr);
    }
    p.position.set(x, height(x, z), z);
    p.traverse(o => { if (o.isMesh) o.castShadow = true; });
    scene.add(p);
  }
}