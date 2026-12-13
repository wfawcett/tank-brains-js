import * as THREE from 'three';
import { height } from './env.js';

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
function makeTank(color){
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color, roughness: 0.9, map: camoTex() });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  add(new THREE.BoxGeometry(15, 6, 26), body, 0, 7.5, 0);
  add(new THREE.BoxGeometry(13, 3.4, 6), body, 0, 6.4, 14);
  add(new THREE.CylinderGeometry(6.2, 7.4, 5.4, 10), body, 0, 13, -1);
  add(new THREE.CylinderGeometry(2.2, 2.2, 1.2, 8), body, 0, 16.1, -1);
  const bar = add(new THREE.CylinderGeometry(0.8, 1, 17, 8), trackMat, 0, 13, 10);
  bar.rotation.x = Math.PI/2;
  add(new THREE.BoxGeometry(2.4, 2.4, 3.4), trackMat, 0, 13, 18);
  add(new THREE.CylinderGeometry(0.18, 0.18, 9, 4), trackMat, -4, 19, -6);
  for (const s of [-1, 1]){
    add(new THREE.BoxGeometry(4.6, 6.4, 29), trackMat, s*8.6, 4.2, 0);
    add(new THREE.BoxGeometry(5.4, 1.4, 29), body, s*8.6, 8, 0);
    for (let k=0;k<6;k++) add(new THREE.BoxGeometry(5, 1.8, 3.2), trackMat, s*8.6, 1.6, -12 + k*4.8);
  }
  g.traverse(o => { if (o.isMesh){ o.castShadow = o.receiveShadow = true; } });
  return g;
}
function dustTex(){
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(64,64,6,64,64,62);
  gr.addColorStop(0, 'rgba(216,198,160,0.8)'); gr.addColorStop(1, 'rgba(216,198,160,0)');
  g.fillStyle = gr; g.fillRect(0,0,128,128);
  return new THREE.CanvasTexture(cv);
}
export function setupTanks(scene){
  const defs = [
    [0xc0392b, '#d04030', -220, -160, false],
    [0x2e6da4, '#3a76c0', 250, -110, false],
    [0xd4a018, '#d8a818', -90, 260, true],
    [0x3f7d3a, '#46843c', 210, 210, true],
  ];
  const list = defs.map(([col, css, x, z, move]) => {
    const mesh = makeTank(col);
    mesh.scale.setScalar(1.45);
    mesh.position.set(x, height(x, z), z);
    mesh.rotation.y = Math.atan2(-x, -z);
    scene.add(mesh);
    return { mesh, css, move, ox: x, oz: z, ang: Math.random()*6, dustT: 0 };
  });
  const tex = dustTex();
  const pool = [];
  for (let i=0;i<70;i++){
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
    s.visible = false; scene.add(s);
    pool.push({ s, life: 0 });
  }
  function update(dt){
    for (const t of list){
      if (t.move){
        t.ang += dt*0.3;
        const px = t.ox + Math.cos(t.ang)*70, pz = t.oz + Math.sin(t.ang)*70;
        t.mesh.rotation.y = -t.ang;
        t.mesh.position.set(px, height(px, pz), pz);
        t.dustT -= dt;
        if (t.dustT <= 0){
          t.dustT = 0.09;
          const fx = Math.sin(-t.ang), fz = Math.cos(-t.ang);
          const p = pool.find(q => q.life <= 0);
          if (p){
            p.life = 1.1; p.s.visible = true;
            p.s.position.set(px - fx*14 + (Math.random()-0.5)*6, height(px, pz) + 3, pz - fz*14 + (Math.random()-0.5)*6);
          }
        }
      }
    }
    for (const p of pool){
      if (p.life > 0){
        p.life -= dt;
        const k = 1 - p.life/1.1;
        p.s.material.opacity = 0.4*(1 - k);
        p.s.scale.setScalar(8 + k*16);
        p.s.position.y += dt*6;
        if (p.life <= 0) p.s.visible = false;
      }
    }
  }
  return { list, update };
}