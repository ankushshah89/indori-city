
// ============================== SKY / LIGHTS / TIME ==============================
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, bot: { value: new THREE.Color(0x4a4a48) }, sunDir: { value: new V3(0, 1, 0) }, sunCol: { value: new THREE.Color(1, .9, .7) }, sunVis: { value: 1 }, moonVis: { value: 0 }, starVis: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p; gl_Position.z = p.w * 0.99999; }',
  fragmentShader: `uniform vec3 top, hor, bot, sunDir, sunCol; uniform float sunVis, moonVis, starVis; varying vec3 vDir;
    float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
    void main(){ vec3 d = normalize(vDir); float h = d.y;
      vec3 c = h > 0.0 ? mix(hor, top, pow(clamp(h,0.0,1.0), 0.5)) : mix(hor, bot, clamp(-h*5.0,0.0,1.0));
      float s = max(dot(d, sunDir), 0.0); c += sunCol * (pow(s, 1400.0) * 30.0 + pow(s, 14.0) * 0.45) * sunVis;
      float m = max(dot(d, -sunDir), 0.0); c += vec3(0.9,0.95,1.0) * (smoothstep(0.99955, 0.9997, m) * 1.6 + pow(m, 60.0) * 0.08) * moonVis;
      if (h > 0.02) { vec3 q = floor(d * 380.0); float st = step(0.9975, hash(q)); c += vec3(st) * starVis * (0.5 + 0.5 * hash(q + 1.7)); }
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
const SHR = LOWQ ? 45 : 65; Object.assign(sun.shadow.camera, { left: -SHR, right: SHR, top: SHR, bottom: -SHR, near: 1, far: 400 });
sun.shadow.mapSize.set(LOWQ ? 1024 : 2048, LOWQ ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04;
scene.add(sun); scene.add(sun.target);
const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x6b5a48, 1.1); scene.add(hemi);
// keyframes: [hour, top, horizon, sunColor, sunI, hemiSky, hemiGround, hemiI, exposure]
const SKYK = [
  [0, 0x02040c, 0x0c1426, 0x8ea2d8, .5, 0x4a5a88, 0x2e2a24, 1.0, 1.15],
  [5, 0x050a1c, 0x1c2440, 0x8ea2d8, .5, 0x4a5a88, 0x2e2a24, 1.0, 1.15],
  [6.2, 0x2c4a7c, 0xf0a072, 0xffa260, 1.3, 0x8a9ac0, 0x5a4636, .8, 1.0],
  [8, 0x3d7fd6, 0xc9e0f4, 0xfff0d8, 2.7, 0xb8d4f4, 0x6b5a48, 1.1, 1.0],
  [12, 0x3277d8, 0xd2e6f6, 0xffffff, 3.1, 0xc4dcf8, 0x6f5e4c, 1.2, 1.0],
  [16, 0x3f80d0, 0xe2dcca, 0xfff2d8, 2.8, 0xbcd4f0, 0x6f5e4c, 1.1, 1.0],
  [17.6, 0x3a5c9c, 0xffb27a, 0xffa860, 2.0, 0xa8b0d0, 0x6a5040, .95, 1.0],
  [18.6, 0x1e2c5c, 0xe0704e, 0xff7040, .9, 0x6a6a96, 0x40302a, .7, 1.05],
  [19.6, 0x060c22, 0x26284a, 0x8ea2d8, .5, 0x4a5a88, 0x2e2a24, 1.0, 1.15],
  [24, 0x02040c, 0x0c1426, 0x8ea2d8, .5, 0x4a5a88, 0x2e2a24, 1.0, 1.15],
];
const WORLD = { hour: 11.5, timeScale: .05, nightK: 0, rainK: 0, rainTarget: 0, wet: 0, weatherMode: 'clear', flash: 0, nextBolt: 5, t: 0, frozen: true, mode: 'day' };
const _c1 = new THREE.Color(), _c2 = new THREE.Color(), GREY = new THREE.Color(0x8a9098), GREYD = new THREE.Color(0x2a2e34);
function lerpKey(h, idx, out){ let a = SKYK[0], b = SKYK[1]; for (let i = 0; i < SKYK.length - 1; i++) if (h >= SKYK[i][0] && h <= SKYK[i + 1][0]){ a = SKYK[i]; b = SKYK[i + 1]; break; }
  const t = (h - a[0]) / ((b[0] - a[0]) || 1); if (idx === 4 || idx === 7 || idx === 8) return lerp(a[idx], b[idx], t);
  _c1.set(a[idx]); _c2.set(b[idx]); return out.copy(_c1).lerp(_c2, t); }
const sunDirV = new V3(), moonDirV = new V3();
function updateWorld(dt, focus){
  const W = WORLD; W.t += dt;
  if (!W.frozen) W.hour = (W.hour + dt * W.timeScale) % 24;
  const h = W.hour;
  // optional weather (clear by default; user toggles Rain in Options / Pause)
  W.rainTarget = W.weatherMode === 'rain' ? .85 : 0;
  W.rainK += clamp(W.rainTarget - W.rainK, -dt * .25, dt * .25);
  W.wet = clamp(W.wet + (W.rainK > .2 ? dt * .08 : -dt * .08), 0, 1);
  // sun position
  const el = Math.sin((h - 6) / 12 * Math.PI), az = (h - 6) / 12 * Math.PI;
  sunDirV.set(Math.cos(az) * .8, el, -.45 + Math.sin(az) * .15).normalize();
  W.nightK = smooth(.14, -.12, el);
  const rk = W.rainK;
  lerpKey(h, 1, skyU.top.value); lerpKey(h, 2, skyU.hor.value);
  skyU.top.value.lerp(W.nightK > .5 ? GREYD : GREY, rk * .75); skyU.hor.value.lerp(W.nightK > .5 ? GREYD : GREY, rk * .65);
  skyU.sunDir.value.copy(sunDirV); lerpKey(h, 3, skyU.sunCol.value);
  skyU.sunVis.value = smooth(-.08, .05, el) * (1 - rk * .9); skyU.moonVis.value = W.nightK * (1 - rk * .9); skyU.starVis.value = W.nightK * (1 - rk);
  sky.position.copy(camera.position);
  // lights
  const lightDir = el > -.05 ? sunDirV : moonDirV.set(-sunDirV.x, Math.max(.35, -sunDirV.y), -sunDirV.z).normalize();
  const d = Math.max(.28, lightDir.y);
  sun.position.set(focus.x + lightDir.x * 150, focus.y + d * 150, focus.z + lightDir.z * 150);
  sun.target.position.set(focus.x, focus.y, focus.z);
  lerpKey(h, 3, sun.color); sun.intensity = lerpKey(h, 4) * (1 - rk * .7);
  lerpKey(h, 5, hemi.color); lerpKey(h, 6, hemi.groundColor); hemi.intensity = lerpKey(h, 7) * (1 - rk * .2) + W.flash * 3;
  renderer.toneMappingExposure = lerpKey(h, 8);
  // fog
  scene.fog.color.copy(skyU.hor.value).lerp(skyU.top.value, .15);
  scene.fog.near = lerp(80, 25, rk) * (1 - W.nightK * .3); scene.fog.far = lerp(LOWQ ? 420 : 520, 200, rk) * (1 - W.nightK * .2);
  // lightning
  W.flash = Math.max(0, W.flash - dt * 4);
  if (rk > .6){ W.nextBolt -= dt; if (W.nextBolt <= 0){ W.nextBolt = rr(7, 18, Math.random); W.flash = 1; setTimeout(() => { if (typeof sfx !== 'undefined') sfx.thunder(); }, 400 + Math.random() * 1200); } }
  // night materials
  const nk = W.nightK;
  for (const m of NIGHT_MATS) m.emissiveIntensity = nk * (m === signMat || m === bbMat ? .85 : 1.0);
  if (GLOWS.mat) GLOWS.mat.opacity = nk * .75;
  if (LAMP_HEADS.mesh) LAMP_HEADS.mesh.material.color.setRGB(lerp(.33, 1.8, nk), lerp(.33, 1.55, nk), lerp(.33, 1.0, nk));
  if (SLIGHTS.mat){ const v = lerp(.35, 1.9, nk) * (.85 + .15 * Math.sin(W.t * 7)); SLIGHTS.mat.color.setRGB(v, v, v); }
  for (const m of VEH_LIGHT_MATS) m.color.setScalar(lerp(.6, 1.7, nk));
  // wet road
  M.asphalt.roughness = lerp(.95, .32, W.wet); M.asphalt.color.setScalar(lerp(1, .62, W.wet)); M.asphalt.metalness = lerp(0, .25, W.wet);
  M.paver.color.setScalar(lerp(1, .75, W.wet));
  // flags
  FLAGS.forEach((f, i) => { f.rotation.y = Math.sin(W.t * 2.4 + i) * .3; f.scale.x = 1 + Math.sin(W.t * 5 + i) * .05; });
  rain.update(camera.position, W.t, rk);
}

// ============================== RAIN ==============================
const rain = (() => {
  const N = LOWQ ? 900 : 2200, pos = new Float32Array(N * 6), end = new Float32Array(N * 2);
  for (let i = 0; i < N; i++){ const x = Math.random() * 70, y = Math.random() * 32, z = Math.random() * 70; pos.set([x, y, z, x, y, z], i * 6); end[i * 2] = 0; end[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('e', new THREE.BufferAttribute(end, 1));
  const u = { cam: { value: new V3() }, time: { value: 0 }, k: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `attribute float e; uniform vec3 cam; uniform float time; varying float vE;
      void main(){ vec3 p = position; float y = mod(p.y - time * 22.0, 32.0); vec3 w; w.x = cam.x + mod(p.x - cam.x + 35.0, 70.0) - 35.0; w.z = cam.z + mod(p.z - cam.z + 35.0, 70.0) - 35.0;
        w.y = cam.y - 10.0 + y + e * 0.9; w.x += e * 0.12; vE = e; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
    fragmentShader: 'uniform float k; varying float vE; void main(){ gl_FragColor = vec4(0.75, 0.8, 0.88, (0.15 + 0.3 * vE) * k); }' });
  const ls = new THREE.LineSegments(g, mat); ls.frustumCulled = false; ls.visible = false; scene.add(ls);
  return { update(cp, t, k){ ls.visible = k > .02; u.cam.value.copy(cp); u.time.value = t; u.k.value = k; } };
})();

// ============================== HEADLIGHTS (player) ==============================
const HEAD = {};
function setupHeadlights(model){
  const sl = new THREE.SpotLight(0xfff0d0, 0, 70, .55, .5, 1.2); sl.position.set(0, .8, 2.0); const tg = new THREE.Object3D(); tg.position.set(0, -.6, 14); model.root.add(sl); model.root.add(tg); sl.target = tg;
  const gm = new THREE.MeshBasicMaterial({ map: glowT, color: 0xfff0c8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(7, 16).rotateX(-Math.PI / 2), gm); gl.position.set(0, .07, 9.5); gl.renderOrder = 2; model.root.add(gl);
  HEAD.spot = sl; HEAD.glow = gm; HEAD.glowMesh = gl;
}
function updateHeadlights(){ const nk = WORLD.nightK; const on = Math.max(nk, WORLD.rainK * .6); const vis = on > .05; if (HEAD.spot){ HEAD.spot.visible = vis; HEAD.spot.intensity = on * 60; HEAD.glow.opacity = on * .45; if (HEAD.glowMesh) HEAD.glowMesh.visible = vis; } }

// ============================== PEDESTRIANS ==============================
const PEDS = [], PED_N = LOWQ ? 60 : 130;
let pedTorso, pedHead, pedLegL, pedLegR, pedArmL, pedArmR, pedShadow;
const CLOTH = [0xe53935, 0xfdd835, 0x43a047, 0x1e88e5, 0xfb8c00, 0x8e24aa, 0xf06292, 0xfafafa, 0x00897b, 0x5e35b1, 0xd81b60, 0x3949ab];
const PANTS = [0x1f2a38, 0x2c3e50, 0x3e352f, 0x4a5568, 0x263238, 0x5d4037, 0x1a237e, 0x37474f];
const SKIN = [0x8d5524, 0xa86b3c, 0xc68642, 0x764522];
function buildPeds(){
  const mat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .76 });
  // sculpted anatomical torso (tapered chest/shoulders + collar + waist/belt) pivoted at hip (y=0.84)
  const chestG = new THREE.CylinderGeometry(.20, .155, .52, 10); chestG.scale(1.12, 1, .62);
  const waistG = new THREE.CylinderGeometry(.16, .17, .10, 10); waistG.scale(1.08, 1, .65);
  const collarG = new THREE.CylinderGeometry(.085, .105, .06, 8); collarG.scale(1.05, 1, .85);
  const torsoG = mergeParts([
    { g: at(chestG, 0, .29, 0), c: 0xffffff },
    { g: at(collarG, 0, .55, 0), c: 0xe6e6e6 },
    { g: at(waistG, 0, .03, 0), c: 0x26262a }
  ]);
  // sculpted head + neck + styled hair + ears + subtle nose & eyes (skin tinted via instanceColor)
  const skullG = new THREE.SphereGeometry(.134, 12, 10); skullG.scale(.92, 1.08, .96);
  const hairG = new THREE.SphereGeometry(.142, 12, 8, 0, Math.PI * 2, 0, Math.PI * .58); hairG.scale(.96, 1.05, 1.0);
  const headG = mergeParts([
    { g: at(new THREE.CylinderGeometry(.056, .066, .11, 8), 0, .04, 0), c: 0xffffff },
    { g: at(skullG, 0, .20, 0), c: 0xffffff },
    { g: at(new THREE.SphereGeometry(.028, 6, 6), .122, .19, .005), c: 0xffffff }, // ear R
    { g: at(new THREE.SphereGeometry(.028, 6, 6), -.122, .19, .005), c: 0xffffff }, // ear L
    { g: at(new THREE.SphereGeometry(.020, 6, 6), 0, .185, .130), c: 0xffffff }, // nose
    { g: at(hairG, 0, .22, -.012), c: 0x1e1611 },
    { g: at(boxG(.030, .020, .024), .046, .21, .122), c: 0x141414 },
    { g: at(boxG(.030, .020, .024), -.046, .21, .122), c: 0x141414 }
  ]);
  // tapered anatomical legs + sculpted rounded shoes with white sole trim pivoted at hip
  const shoeG = new THREE.CapsuleGeometry(.052, .12, 4, 8); shoeG.rotateX(Math.PI / 2);
  const soleG = boxG(.095, .024, .21);
  const legG = mergeParts([
    { g: at(new THREE.CylinderGeometry(.082, .065, .38, 8), 0, -.19, 0), c: 0xffffff },
    { g: at(new THREE.CylinderGeometry(.065, .050, .38, 8), 0, -.56, 0), c: 0xffffff },
    { g: at(shoeG, 0, -.78, .045), c: 0x222428 },
    { g: at(soleG, 0, -.828, .045), c: 0xd8dce0 }
  ]);
  // rounded shoulder + tapered sleeve + forearm + hand pivoted at shoulder
  const armG = mergeParts([
    { g: at(new THREE.SphereGeometry(.066, 8, 6), 0, -.01, 0), c: 0xffffff },
    { g: at(new THREE.CylinderGeometry(.060, .050, .25, 8), 0, -.14, 0), c: 0xffffff },
    { g: at(new THREE.CylinderGeometry(.046, .038, .26, 8), 0, -.39, 0), c: 0xb07546 },
    { g: at(new THREE.SphereGeometry(.042, 6, 6), 0, -.53, .01), c: 0xb07546 }
  ]);
  pedTorso = new THREE.InstancedMesh(torsoG, mat(), PED_N);
  pedHead = new THREE.InstancedMesh(headG, mat(), PED_N);
  pedLegL = new THREE.InstancedMesh(legG, mat(), PED_N);
  pedLegR = new THREE.InstancedMesh(legG, mat(), PED_N);
  pedArmL = new THREE.InstancedMesh(armG, mat(), PED_N);
  pedArmR = new THREE.InstancedMesh(armG, mat(), PED_N);
  pedShadow = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(.95, .95).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: carShadowT, transparent: true, opacity: .48, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
    PED_N
  );
  pedShadow.frustumCulled = false; pedShadow.renderOrder = 1; scene.add(pedShadow);
  const all = [pedTorso, pedHead, pedLegL, pedLegR, pedArmL, pedArmR];
  all.forEach(m => { m.castShadow = !LOWQ; m.frustumCulled = false; scene.add(m); });
  pedTorso.castShadow = true;
  const c = new THREE.Color();
  for (let i = 0; i < PED_N; i++){
    const sh = CLOTH[i % CLOTH.length], pa = PANTS[(i * 3) % PANTS.length], sk = SKIN[i % SKIN.length];
    pedTorso.setColorAt(i, c.set(sh)); pedArmL.setColorAt(i, c.set(sh)); pedArmR.setColorAt(i, c.set(sh));
    pedLegL.setColorAt(i, c.set(pa)); pedLegR.setColorAt(i, c.set(pa));
    pedHead.setColorAt(i, c.set(sk));
    PEDS.push({ ei: 0, sd: 1, u: 0, dir: 1, sp: rr(1.1, 1.7, Math.random), dodge: 0, hop: 0, x: 0, z: 0, y: .15, th: 0, ok: false, ph: Math.random() * 6, hit: 0, phase: 'walk', sev: 0, wrapT: 0, hp: 100, actT: 0, atkCd: 0, atkT: 0, vx: 0, vy: 0, vz: 0, wp: 0, wy: 0, wr: 0, pitch: 0, roll: 0, j: null, sc: rr(.93, 1.07, Math.random) });
  }
}
const _pp = [0, 0, 0];
function pedPos(p){
  const e = EDGES[p.ei], a = NODES[e[0]], b = NODES[e[1]];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
  const pad = 12, span = Math.max(10, L - pad * 2);
  let u = p.u;
  if (u < 0){ u = -u; p.u = u; p.dir = 1; } else if (u > span){ u = span - (u - span); p.u = Math.max(0, u); p.dir = -1; }
  const s = pad + clamp(u, 0, span), off = (RH + 2.1 + p.dodge) * p.sd;
  _pp[0] = a[0] + dx * s + dz * off; _pp[1] = a[1] + dz * s - dx * off; _pp[2] = Math.atan2(dx * p.dir, dz * p.dir);
  return _pp;
}
// spring-damper joint integrator with anatomical limits
function stepJoint(j, kA, kV, target, accel, kS, kD, mn, mx, dt){
  let a = j[kA], v = j[kV];
  v += ((target - a) * kS - v * kD + accel) * dt;
  a += v * dt;
  if (a < mn){ a = mn; v = -v * .25; } else if (a > mx){ a = mx; v = -v * .25; }
  j[kA] = a; j[kV] = v; return a;
}
let pedMsgCd = 0;
const _pedRoot = new THREE.Object3D(), _pedPart = new THREE.Object3D(), _pedMat = new THREE.Matrix4();
function stepPeds(dt, car, playerSpeed, onHit, onPedPunch){
  pedMsgCd -= dt;
  const cfx = car.th !== undefined ? Math.sin(car.th) : 0, cfz = car.th !== undefined ? Math.cos(car.th) : 1, crx = -cfz, crz = cfx;
  const halfL = (car.off ?? 1.25) + (car.r ?? 1.0) + .12, halfW = (car.r ?? 1.0) + .18, maxHitD2 = (halfL + 1.4) ** 2;
  for (let i = 0; i < PED_N; i++){
    const p = PEDS[i];
    if (!p.ok || Math.abs(p.x - car.x) > 200 || Math.abs(p.z - car.z) > 200){
      let ei = Math.floor(Math.random() * EDGES.length);
      for (let tr = 0; tr < 24; tr++){
        const ci = Math.floor(Math.random() * EDGES.length), e = EDGES[ci], a = NODES[e[0]], b = NODES[e[1]];
        const mx = (a[0] + b[0]) * .5, mz = (a[1] + b[1]) * .5;
        if (Math.hypot(mx - car.x, mz - car.z) < 210){ ei = ci; break; }
      }
      const e = EDGES[ei], a = NODES[e[0]], b = NODES[e[1]];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 30;
      p.ei = ei; p.sd = Math.random() < .5 ? -1 : 1; p.u = Math.random() * Math.max(10, L - 24); p.dir = Math.random() < .5 ? -1 : 1; p.ok = true;
      p.hit = 0; p.phase = 'walk'; p.hp = 100; p.actT = 0; p.atkCd = 0; p.atkT = 0; p.pitch = 0; p.roll = 0; p.wp = p.wy = p.wr = 0; p.dodge = 0; p.hop = 0; p.j = null;
      const sp = pedPos(p); p.x = sp[0]; p.z = sp[1]; p.th = sp[2]; p.y = groundAt(sp[0], sp[1]);
    }
    let lL = 0, lR = 0, aL = 0, aR = 0, aLs = 0, aRs = 0, hRx = 0, rootY = p.y + .84 * p.sc;
    if (p.hit > 0){
      const j = p.j || (p.j = { h: 0, hv: 0, lL: 0, lLv: 0, lR: 0, lRv: 0, aL: 0, aLv: 0, aR: 0, aRv: 0, sL: .2, sR: .2 });
      p.hit -= dt;
      const gy = groundAt(p.x, p.z);
      if (p.phase === 'wrap'){
        // Phase 1->2: bumper swept legs; torso rotates backward onto car hood, then launches off hood slope
        p.wrapT -= dt;
        p.x += (car.vx || 0) * .88 * dt; p.z += (car.vz || 0) * .88 * dt;
        p.y = lerp(p.y, gy + 1.02, Math.min(1, dt * 16));
        p.pitch += p.wp * dt; p.th += p.wy * dt; p.roll += p.wr * dt;
        // whiplash: legs whip forward, head & arms lag backward
        hRx = stepJoint(j, 'h', 'hv', 0, -p.wp * 3.8, 18, 4.5, -.85, .75, dt);
        lL = stepJoint(j, 'lL', 'lLv', .9, p.wp * 2.2, 12, 3.5, -1.4, 1.35, dt);
        lR = stepJoint(j, 'lR', 'lRv', .75, p.wp * 2.0, 12, 3.5, -1.4, 1.35, dt);
        aL = stepJoint(j, 'aL', 'aLv', -1.1, -p.wp * 2.6, 10, 3.0, -2.3, 2.0, dt);
        aR = stepJoint(j, 'aR', 'aRv', -1.0, -p.wp * 2.4, 10, 3.0, -2.3, 2.0, dt);
        aLs = -.45; aRs = .45;
        if (p.wrapT <= 0){
          // secondary hood/windshield launch
          p.phase = 'air';
          const vImp = Math.hypot(car.vx || 0, car.vz || 0);
          p.vx = (car.vx || 0) * .82 + p.vx * .35;
          p.vz = (car.vz || 0) * .82 + p.vz * .35;
          p.vy = clamp(vImp * .24, 2.0, 5.4);
          p.wp *= .65;
          if (typeof smoke !== 'undefined') smoke.emit(p.x, p.y + .2, p.z, 0, .5, 0, .8, .5);
        }
        rootY = p.y;
      } else if (p.phase === 'air'){
        // Phase 3: real Earth gravity (9.81 m/s^2), inelastic ground impact (e=0.18), Coulomb asphalt friction (mu=0.62)
        p.vy -= 9.81 * dt;
        const nx = p.x + p.vx * dt, nz = p.z + p.vz * dt;
        if (pointBlocked(nx, nz)){ p.vx *= -.25; p.vz *= -.25; p.wp *= .4; p.wy *= .4; }
        else { p.x = nx; p.z = nz; }
        p.y += p.vy * dt;
        p.pitch += p.wp * dt; p.th += p.wy * dt; p.roll += p.wr * dt;
        let groundHit = 0;
        const gNow = groundAt(p.x, p.z), restY = gNow + .28;
        if (p.y <= restY){
          p.y = restY;
          if (p.vy < -1.8){
            groundHit = -p.vy;
            p.vy = -p.vy * .18; // realistic inelastic human body restitution
            p.wp *= .42; p.wr *= .52; p.wy *= .48;
            if (typeof smoke !== 'undefined' && groundHit > 2.5) smoke.emit(p.x, gNow + .15, p.z, (Math.random() - .5) * .6, .4, (Math.random() - .5) * .6, .9, .6);
          } else { p.vy = 0; }
          // Coulomb kinetic friction: a = -mu_k * g (mu_k = 0.62 => 6.08 m/s^2)
          const hsp = Math.hypot(p.vx, p.vz);
          if (hsp > .01){
            const decel = Math.min(hsp, 6.08 * dt);
            p.vx -= (p.vx / hsp) * decel; p.vz -= (p.vz / hsp) * decel;
            // ground rolling torque from sliding friction
            p.wr = lerp(p.wr, clamp(hsp * .6, -4, 4) * Math.sign(p.wr || 1), Math.min(1, dt * 4));
          } else { p.vx = p.vz = 0; }
          // settle torso flat on asphalt (nearest face-down or back angle, no un-spinning after flips)
          const flat = Math.round((p.pitch - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2;
          p.pitch = lerp(p.pitch, flat, Math.min(1, dt * 7));
          p.wp *= Math.exp(-8 * dt); p.wy *= Math.exp(-6 * dt); p.wr *= Math.exp(-5 * dt);
          if (hsp < .25 && Math.abs(p.vy) < .1 && Math.abs(p.pitch - flat) < .18){
            p.phase = 'hurt'; p.vx = p.vy = p.vz = p.wp = p.wy = p.wr = 0; p.pitch = flat;
            p.hit = p.sev === 2 ? 16 : p.sev === 1 ? 10 : 4.2;
          }
        }
        // articulated limb flail driven by angular velocity & ground impact shock
        const shock = groundHit * 3.2;
        hRx = stepJoint(j, 'h', 'hv', 0, -p.wp * 2.4 + shock * .6, 22, 6, -.8, .75, dt);
        lL = stepJoint(j, 'lL', 'lLv', .15, p.wp * 1.5 - shock, 14, 5, -1.35, 1.25, dt);
        lR = stepJoint(j, 'lR', 'lRv', -.15, p.wp * 1.3 + shock * .8, 14, 5, -1.35, 1.25, dt);
        aL = stepJoint(j, 'aL', 'aLv', -.3, -p.wp * 1.9 + shock, 12, 4.5, -2.3, 2.0, dt);
        aR = stepJoint(j, 'aR', 'aRv', .25, -p.wp * 1.7 - shock, 12, 4.5, -2.3, 2.0, dt);
        aLs = -clamp(.35 + Math.abs(p.wr) * .2, .2, 1.25); aRs = clamp(.35 + Math.abs(p.wr) * .2, .2, 1.25);
        rootY = p.y;
      } else if (p.phase === 'hurt'){
        // Phase 4: injured on ground — low/med curl & groan; severe lies sprawled motionless
        const wr = p.sev < 2 ? Math.sin(WORLD.t * 3.2 + p.ph) : 0;
        const curl = p.sev < 2 ? .55 : .12;
        hRx = stepJoint(j, 'h', 'hv', p.sev < 2 ? .25 + wr * .08 : -.1, 0, 10, 6, -.6, .6, dt);
        lL = stepJoint(j, 'lL', 'lLv', curl + wr * .06, 0, 10, 6, -1.2, 1.2, dt);
        lR = stepJoint(j, 'lR', 'lRv', curl * .7 - wr * .05, 0, 10, 6, -1.2, 1.2, dt);
        aL = stepJoint(j, 'aL', 'aLv', p.sev < 2 ? .95 + wr * .1 : -.35, 0, 10, 6, -2.0, 1.8, dt);
        aR = stepJoint(j, 'aR', 'aRv', p.sev < 2 ? .85 - wr * .1 : .45, 0, 10, 6, -2.0, 1.8, dt);
        aLs = p.sev < 2 ? -.18 : -.75; aRs = p.sev < 2 ? .18 : .65;
        rootY = gy + .28;
        if (p.hit <= 1.6){ p.phase = 'getup'; }
      } else {
        // Phase 5: pushing up off the ground smoothly
        const k = clamp(1 - p.hit / 1.6, 0, 1);
        p.pitch = lerp(p.pitch, 0, Math.min(1, dt * 4.5));
        p.roll = lerp(p.roll, 0, Math.min(1, dt * 5));
        lL = lerp(j.lL, 0, k); lR = lerp(j.lR, 0, k); aL = lerp(j.aL, 0, k); aR = lerp(j.aR, 0, k); hRx = lerp(j.h, 0, k);
        rootY = lerp(gy + .28, gy + .84 * p.sc, smooth(0, 1, k));
        if (p.hit <= 0){ p.phase = 'walk'; p.pitch = 0; p.roll = 0; p.dodge = 0; p.j = null; }
      }
    } else if (p.phase === 'flee'){
      p.actT -= dt;
      const dx = p.x - car.x, dz = p.z - car.z, d = Math.hypot(dx, dz) || 1;
      const rx = dx / d, rz = dz / d, sp = 4.9;
      p.th = Math.atan2(rx, rz);
      const nx = clamp(p.x + rx * sp * dt, -EDGE, EDGE), nz = clamp(p.z + rz * sp * dt, -EDGE, EDGE);
      if (!pointBlocked(nx, p.z)) p.x = nx; if (!pointBlocked(p.x, nz)) p.z = nz;
      p.y = groundAt(p.x, p.z);
      const sw = Math.sin(WORLD.t * 14 + p.ph) * .9;
      lL = sw; lR = -sw; aL = -sw * 1.1; aR = sw * 1.1; aLs = -.25; aRs = .25;
      rootY = p.y + .84 * p.sc + Math.abs(sw) * .08;
      if (p.actT <= 0 || d > 55){ p.phase = 'walk'; p.ok = false; }
    } else if (p.phase === 'fight'){
      p.actT -= dt; p.atkCd -= dt; p.atkT = Math.max(0, p.atkT - dt);
      const dx = car.x - p.x, dz = car.z - p.z, d = Math.hypot(dx, dz) || 1;
      p.th = Math.atan2(dx, dz);
      if (!onPedPunch || d > 28 || p.actT <= 0){ p.phase = 'walk'; p.ok = false; }
      else if (d > 1.5){
        const sp = 3.9, nx = clamp(p.x + (dx / d) * sp * dt, -EDGE, EDGE), nz = clamp(p.z + (dz / d) * sp * dt, -EDGE, EDGE);
        if (!pointBlocked(nx, p.z)) p.x = nx; if (!pointBlocked(p.x, nz)) p.z = nz;
        p.y = groundAt(p.x, p.z);
        const sw = Math.sin(WORLD.t * 11 + p.ph) * .72;
        lL = sw; lR = -sw; aL = -1.0 + sw * .25; aR = -1.0 - sw * .25; // fists up!
        rootY = p.y + .84 * p.sc + Math.abs(sw) * .06;
      } else {
        p.y = groundAt(p.x, p.z);
        if (p.atkCd <= 0){ p.atkCd = 1.05; p.atkT = .32; onPedPunch(p); }
        const pk = p.atkT > 0 ? Math.sin((1 - p.atkT / .32) * Math.PI) : 0;
        aR = -1.1 - .85 * pk; aL = -1.05 + .35 * pk; lL = .18; lR = -.18;
        rootY = p.y + .84 * p.sc;
      }
    } else {
      let sp = pedPos(p), x = sp[0], z = sp[1], th = sp[2];
      const dx = x - car.x, dz = z - car.z, dd = dx * dx + dz * dz;
      // Oriented Bounding Box (OBB) check matched to actual vehicle dimensions (2W vs sedan vs iBus)
      let struck = false;
      if (onHit && dd < maxHitD2 && playerSpeed > 2.2){
        const along = dx * cfx + dz * cfz, across = dx * crx + dz * crz;
        if (Math.abs(along) < halfL && Math.abs(across) < halfW){
          struck = true;
          const vImp = playerSpeed;
          // biomechanical severity: 0=low (<25km/h), 1=med (25-54km/h), 2=high (>54km/h)
          p.sev = vImp > 15 ? 2 : vImp > 7 ? 1 : 0;
          p.x = x; p.z = z; p.y = groundAt(x, z) + .84 * p.sc;
          // conservation of momentum: small deceleration on car hitting 70kg pedestrian
          if (car.vx !== undefined){ const keep = clamp(1 - .045 * (1 + p.sev * .25) / Math.max(.5, car.mass || 1.4), .88, .99); car.vx *= keep; car.vz *= keep; }
          // impact torque from bumper below COM
          const frontHit = along > halfL * .35 && vImp > 5.5 && Math.abs(across) < halfW * .82;
          const off = clamp(across / Math.max(.5, halfW * .85), -1, 1);
          p.th = Math.atan2(-(car.vx || cfx), -(car.vz || cfz));
          p.wy = -off * vImp * .75 + (Math.random() - .5) * 1.4;
          p.wr = off * vImp * .48;
          if (frontHit){
            p.phase = 'wrap'; p.wrapT = clamp(1.3 / vImp, .09, .22); p.hit = 14;
            p.wp = -clamp(vImp * .68, 4.5, 13.5); // legs swept forward -> torso rotates BACK onto hood
            p.vx = crx * off * vImp * .45; p.vz = crz * off * vImp * .45; p.vy = 0;
          } else {
            p.phase = 'air'; p.hit = 12;
            const d = Math.sqrt(dd) || 1, nx = dx / d, nz = dz / d;
            p.vx = (car.vx || 0) * .62 + nx * clamp(vImp * .38, 2.2, 7.5);
            p.vz = (car.vz || 0) * .62 + nz * clamp(vImp * .38, 2.2, 7.5);
            p.vy = clamp(vImp * .19, 1.4, 4.2);
            p.wp = (along >= 0 ? -1 : 1) * clamp(vImp * .52, 2.5, 10.5);
          }
          onHit(p, vImp, p.sev);
        }
      }
      if (!struck){
        if (dd < 26 && playerSpeed > 2.5){
          p.dodge = Math.min(2.2, p.dodge + dt * 9); if (p.hop <= 0) p.hop = 1;
          if (pedMsgCd <= 0 && dd < 14){ pedMsgCd = 5.5; toast(pick(['Arre dekh ke chala bhiya! 😠', 'O bhiya, footpath pe gaadi?!', 'Kai kar rao ho bhiya!', 'Abhi police bula rai hoon!'])); sfx && sfx.yell && sfx.yell(); }
          sp = pedPos(p); p.x = sp[0]; p.z = sp[1]; p.th = sp[2]; p.y = groundAt(sp[0], sp[1]);
        } else {
          p.dodge = Math.max(0, p.dodge - dt * 1.2); p.u += p.dir * p.sp * dt;
          sp = pedPos(p); p.x = sp[0]; p.z = sp[1]; p.th = sp[2]; p.y = groundAt(sp[0], sp[1]);
        }
        p.hop = Math.max(0, p.hop - dt * 2.5);
        const swing = Math.sin(WORLD.t * 6.5 * p.sp + p.ph) * .58;
        lL = swing; lR = -swing; aL = -swing * .85; aR = swing * .85;
        rootY = p.y + .84 * p.sc + Math.abs(swing) * .06 + Math.sin(p.hop * Math.PI) * .55;
      }
    }
    _pedRoot.position.set(p.x, rootY, p.z);
    _pedRoot.rotation.set(p.pitch, p.th, p.roll);
    _pedRoot.scale.setScalar(p.sc);
    _pedRoot.updateMatrix();
    const setPart = (mesh, x, y, z, rx, rz) => {
      _pedPart.position.set(x, y, z); _pedPart.rotation.set(rx || 0, 0, rz || 0); _pedPart.scale.set(1, 1, 1); _pedPart.updateMatrix();
      _pedMat.multiplyMatrices(_pedRoot.matrix, _pedPart.matrix); mesh.setMatrixAt(i, _pedMat);
    };
    setPart(pedTorso, 0, 0, 0, 0, 0);
    setPart(pedHead, 0, .56, 0, hRx, 0);
    setPart(pedLegL, -.10, 0, 0, lL, p.hit > 0 ? -.12 : 0);
    setPart(pedLegR, .10, 0, 0, lR, p.hit > 0 ? .12 : 0);
    setPart(pedArmL, -.27, .48, 0, aL, aLs);
    setPart(pedArmR, .27, .48, 0, aR, aRs);
    if (pedShadow){
      _pedPart.position.set(p.x, groundAt(p.x, p.z) + .035, p.z);
      _pedPart.rotation.set(0, 0, 0); _pedPart.scale.setScalar(p.sc); _pedPart.updateMatrix();
      pedShadow.setMatrixAt(i, _pedPart.matrix);
    }
  }
  pedTorso.instanceMatrix.needsUpdate = pedHead.instanceMatrix.needsUpdate = true;
  pedLegL.instanceMatrix.needsUpdate = pedLegR.instanceMatrix.needsUpdate = true;
  pedArmL.instanceMatrix.needsUpdate = pedArmR.instanceMatrix.needsUpdate = true;
  if (pedShadow) pedShadow.instanceMatrix.needsUpdate = true;
}
// Player punch/kick hit detection -> pedestrian flees, falls, or fights back!
function meleeHitPeds(px, pz, th, type, onEvt){
  const fx = Math.sin(th), fz = Math.cos(th), reach = type === 'kick' ? 2.55 : 2.15;
  let best = null, bd = reach;
  for (const p of PEDS){
    if (!p.ok || p.hit > 0) continue;
    const dx = p.x - px, dz = p.z - pz, d = Math.hypot(dx, dz);
    if (d > bd) continue;
    const dot = (dx * fx + dz * fz) / (d || 1);
    if (dot > .1 || d < 1.2){ bd = d; best = p; }
  }
  if (!best) return false;
  const p = best, isKick = type === 'kick';
  p.hp = (p.hp ?? 100) - (isKick ? 48 : 34);
  const knockFall = p.hp <= 0 || Math.random() < (isKick ? .55 : .22);
  if (knockFall){
    p.hit = 9; p.phase = 'air'; p.sev = p.hp <= 0 ? 1 : 0; p.y = groundAt(p.x, p.z) + .84 * p.sc;
    p.vx = fx * (isKick ? 5.8 : 3.8); p.vz = fz * (isKick ? 5.8 : 3.8); p.vy = isKick ? 2.7 : 1.7;
    p.th = Math.atan2(-fx, -fz); p.wp = isKick ? -5.8 : -4.2; p.wy = (Math.random() - .5) * 2; p.wr = (Math.random() - .5) * 1.5;
    onEvt(p.hp <= 0 ? 'ko' : 'fall', p, type);
    if (p.hp <= 0) p.hp = 100;
  } else if (p.phase === 'fight' || Math.random() < .44){
    p.phase = 'fight'; p.actT = 18; p.atkCd = .55;
    const nx = p.x + fx * .45, nz = p.z + fz * .45;
    if (!pointBlocked(nx, nz)){ p.x = nx; p.z = nz; }
    onEvt('fight', p, type);
  } else {
    p.phase = 'flee'; p.actT = 10;
    const nx = p.x + fx * .4, nz = p.z + fz * .4;
    if (!pointBlocked(nx, nz)){ p.x = nx; p.z = nz; }
    onEvt('flee', p, type);
  }
  return true;
}

// ============================== COWS (SCULPTED 3D INDIAN ZEBU / DESI COWS) ==============================
const COWS = [], COW_N = LOWQ ? 8 : 13; let cowMesh, cowShadow, cowMsgCd = 0;
function buildCows(){
  const W = 0xffffff, P = 0xd9a296, B = 0x2a2420, H = 0x3b3530, parts = [];
  // Rounded barrel torso + hindquarters + iconic Indian Zebu shoulder hump & hanging dewlap
  const bodyG = new THREE.CapsuleGeometry(.42, 1.02, 6, 12); bodyG.rotateX(Math.PI / 2); bodyG.scale(.92, 1.0, 1.0);
  parts.push({ g: at(bodyG, 0, 1.06, 0), c: W });
  const humpG = new THREE.SphereGeometry(.28, 10, 8); humpG.scale(.85, 1.05, 1.15);
  parts.push({ g: at(humpG, 0, 1.44, .44), c: W }); // Zebu hump
  const neckG = new THREE.CylinderGeometry(.22, .30, .58, 10); neckG.rotateX(.58);
  parts.push({ g: at(neckG, 0, 1.24, .82), c: W });
  const dewlapG = new THREE.CapsuleGeometry(.09, .38, 4, 8); dewlapG.rotateX(.42);
  parts.push({ g: at(dewlapG, 0, .94, .82), c: W }); // hanging dewlap
  // Sculpted sloping bovine head + snout + warm pink muzzle + nostrils & eyes
  const headG = new THREE.CylinderGeometry(.125, .21, .50, 10); headG.rotateX(1.25);
  parts.push({ g: at(headG, 0, 1.32, 1.18), c: W });
  const muzG = new THREE.SphereGeometry(.13, 10, 8); muzG.scale(1.06, .82, .92);
  parts.push({ g: at(muzG, 0, 1.20, 1.40), c: P });
  for (const sx of [-1, 1]){
    parts.push({ g: at(new THREE.SphereGeometry(.020, 6, 5), sx * .048, 1.20, 1.505), c: 0x3a2422 }); // nostrils
    parts.push({ g: at(new THREE.SphereGeometry(.034, 6, 6), sx * .15, 1.37, 1.16), c: 0x111111 }); // eyes
    // Droopy leaf-shaped Indian cow ears
    const earG = new THREE.SphereGeometry(.13, 8, 6); earG.scale(1.3, .38, .65); earG.rotateZ(-sx * .45);
    parts.push({ g: at(earG, sx * .26, 1.42, 1.04), c: W });
    // Curved lyre-shaped horns via TubeGeometry
    const horn = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new V3(sx * .11, 1.48, 1.04), new V3(sx * .22, 1.62, 1.02), new V3(sx * .20, 1.76, 1.08)
    ]), 8, .028, 6, false);
    parts.push({ g: horn, c: H });
  }
  // 4 Tapered anatomical legs with knee joints & dark hooves
  for (const [x, z] of [[.24, .56], [-.24, .56], [.24, -.56], [-.24, -.56]]){
    parts.push({ g: at(new THREE.CylinderGeometry(.11, .078, .44, 8), x, .68, z), c: W });
    parts.push({ g: at(new THREE.CylinderGeometry(.075, .060, .40, 8), x, .28, z), c: W });
    parts.push({ g: at(new THREE.CylinderGeometry(.064, .074, .10, 8), x, .05, z), c: B }); // hoof
  }
  // Curved hanging tail with dark hair tuft
  const tail = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new V3(0, 1.24, -.86), new V3(0, 1.02, -.98), new V3(.03, .64, -1.00), new V3(.05, .44, -.98)
  ]), 10, .026, 6, false);
  parts.push({ g: tail, c: W });
  parts.push({ g: at(new THREE.ConeGeometry(.055, .18, 6), .05, .36, -.98), c: B });
  // Subtle organic brown patch on back/flank
  const patchG = new THREE.SphereGeometry(.38, 10, 8); patchG.scale(.96, .75, 1.1);
  parts.push({ g: at(patchG, .06, 1.14, -.16), c: 0x9e7a62 });
  cowMesh = new THREE.InstancedMesh(mergeParts(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86 }), COW_N);
  cowMesh.castShadow = true; cowMesh.receiveShadow = true; cowMesh.frustumCulled = false;
  cowShadow = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1.5, 2.3).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: carShadowT, transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
    COW_N
  );
  cowShadow.frustumCulled = false; cowShadow.renderOrder = 1; scene.add(cowShadow);
  const cowCols = [0xf2ece2, 0xe8dfd0, 0xd8c3a8, 0xf6f3ee, 0xc8a484, 0x8d6e63, 0x5d4b42];
  const cc = new THREE.Color();
  for (let i = 0; i < COW_N; i++){
    cowMesh.setColorAt(i, cc.set(cowCols[i % cowCols.length]));
    const c = { x: 0, z: 0, y: 0, th: 0, r: 1.05, ok: false, t: 0, walk: rr(1.0, 1.8, Math.random), ph: Math.random() * 6, hit: 0, phase: 'walk', vx: 0, vy: 0, vz: 0, wp: 0, wy: 0, wr: 0, pitch: 0, roll: 0 };
    COWS.push(c);
  }
  scene.add(cowMesh);
}
function stepCows(dt, car, playerSpeed, onCowHit){
  cowMsgCd -= dt; const d = stepPeds.d2 || (stepPeds.d2 = new THREE.Object3D());
  const setCowSh = (i, c) => { if (cowShadow){ d.position.set(c.x, groundAt(c.x, c.z) + .035, c.z); d.rotation.set(0, c.th, 0); d.scale.set(1, 1, 1); d.updateMatrix(); cowShadow.setMatrixAt(i, d.matrix); } };
  const cfx = car.th !== undefined ? Math.sin(car.th) : 0, cfz = car.th !== undefined ? Math.cos(car.th) : 1, crx = -cfz, crz = cfx;
  COWS.forEach((c, i) => {
    if (!c.ok || Math.hypot(c.x - car.x, c.z - car.z) > 260){
      for (let k = 0; k < 28; k++){
        const e = EDGES[Math.floor(Math.random() * EDGES.length)], a = NODES[e[0]], b = NODES[e[1]];
        const t = rr(.15, .85, Math.random), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, off = rr(-5, 5, Math.random);
        const x = lerp(a[0], b[0], t) + dz * off, z = lerp(a[1], b[1], t) - dx * off;
        const dd = Math.hypot(x - car.x, z - car.z); if ((c.ok ? dd < 110 : dd < 32) || dd > 230 || pointBlocked(x, z) || (typeof inWater === 'function' && inWater(x, z))) continue;
        c.x = x; c.z = z; c.y = groundAt(x, z); c.th = Math.random() * 6.3; c.ok = true;
        c.hit = 0; c.phase = 'walk'; c.pitch = c.roll = 0; c.walk = rr(1.0, 1.8, Math.random); c.t = rr(3, 8, Math.random); break;
      }
    }
    if (c.hit > 0){
      c.hit -= dt;
      const gy = groundAt(c.x, c.z);
      if (c.phase === 'air'){
        c.vy -= 9.81 * dt;
        const nx = c.x + c.vx * dt, nz = c.z + c.vz * dt;
        if (pointBlocked(nx, nz)){ c.vx *= -.2; c.vz *= -.2; } else { c.x = nx; c.z = nz; }
        c.y += c.vy * dt;
        c.pitch += c.wp * dt; c.th += c.wy * dt; c.roll += c.wr * dt;
        if (c.y <= gy + .38){
          c.y = gy + .38;
          if (c.vy < -1.5){ c.vy = -c.vy * .15; c.wr *= .45; c.wp *= .4; if (typeof smoke !== 'undefined') smoke.emit(c.x, gy + .2, c.z, 0, .5, 0, 1.3, .7); }
          else c.vy = 0;
          const hsp = Math.hypot(c.vx, c.vz);
          if (hsp > .01){ const dec = Math.min(hsp, 6.4 * dt); c.vx -= (c.vx / hsp) * dec; c.vz -= (c.vz / hsp) * dec; }
          else c.vx = c.vz = 0;
          const side = c.roll >= 0 ? Math.PI / 2 : -Math.PI / 2;
          c.roll = lerp(c.roll, side, Math.min(1, dt * 6));
          c.pitch = lerp(c.pitch, 0, Math.min(1, dt * 6));
          c.wp *= Math.exp(-7 * dt); c.wy *= Math.exp(-6 * dt); c.wr *= Math.exp(-6 * dt);
          if (hsp < .25 && Math.abs(c.vy) < .1 && Math.abs(c.roll - side) < .2){ c.phase = 'hurt'; c.roll = side; c.pitch = 0; c.hit = 12; }
        }
      } else if (c.phase === 'hurt'){
        c.y = gy + .38;
        c.pitch = Math.sin(WORLD.t * 2.5 + c.ph) * .05; // breathing / groaning
        if (c.hit <= 2.0) c.phase = 'getup';
      } else {
        const k = clamp(1 - c.hit / 2.0, 0, 1);
        c.roll = lerp(c.roll, 0, Math.min(1, dt * 4));
        c.pitch = lerp(c.pitch, 0, Math.min(1, dt * 5));
        c.y = lerp(gy + .38, gy, smooth(0, 1, k));
        if (c.hit <= 0){ c.phase = 'walk'; c.roll = c.pitch = 0; c.y = gy; c.walk = 1.6; c.t = 4; }
      }
      d.position.set(c.x, c.y, c.z); d.rotation.set(c.pitch, c.th, c.roll); d.updateMatrix(); cowMesh.setMatrixAt(i, d.matrix);
      setCowSh(i, c);
      return;
    }
    // Check OBB impact with player vehicle matched to actual vehicle dimensions
    if (onCowHit && playerSpeed > 2.2){
      const dx = c.x - car.x, dz = c.z - car.z, dd = dx * dx + dz * dz;
      const cHalfL = (car.off ?? 1.25) + (car.r ?? 1.0) + .42, cHalfW = (car.r ?? 1.0) + .48;
      if (dd < (cHalfL + 1.6) ** 2){
        const along = dx * cfx + dz * cfz, across = dx * crx + dz * crz;
        if (Math.abs(along) < cHalfL && Math.abs(across) < cHalfW){
          const vImp = playerSpeed;
          // heavy 450kg momentum transfer scaled by vehicle mass!
          if (car.vx !== undefined){ const keep = clamp(1 - .32 / Math.max(.6, car.mass || 1.4), .55, .90); car.vx *= keep; car.vz *= keep; }
          c.hit = 14; c.phase = 'air'; c.y = groundAt(c.x, c.z) + .45;
          const dist = Math.sqrt(dd) || 1, nx = dx / dist, nz = dz / dist;
          c.vx = (car.vx || 0) * .72 + nx * clamp(vImp * .4, 2.5, 8);
          c.vz = (car.vz || 0) * .72 + nz * clamp(vImp * .4, 2.5, 8);
          c.vy = clamp(vImp * .2, 1.8, 4.8);
          c.wr = (across >= 0 ? 1 : -1) * clamp(vImp * .45, 3, 9);
          c.wy = -clamp(across, -1, 1) * vImp * .45;
          c.wp = (Math.random() - .5) * 2.5;
          onCowHit(c, vImp);
          d.position.set(c.x, c.y, c.z); d.rotation.set(c.pitch, c.th, c.roll); d.updateMatrix(); cowMesh.setMatrixAt(i, d.matrix);
          setCowSh(i, c);
          return;
        }
      }
    }
    // Active wandering across Indore roads (avoid buildings and Kanh River)
    c.t -= dt;
    if (c.t <= 0){ c.t = rr(3, 8, Math.random); c.walk = Math.random() < .82 ? rr(1.0, 1.9, Math.random) : 0; c.th += rr(-1.2, 1.2, Math.random); }
    if (c.walk){
      const nx = c.x + Math.sin(c.th) * c.walk * dt, nz = c.z + Math.cos(c.th) * c.walk * dt;
      if (!pointBlocked(nx, nz) && !(typeof inWater === 'function' && inWater(nx, nz)) && Math.abs(nx) < 390 && Math.abs(nz) < 390){ c.x = nx; c.z = nz; }
      else { c.th += 1.8 + Math.random(); }
    }
    c.y = groundAt(c.x, c.z);
    const sway = c.walk ? Math.sin(WORLD.t * 4.5 * c.walk + c.ph) : 0;
    d.position.set(c.x, c.y + Math.abs(sway) * .04, c.z); d.rotation.set(sway * .03, c.th, sway * .05); d.updateMatrix(); cowMesh.setMatrixAt(i, d.matrix);
    setCowSh(i, c);
  });
  cowMesh.instanceMatrix.needsUpdate = true;
  if (cowShadow) cowShadow.instanceMatrix.needsUpdate = true;
}
function hornScatter(x, z){
  let cowMoved = false;
  for (const c of COWS){
    if (c.hit > 0) continue;
    const dx = c.x - x, dz = c.z - z;
    if (dx * dx + dz * dz < 360){
      c.th = Math.atan2(dx, dz) + (Math.random() - .5) * .4;
      c.walk = 3.2; c.t = 3.2; cowMoved = true;
    }
  }
  for (const p of PEDS){
    if (!p.ok || p.hit > 0) continue;
    const dx = p.x - x, dz = p.z - z;
    if (dx * dx + dz * dz < 196){ p.dodge = Math.min(2.4, p.dodge + 1.6); p.hop = 1; }
  }
  return cowMoved;
}

// ============================== PICKUPS ==============================
const PICKS = []; let coinMesh, jalebiMesh;
function buildPickups(){
  const cg = new THREE.CylinderGeometry(.5, .5, .1, 18); cg.rotateX(Math.PI / 2);
  coinMesh = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ color: 0xffc928, metalness: .85, roughness: .25, emissive: 0x6b4a00, emissiveIntensity: .6, envMap: ENV }), 44);
  const jg = new THREE.TorusGeometry(.42, .14, 8, 20);
  jalebiMesh = new THREE.InstancedMesh(jg, new THREE.MeshStandardMaterial({ color: 0xff8f00, roughness: .35, emissive: 0x7a2e00, emissiveIntensity: .7 }), 14);
  coinMesh.frustumCulled = jalebiMesh.frustumCulled = false; scene.add(coinMesh); scene.add(jalebiMesh);
  const r = rng(77); let ci = 0, ji = 0;
  const spot = () => {
    const e = EDGES[Math.floor(r() * EDGES.length)], a = NODES[e[0]], b = NODES[e[1]];
    const t = .18 + r() * .64, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, lane = (r() < .5 ? -1 : 1) * 4;
    return [lerp(a[0], b[0], t) + dz * lane, lerp(a[1], b[1], t) - dx * lane];
  };
  for (let i = 0; i < 44; i++){ const [x, z] = spot(); PICKS.push({ type: 'coin', x, z, idx: ci++, t: 0 }); }
  for (let i = 0; i < 14; i++){ const [x, z] = spot(); PICKS.push({ type: 'jalebi', x, z, idx: ji++, t: 0 }); }
}
function stepPickups(dt, car, onPick){
  const d = stepPeds.d3 || (stepPeds.d3 = new THREE.Object3D()), t = WORLD.t;
  for (const p of PICKS){
    if (p.t > 0) p.t -= dt;
    const vis = p.t <= 0;
    if (vis && Math.abs(p.x - car.x) < 2.4 && Math.abs(p.z - car.z) < 2.4){ p.t = p.type === 'coin' ? 60 : 45; onPick(p.type); }
    d.position.set(p.x, vis ? 1.1 + Math.sin(t * 3 + p.idx) * .15 : -20, p.z); d.rotation.set(p.type === 'jalebi' ? Math.PI / 2 * .3 : 0, t * 2.5 + p.idx, 0); d.scale.setScalar(p.type === 'jalebi' ? 1.2 : 1); d.updateMatrix();
    (p.type === 'coin' ? coinMesh : jalebiMesh).setMatrixAt(p.idx, d.matrix);
  }
  coinMesh.instanceMatrix.needsUpdate = jalebiMesh.instanceMatrix.needsUpdate = true;
}

// ============================== STUNT RAMPS (AIRTIME JUMPS) ==============================
function makeSprite(txt, col){
  const t = new THREE.CanvasTexture(cnv(512, 96, g => {
    g.fillStyle = 'rgba(10,12,16,.78)'; g.beginPath(); g.roundRect(8, 8, 496, 80, 22); g.fill();
    g.strokeStyle = col || '#ffeb3b'; g.lineWidth = 5; g.stroke();
    g.font = '900 38px "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = col || '#ffeb3b'; g.fillText(txt, 256, 50);
  }));
  t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false }));
  sp.renderOrder = 5; return sp;
}
const STUNT_RAMPS = [];
function buildStuntRamps(){
  // Pick 10 long, wide Indore road edges for clean aligned stunt ramps
  const cands = [];
  for (let i = 0; i < EDGES.length; i++){
    const e = EDGES[i], a = NODES[e[0]], b = NODES[e[1]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const rw = (e[2] === 'ab' || e[2] === 'ring') ? 16 : 12;
    if (L >= 95) cands.push({ i, a, b, L, w: rw, name: e[3] || 'Indore Road' });
  }
  cands.sort((p, q) => q.L - p.L);
  const chosen = cands.slice(0, 10);
  // Shared ramp geometry: wedge along +Z (from z=-L/2 height 0 to z=+L/2 height H)
  const RW = 5.0, RL = 11.5, RH = 2.45;
  const shape = new THREE.Shape();
  shape.moveTo(-RL / 2, 0); shape.lineTo(RL / 2, 0); shape.lineTo(RL / 2, RH); shape.closePath();
  const wedgeG = new THREE.ExtrudeGeometry(shape, { depth: RW, bevelEnabled: false });
  wedgeG.translate(0, 0, -RW / 2);
  wedgeG.rotateY(-Math.PI / 2); // now extrude X in [-RW/2, RW/2], ramp rises along +Z
  const rampT = tex(cnv(256, 256, g => {
    g.fillStyle = '#222428'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#ffb300';
    for (let y = 0; y < 256; y += 44){
      g.beginPath(); g.moveTo(20, y + 36); g.lineTo(128, y + 8); g.lineTo(236, y + 36);
      g.lineTo(236, y + 18); g.lineTo(128, y - 10); g.lineTo(20, y + 18); g.closePath(); g.fill();
    }
    g.fillStyle = '#ff6d00'; g.fillRect(0, 0, 16, 256); g.fillRect(240, 0, 16, 256);
  }), false);
  const deckGeo = new THREE.PlaneGeometry(RW - .1, Math.hypot(RL, RH));
  deckGeo.rotateX(-Math.PI / 2 - Math.atan2(RH, RL));
  const rampMat = new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: .7, metalness: .25 });
  const deckMat = new THREE.MeshStandardMaterial({ map: rampT, roughness: .55, emissive: 0x552200, emissiveIntensity: .35 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xffc107, roughness: .4, metalness: .3 });
  for (let i = 0; i < chosen.length; i++){
    const c = chosen[i], dx = (c.b[0] - c.a[0]) / c.L, dz = (c.b[1] - c.a[1]) / c.L;
    const t = .42 + (i % 3) * .08;
    const laneOff = (i % 2 ? 1 : -1) * Math.min(3.0, c.w * .22);
    const x = lerp(c.a[0], c.b[0], t) + dz * laneOff;
    const z = lerp(c.a[1], c.b[1], t) - dx * laneOff;
    const th = Math.atan2(dx, dz), gy = groundAt(x, z);
    const grp = new THREE.Group();
    const body = new THREE.Mesh(wedgeG, rampMat); body.castShadow = body.receiveShadow = true; grp.add(body);
    const deck = new THREE.Mesh(deckGeo, deckMat); deck.position.set(0, RH * .5 + .03, 0); grp.add(deck);
    for (const sx of [-RW / 2 + .12, RW / 2 - .12]){
      const r = new THREE.Mesh(boxG(.18, .28, Math.hypot(RL, RH)), railMat);
      r.position.set(sx, RH * .5 + .14, 0); r.rotation.x = -Math.atan2(RH, RL); grp.add(r);
    }
    const sp = makeSprite('🚀 STUNT', '#ffeb3b'); sp.scale.set(5.5, 1.5, 1); sp.position.set(0, RH + 2.4, RL * .35); grp.add(sp);
    grp.position.set(x, gy, z); grp.rotation.y = th; scene.add(grp);
    STUNT_RAMPS.push({ x, z, gy, th, fx: dx, fz: dz, rx: -dz, rz: dx, W: RW, L: RL, H: RH, slope: RH / RL, name: c.name, sp });
  }
}
function rampAt(x, z){
  for (let i = 0; i < STUNT_RAMPS.length; i++){
    const r = STUNT_RAMPS[i], dx = x - r.x, dz = z - r.z;
    if (Math.abs(dx) > 10 || Math.abs(dz) > 10) continue;
    const u = dx * r.fx + dz * r.fz, v = dx * r.rx + dz * r.rz;
    if (Math.abs(v) <= r.W * .56 && u >= -r.L * .52 && u <= r.L * .52){
      const k = clamp((u + r.L * .5) / r.L, 0, 1);
      return { h: k * r.H, u, k, slope: r.slope, fx: r.fx, fz: r.fz, L: r.L, ramp: r };
    }
  }
  return null;
}

// ============================== MP-09 SPEED TRAPS (RADAR CAMERAS) ==============================
const SPEED_TRAPS = [];
function buildSpeedTraps(){
  const cands = [];
  for (let i = 0; i < EDGES.length; i++){
    const e = EDGES[i], a = NODES[e[0]], b = NODES[e[1]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const rw = (e[2] === 'ab' || e[2] === 'ring') ? 16 : 12;
    if (L >= 85) cands.push({ i, a, b, L, w: rw, name: e[3] || 'Indore Highway' });
  }
  cands.sort((p, q) => q.L - p.L);
  // Pick 8 speed traps spaced cleanly across the city (offset from stunt ramps at t=.74)
  const chosen = cands.slice(0, 8);
  const poleM = new THREE.MeshStandardMaterial({ color: 0xb0bec5, metalness: .65, roughness: .35 });
  const signM = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
  for (let i = 0; i < chosen.length; i++){
    const c = chosen[i], dx = (c.b[0] - c.a[0]) / c.L, dz = (c.b[1] - c.a[1]) / c.L;
    const x = lerp(c.a[0], c.b[0], .74), z = lerp(c.a[1], c.b[1], .74), th = Math.atan2(dx, dz), gy = groundAt(x, z);
    const span = c.w + 2.5;
    const grp = new THREE.Group();
    for (const sx of [-span / 2, span / 2]){
      const p = new THREE.Mesh(cylG(.2, .24, 6.8, 8), poleM); p.position.set(sx, 3.4, 0); grp.add(p);
    }
    const bar = new THREE.Mesh(boxG(span + .4, .45, .45), poleM); bar.position.set(0, 6.7, 0); grp.add(bar);
    const led = new THREE.Mesh(boxG(3.6, .9, .52), signM); led.position.set(0, 6.7, 0); grp.add(led);
    const flashMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
    const flash = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), flashMat); flash.position.set(0, 6.1, 0); grp.add(flash);
    const sp = makeSprite('📷 SPEED TRAP', '#00e5ff'); sp.scale.set(6.4, 1.5, 1); sp.position.set(0, 8.4, 0); grp.add(sp);
    grp.position.set(x, gy, z); grp.rotation.y = th; scene.add(grp);
    SPEED_TRAPS.push({ id: i, name: c.name, x, z, cd: 0, flashMat, flashT: 0, sp });
  }
}
function stepSpeedTraps(dt, car, onTrap){
  const kmh = Math.round((car.speed || 0) * 3.6);
  for (let i = 0; i < SPEED_TRAPS.length; i++){
    const st = SPEED_TRAPS[i];
    if (st.cd > 0) st.cd -= dt;
    if (st.flashT > 0){ st.flashT = Math.max(0, st.flashT - dt); st.flashMat.opacity = st.flashT * 2.8; }
    if (st.cd <= 0 && kmh >= 60 && Math.abs(car.x - st.x) < 7.5 && Math.abs(car.z - st.z) < 7.5){
      st.cd = 10; st.flashT = .35;
      onTrap(st, kmh);
    }
  }
}

// ============================== INDORI STREET FOOD POWER-UP STALLS ==============================
const FOOD_STALLS = [
  { id: 'poha',    name: '56 Dukan Poha-Jalebi',    emoji: '🍲', x: 112,  z: -42,  cost: 30, buff: 'poha',   dur: 30, desc: 'Full Repair + Nitro + 30s +20% Speed & 2x Cash!' },
  { id: 'garadu',  name: 'Sarafa Garam Garadu',     emoji: '🌶️', x: -138, z: -26,  cost: 40, buff: 'garadu', dur: 25, desc: '25s Infinite Spicy Nitro + Fire Exhaust!' },
  { id: 'dahi',    name: 'Joshi Flying Dahi Bada',  emoji: '🥣', x: -78,  z: -12,  cost: 50, buff: 'swag',   dur: 25, desc: '25s Police Immunity + 3x Drift & Stunt Cash!' },
  { id: 'shikanji',name: 'Vijay Nagar Shikanji',    emoji: '🥤', x: 226,  z: -242, cost: 35, buff: 'poha',   dur: 30, desc: 'Full Repair + Nitro + 30s +20% Speed & 2x Cash!' },
];
function buildFoodStalls(){
  const awningColors = [0xff6f00, 0xd81b60, 0x00897b, 0xf9a825];
  FOOD_STALLS.forEach((f, i) => {
    const gy = groundAt(f.x, f.z);
    const grp = new THREE.Group();
    const base = new THREE.Mesh(boxG(3.6, 1.15, 2.0), new THREE.MeshStandardMaterial({ color: 0xffe0b2, roughness: .75 }));
    base.position.y = .58; base.castShadow = base.receiveShadow = true; grp.add(base);
    const top = new THREE.Mesh(boxG(4.1, .28, 2.5), new THREE.MeshStandardMaterial({ color: awningColors[i % awningColors.length], roughness: .6, emissive: awningColors[i % awningColors.length], emissiveIntensity: .2 }));
    top.position.y = 2.65; grp.add(top);
    const pM = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: .8 });
    for (const [px, pz] of [[-1.6, -.85], [1.6, -.85], [-1.6, .85], [1.6, .85]]){
      const p = new THREE.Mesh(cylG(.06, .06, 2.6, 6), pM); p.position.set(px, 1.3, pz); grp.add(p);
    }
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.9, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7dff8a, side: THREE.DoubleSide, transparent: true, opacity: .75 }));
    ring.position.y = .14; grp.add(ring);
    const sp = makeSprite(`${f.emoji} ${f.name} (₹${f.cost})`, '#7dff8a'); sp.scale.set(9.5, 1.7, 1); sp.position.set(0, 4.2, 0); grp.add(sp);
    grp.position.set(f.x, gy, f.z); scene.add(grp);
    f.ring = ring; f.sp = sp;
  });
}
function findNearFood(x, z){
  for (const f of FOOD_STALLS){
    if (Math.hypot(x - f.x, z - f.z) < 7.5) return f;
  }
  return null;
}

