import * as THREE from 'three';

function hash2(ix, iz){
  let h = ix*374761393 + iz*668265263;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
function n2(x, z){
  const ix = Math.floor(x), iz = Math.floor(z), fx = x-ix, fz = z-iz;
  const ux = fx*fx*(3-2*fx), uz = fz*fz*(3-2*fz);
  const a = hash2(ix,iz), b = hash2(ix+1,iz), c = hash2(ix,iz+1), d = hash2(ix+1,iz+1);
  return a + (b-a)*ux + (c-a)*uz + (a-b-c+d)*ux*uz;
}
export function height(x, z){
  const dunes = (n2(x*0.0035+9, z*0.0035+4)-0.5)*46 + (n2(x*0.012, z*0.012)-0.5)*8;
  const m = Math.max(Math.abs(x), Math.abs(z));
  const flat = THREE.MathUtils.clamp((m-430)/240, 0.12, 1);
  const rim = Math.exp(-Math.pow((m-660)/110, 2))*30;
  return dunes*flat + rim;
}
function sandTexture(){
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024;
  const g = cv.getContext('2d');
  g.fillStyle = '#b3ad80'; g.fillRect(0,0,1024,1024);
  const cols = ['#a89a62','#cfc494','#9c9460','#93996b','#7f8a5e','#d8d0a2','#82805a','#6f7d52'];
  for (let i=0;i<680;i++){
    g.fillStyle = cols[i%8]; g.globalAlpha = 0.1 + Math.random()*0.12;
    const bx = Math.random()*1024, by = Math.random()*1024;
    const erx = 20+Math.random()*90, ery = 14+Math.random()*60, rot = Math.random()*3.14;
    for (const ox of [-1024, 0, 1024]) for (const oy of [-1024, 0, 1024]){   // wrap-aware, tileable
      g.beginPath(); g.ellipse(bx+ox, by+oy, erx, ery, rot, 0, 7); g.fill();
    }
  }
  g.globalAlpha = 0.1;
  for (let i=0;i<8000;i++){
    g.fillStyle = Math.random()<0.5 ? '#7e7a52' : '#e2dcc0';
    g.fillRect(Math.random()*1024, Math.random()*1024, 1.4, 1.4);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(18,18);
  t.colorSpace = THREE.SRGBColorSpace;
  // composite real sand grain over the painted mottle once the image loads
  new THREE.TextureLoader().load('assets/sand_02_diff.jpg', tex => {
    g.globalAlpha = 0.55;
    g.drawImage(tex.image, 0, 0, 1024, 1024);
    g.globalAlpha = 1;
    t.needsUpdate = true;
  });
  return t;
}
function puffTex(){
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  for (let i=0;i<9;i++){
    const x = 60+Math.random()*136, y = 90+Math.random()*80, r = 34+Math.random()*46;
    const gr = g.createRadialGradient(x,y,4,x,y,r);
    gr.addColorStop(0, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x,y,r,0,7); g.fill();
  }
  return new THREE.CanvasTexture(cv);
}
function softTex(inner, outer){
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(64,64,4,64,64,62);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0,0,128,128);
  return new THREE.CanvasTexture(cv);
}
function loadTex(name, rx, ry, srgb){
  const t = new THREE.TextureLoader().load('assets/' + name);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function mountainGeo(r, h, seed){
  const g = new THREE.CylinderGeometry(r*0.1, r, h, 14, 7);
  const p = g.attributes.position, cols = new Float32Array(p.count*3);
  const rock = new THREE.Color(0x77674b), snow = new THREE.Color(0xf5f7f8), haze = new THREE.Color(0xcfc4ab);
  const rock2 = new THREE.Color(0x5a4c36), rock3 = new THREE.Color(0x7d7a5e);
  for (let i=0;i<p.count;i++){
    const x0 = p.getX(i), z0 = p.getZ(i);
    const t = (p.getY(i) + h/2) / h;
    const ang = Math.atan2(z0, x0);
    let x = x0, z = z0;
    if (t > 0.15){
      const gully = Math.abs(n2(ang*5.5 + seed, t*2.5)-0.5);
      const lobe = 1 + (n2(ang*2.2 + seed, t*1.6 + seed)-0.5)*0.45 - gully*0.3;
      const w = lobe*(0.92 + n2(x0*0.011 + seed, z0*0.011)*0.22);
      x *= w; z *= w;
    }
    p.setX(i, x); p.setZ(i, z);
    p.setY(i, p.getY(i) + (n2(x0*0.035 + seed*2.7, z0*0.035)-0.5)*h*0.1*(1-t*0.5));
    if (t > 0.85 && x*x + z*z > 1){
      const cw = 0.8 + n2(ang*3 + seed, t*3)*0.45;
      p.setX(i, x*cw); p.setZ(i, z*cw);
      if (t > 0.93) p.setY(i, p.getY(i) + (n2(ang*2.5 + seed, 9.1)-0.35)*h*0.16);
    } else if (t > 0.93){
      p.setY(i, p.getY(i) - h*0.06);
    }
    const t2 = THREE.MathUtils.clamp((p.getY(i) + h/2)/h, 0, 1);
    const j = hash2(Math.round(x0*0.1)+seed, Math.round(z0*0.1))*0.06;
    const sh = 0.74 + hash2(Math.round(x0*0.13)+seed+5, Math.round(z0*0.13))*0.42;
    const pn = n2(x0*0.004 + seed*1.7, z0*0.004);
    const pt = n2(x0*0.013 + seed, z0*0.013);
    const base = rock.clone().lerp(rock2, THREE.MathUtils.smoothstep(pn, 0.35, 0.75)).lerp(rock3, THREE.MathUtils.smoothstep(pt, 0.55, 0.9)*0.7);
    const streak = Math.max(0, n2(Math.cos(ang)*3 + seed, Math.sin(ang)*3 + 4.2) - 0.72);
    const sf = THREE.MathUtils.smoothstep(t2 + j - streak, 0.78, 0.9);
    const band = 0.92 + 0.08*Math.sin(t2*24 + pn*5);
    // >1 boost so snow stays white once multiplied by the cliff texture map
    const c = base.lerp(snow, sf).lerp(haze, 0.04).multiplyScalar(sh*band*(1 + sf*1.6));
    cols[i*3] = c.r; cols[i*3+1] = c.g; cols[i*3+2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g;
}
export function buildEnv(scene, camera){
  camera.updateMatrixWorld();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, fog: false, depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(0x141a3d) }, bot: { value: new THREE.Color(0xd5763c) },
      uTime: { value: 0 },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `
      varying vec3 vP;
      uniform vec3 top; uniform vec3 bot; uniform float uTime;
      float h1(float n){ return fract(sin(n)*43758.5453123); }
      float nse(vec2 p){
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.0-2.0*f);
        float a = h1(dot(i, vec2(127.1, 311.7)));
        float b = h1(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)));
        float c = h1(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)));
        float d = h1(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7)));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p){
        float v = 0.0, amp = 0.55;
        for (int k = 0; k < 3; k++){ v += amp*nse(p); p = p*2.13 + 17.0; amp *= 0.5; }
        return v;
      }
      void main(){
        vec3 dir = normalize(vP);
        float el = dir.y;
        // dusk is a thin band hugging the horizon (~10% of the sky);
        // everything above it is night, which the aurora owns. The band
        // dips below the mountain silhouettes so it glows between peaks.
        float dusk = 1.0 - smoothstep(-0.06, 0.0, el);
        vec3 c = mix(top, bot, dusk * dusk);
        // aurora borealis: shimmering curtains hanging in the night sky,
        // reaching down toward the dusk band
        float band = smoothstep(-0.06, 0.03, el) * (1.0 - smoothstep(0.26, 0.38, el));
        if (band > 0.003){
          float tt = uTime * 0.06;
          float az = atan(dir.z, dir.x);
          vec2 cir = vec2(cos(az), sin(az)) * 2.6;    // circle coords: seamless all the way around
          float curtain = fbm(cir + vec2(tt, el*2.2 - tt*0.7));
          curtain = pow(max(curtain, 0.0), 2.4);
          float rays = nse(cir*3.4 + vec2(tt*2.2 + curtain*2.5, el*3.0));
          rays = pow(rays, 3.0);
          float a = band * (curtain*0.8 + rays*1.1);
          vec3 lo = vec3(0.18, 0.95, 0.50);           // green base
          vec3 hi = vec3(0.50, 0.28, 0.90);           // violet tops
          c += mix(lo, hi, smoothstep(0.08, 0.30, el)) * a * 0.55;
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4200, 24, 12), skyMat);
  scene.add(sky);
  // low sun already set — just a bruised afterglow on the horizon
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: softTex('rgba(255,178,106,0.9)', 'rgba(255,128,58,0)'),
    fog: false, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.position.set(-2730, 130, -1670); glow.scale.setScalar(380);
  scene.add(glow);
  const clouds = [];
  const ctex = puffTex();
  for (let i=0;i<7;i++){
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctex, fog: false, depthWrite: false,
      color: 0x574f6e, opacity: 0.3 + Math.random()*0.22 }));
    // unproject into the visible sky band so clouds always frame the shot
    const v = new THREE.Vector3((Math.random()-0.5)*1.7, 0.72+Math.random()*0.26, 0.5).unproject(camera);
    v.sub(camera.position).normalize();
    s.position.copy(camera.position).addScaledVector(v, 2600);
    s.scale.set(420+Math.random()*420, 260+Math.random()*180, 1);
    clouds.push(s); scene.add(s);
  }
  const geo = new THREE.PlaneGeometry(4200, 4200, 190, 190);
  geo.rotateX(-Math.PI/2);
  const pos = geo.attributes.position;
  for (let i=0;i<pos.count;i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: sandTexture(), roughness: 1 }));
  terrain.receiveShadow = true;
  scene.add(terrain);
  const cliffBase = loadTex('rock_face_diff.jpg', 6, 3, true);
  // unlit silhouettes, tinted toward the dusk sky so they read as distance haze
  const mMatBase = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x59537a, fog: false, toneMapped: false });
  const NC = 22;
  for (let i=0;i<NC;i++){
    const a = i/NC*Math.PI*2 + (Math.random()-0.5)*0.22;
    const r0 = 340 + Math.random()*280;
    const rr = 1550 + Math.random()*900;
    const seed = i*17.31;
    const h = r0*(0.8 + Math.random()*0.35);
    const mt = cliffBase.clone(); mt.needsUpdate = true;
    mt.offset.set(Math.random(), Math.random());
    const mMat = mMatBase.clone(); mMat.map = mt;
    const m = new THREE.Mesh(mountainGeo(r0, h, seed), mMat);
    m.position.set(Math.cos(a)*rr, -30, Math.sin(a)*rr);
    scene.add(m);
    for (let k=0;k<2;k++){
      const side = k ? (Math.random()<0.5 ? -1 : 1) : 1;
      const aa = a + side*(0.08 + Math.random()*0.14);
      const kr = r0*(0.55 + Math.random()*0.4);
      const krr = rr*(0.9 + Math.random()*0.16);
      const kt = cliffBase.clone(); kt.needsUpdate = true;
      kt.offset.set(Math.random(), Math.random());
      const kmMat = mMatBase.clone(); kmMat.map = kt;
      const km = new THREE.Mesh(mountainGeo(kr, kr*(0.75 + Math.random()*0.3), seed+31+k*7.7), kmMat);
      km.position.set(Math.cos(aa)*krr, -30, Math.sin(aa)*krr);
      scene.add(km);
    }
  }
  return { clouds, uTime: skyMat.uniforms.uTime };
}