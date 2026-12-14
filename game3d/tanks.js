import * as THREE from 'three';

const trackMat = new THREE.MeshStandardMaterial({ color: 0x2b2723, roughness: 1 });
let _camo;
function camoTex(){
  if (_camo) return _camo;
  // grayscale camo so material.color tints it per team
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = '#e8e8e8'; g.fillRect(0,0,256,256);
  const blobs = ['#a8a8a8','#c4c4c4','#8f8f8f','#d6d6d6'];
  for (let i=0;i<40;i++){
    g.fillStyle = blobs[i%4]; g.globalAlpha = 0.5;
    const bx = Math.random()*256, by = Math.random()*256;
    const rx = 10+Math.random()*30, ry = 8+Math.random()*20, rot = Math.random()*3.14;
    for (const ox of [-256,0,256]) for (const oy of [-256,0,256]){
      g.beginPath(); g.ellipse(bx+ox, by+oy, rx, ry, rot, 0, 7); g.fill();
    }
  }
  g.globalAlpha = 0.35; g.strokeStyle = '#7a7a7a'; g.lineWidth = 1.4;
  for (let i=0;i<7;i++){                     // panel lines
    const v = Math.random()*256;
    g.beginPath(); g.moveTo(0,v); g.lineTo(256,v); g.stroke();
    const h = Math.random()*256;
    g.beginPath(); g.moveTo(h,0); g.lineTo(h,256); g.stroke();
  }
  g.globalAlpha = 0.18;                      // wear speckle
  for (let i=0;i<1500;i++){
    g.fillStyle = Math.random()<0.5 ? '#6a6a6a' : '#ffffff';
    g.fillRect(Math.random()*256, Math.random()*256, 1.2, 1.2);
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2,2);
  t.colorSpace = THREE.SRGBColorSpace;
  _camo = t;
  return t;
}

// Tank faces +z at rotation.y = 0. Sim headings use dir = (cos h, sin h) on (x, z),
// so hull rotation.y = atan2(cos h, sin h)... we instead set rotation.y = Math.atan2(dirX, dirZ).
export function makeTank(color){
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color, roughness: 0.9, map: camoTex() });
  const add = (geo, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    (parent || g).add(m);
    return m;
  };
  // hull
  add(new THREE.BoxGeometry(15, 6, 26), body, 0, 7.5, 0);
  add(new THREE.BoxGeometry(13, 3.4, 6), body, 0, 6.4, 14);
  add(new THREE.CylinderGeometry(0.18, 0.18, 9, 4), trackMat, -4, 19, -6);
  for (const s of [-1, 1]){
    add(new THREE.BoxGeometry(4.6, 6.4, 29), trackMat, s*8.6, 4.2, 0);
    add(new THREE.BoxGeometry(5.4, 1.4, 29), body, s*8.6, 8, 0);
    for (let k=0;k<6;k++) add(new THREE.BoxGeometry(5, 1.8, 3.2), trackMat, s*8.6, 1.6, -12 + k*4.8);
  }
  // turret (aims independently)
  const turret = new THREE.Group();
  turret.position.set(0, 13, -1);
  g.add(turret);
  add(new THREE.CylinderGeometry(6.2, 7.4, 5.4, 10), body, 0, 0, 0, turret);
  add(new THREE.CylinderGeometry(2.2, 2.2, 1.2, 8), body, 0, 3.1, 0, turret);
  const bar = add(new THREE.CylinderGeometry(0.8, 1, 17, 8), trackMat, 0, 0, 11, turret);
  bar.rotation.x = Math.PI/2;
  add(new THREE.BoxGeometry(2.4, 2.4, 3.4), trackMat, 0, 0, 19, turret);
  g.traverse(o => { if (o.isMesh){ o.castShadow = o.receiveShadow = true; } });
  // dusk flashlight: cone matches the sim's vision (sim.js FOV / RADAR_RANGE),
  // so whatever the light touches is exactly what the tank can sense
  const spot = new THREE.SpotLight(0xffeecb, 4200, 480, 0.5, 0.42, 1.5);
  spot.position.set(0, 4, 3);
  const spotTgt = new THREE.Object3D();
  spotTgt.position.set(0, -8, 240);            // aims slightly down the barrel line
  turret.add(spot, spotTgt);
  spot.target = spotTgt;
  // faint team-colored halo so the tank itself is never fully invisible
  const halo = new THREE.PointLight(color, 300, 170, 2);
  halo.position.set(0, 20, 0);
  g.add(halo);
  return { group: g, turret, spot, halo };
}

// sim heading h (dir = cos h, sin h on x,z) -> mesh rotation.y
export function headingToRotY(h){
  return Math.atan2(Math.cos(h), Math.sin(h));
}