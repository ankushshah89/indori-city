
// ============================== ENV MAP (car reflections) ==============================
let ENV = null;
try {
  const es = new THREE.Scene();
  const sg = new THREE.SphereGeometry(10, 24, 12), sc = [];
  const sp = sg.attributes.position;
  for (let i = 0; i < sp.count; i++){ const y = sp.getY(i) / 10; const c = new THREE.Color(); if (y > 0) c.setRGB(lerp(.75, .35, y), lerp(.85, .55, y), lerp(.95, .85, y)); else c.setRGB(.32, .3, .28); sc.push(c.r, c.g, c.b); }
  sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
  es.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const pm = new THREE.PMREMGenerator(renderer); ENV = pm.fromScene(es, 0.02).texture; pm.dispose();
} catch(e){ ENV = null; }

// ============================== VEHICLE MODELS ==============================
const GLASS = 0x151c23, TYRE = 0x141414, CHROME = 0xb8bec4, DARKP = 0x222222;
function extrudeSide(pts, W, bevel){
  const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
  const g = new THREE.ExtrudeGeometry(sh, bevel ? { depth: W - .1, bevelEnabled: true, bevelThickness: .05, bevelSize: .04, bevelSegments: 1, curveSegments: 1 } : { depth: W, bevelEnabled: false });
  g.rotateY(-Math.PI / 2); g.translate(bevel ? (W - .1) / 2 : W / 2, 0, 0); return g;
}
function wheelG(r, w){ const g = new THREE.CylinderGeometry(r, r, w, 14); g.rotateZ(Math.PI / 2); return g; }
const at = (g, x, y, z) => { g.translate(x, y, z); return g; };
// sedan: returns {paint, glass, dark, lights} part lists (lights: [g,c])
function sedanParts(L, W){
  const h = L / 2;
  return {
    paint: [extrudeSide([[-h, .3], [h - .05, .3], [h, .52], [h - .04, .76], [h - .4, .9], [.8, .98], [-1.5, 1.02], [-h + .1, .98], [-h, .76], [-h + .02, .42]], W, true),
            at(boxG(W * .8, .06, 1.15), 0, 1.43, -.42)],
    glass: [extrudeSide([[.86, .97], [.18, 1.42], [-1.02, 1.44], [-1.6, 1.0]], W * .86, false)],
    dark: [at(boxG(W + .04, .2, .16), 0, .4, h - .02), at(boxG(W + .04, .2, .16), 0, .4, -h + .02), at(boxG(W * .5, .14, .04), 0, .62, h + .02),
           at(boxG(.08, .1, .2), W / 2 + .04, 1.0, .75), at(boxG(.08, .1, .2), -W / 2 - .04, 1.0, .75),
           ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => at(wheelG(.34, .24), sx * (W / 2 - .12), .34, sz * (h - 1.0)))],
    lights: [[at(boxG(.4, .13, .05), .58, .7, h + .04), 0xfff2c8], [at(boxG(.4, .13, .05), -.58, .7, h + .04), 0xfff2c8],
             [at(boxG(.42, .14, .05), .6, .8, -h - .05), 0xff1a1a], [at(boxG(.42, .14, .05), -.6, .8, -h - .05), 0xff1a1a]]
  };
}
function mergeLights(list){ return mergeParts(list.map(([g, c]) => ({ g, c }))); }
// traffic sedan geometry (paint parts white so instanceColor tints them)
function trafficSedanGeo(){
  const p = sedanParts(4.3, 1.76);
  return { body: mergeParts([...p.paint.map(g => ({ g, c: 0xffffff })), ...p.glass.map(g => ({ g, c: 0x262c33 })), ...p.dark.map(g => ({ g, c: 0x2a2a2a }))]), lights: mergeLights(p.lights) };
}
function autoGeo(){
  const W = 1.36, parts = [], G = 0x2e8b3a, Y = 0xf6c514, K = 0x1b1b1b;
  parts.push({ g: at(boxG(W, .45, 2.0), 0, .55, -.25), c: G });
  parts.push({ g: at(boxG(.75, .85, .55), 0, .95, 1.05), c: G });
  parts.push({ g: at(boxG(W * .86, .62, .05), 0, 1.5, .78), c: 0x2b3640 });
  parts.push({ g: at(boxG(W + .06, .1, 2.0), 0, 1.86, -.2), c: Y });
  parts.push({ g: at(boxG(W, 1.1, .08), 0, 1.3, -1.22), c: K });
  parts.push({ g: at(boxG(W * .9, .35, .7), 0, .95, -.7), c: 0x5d4037 });
  for (const [x, z] of [[W / 2 - .03, .78], [-W / 2 + .03, .78], [W / 2 - .03, -1.2], [-W / 2 + .03, -1.2]]) parts.push({ g: at(boxG(.06, 1.05, .06), x, 1.33, z), c: K });
  for (const [x, z] of [[0, 1.12], [.6, -.85], [-.6, -.85]]) parts.push({ g: at(wheelG(.27, .18), x, .27, z), c: TYRE });
  return { body: mergeParts(parts), lights: mergeLights([[at(boxG(.22, .16, .05), 0, 1.18, 1.34), 0xfff2c8], [at(boxG(.2, .1, .04), .5, .75, -1.27), 0xff1a1a], [at(boxG(.2, .1, .04), -.5, .75, -1.27), 0xff1a1a]]) };
}
function busGeo(){
  const W = 2.5, L = 12, parts = [], RB = 0xc62828;
  parts.push({ g: at(boxG(W, 1.05, L), 0, 1.0, 0), c: RB });
  parts.push({ g: at(boxG(W + .02, .16, L), 0, 1.58, 0), c: 0xffffff });
  parts.push({ g: at(boxG(W + .02, 1.05, L - .6), 0, 2.2, -.1), c: 0x26313a });
  parts.push({ g: at(boxG(W - .1, 1.0, .05), 0, 2.1, L / 2 - .02), c: 0x26313a });
  parts.push({ g: at(boxG(W, .55, L), 0, 3.0, 0), c: 0xf2f2f2 });
  parts.push({ g: at(boxG(W - .4, .3, 3.5), 0, 3.4, -2), c: 0xbdbdbd });
  for (const z of [3.8, -3.6]) for (const s of [1, -1]) parts.push({ g: at(wheelG(.52, .34), s * (W / 2 - .15), .52, z), c: TYRE });
  return { body: mergeParts(parts), lights: mergeLights([[at(boxG(.4, .2, .05), .85, .8, L / 2), 0xfff2c8], [at(boxG(.4, .2, .05), -.85, .8, L / 2), 0xfff2c8], [at(boxG(.3, .3, .05), .95, 1.0, -L / 2), 0xff1a1a], [at(boxG(.3, .3, .05), -.95, 1.0, -L / 2), 0xff1a1a], [at(boxG(1.6, .22, .05), 0, 2.85, L / 2 + .01), 0xffa000]]) };
}
function scooterGeo(){
  const parts = [], P = 0xffffff, K = 0x1e1e1e, S = 0x262626, J = 0x3949ab, H = 0x212121;
  // Activa-style scooter body (white so instanceColor tints it!)
  parts.push({ g: at(boxG(.48, .26, 1.1), 0, .48, -.28), c: P });     // rear body
  parts.push({ g: at(boxG(.46, .08, .55), 0, .32, .38), c: K });      // floorboard
  parts.push({ g: at(boxG(.46, .66, .22), 0, .68, .66), c: P });      // front apron
  parts.push({ g: at(boxG(.56, .08, .12), 0, 1.04, .6), c: P });      // handlebar cowl
  parts.push({ g: at(boxG(.68, .05, .05), 0, 1.04, .56), c: K });     // handlebars
  parts.push({ g: at(boxG(.38, .14, .78), 0, .72, -.24), c: S });     // seat
  parts.push({ g: at(wheelG(.24, .12), 0, .24, .68), c: TYRE });
  parts.push({ g: at(wheelG(.24, .12), 0, .24, -.64), c: TYRE });
  // Rider seated upright with helmet
  parts.push({ g: at(boxG(.38, .52, .22), 0, 1.16, -.16), c: J });    // torso
  parts.push({ g: at(new THREE.SphereGeometry(.16, 8, 6), 0, 1.56, -.12), c: H }); // helmet
  parts.push({ g: at(boxG(.24, .09, .06), 0, 1.56, .02), c: 0x263238 });          // visor
  parts.push({ g: at(boxG(.12, .42, .12), -.2, .56, .24), c: 0x1e293b });         // legs
  parts.push({ g: at(boxG(.12, .42, .12), .2, .56, .24), c: 0x1e293b });
  parts.push({ g: at(boxG(.1, .1, .52), -.24, 1.16, .24), c: J });                // arms to handlebar
  parts.push({ g: at(boxG(.1, .1, .52), .24, 1.16, .24), c: J });
  return { body: mergeParts(parts), lights: mergeLights([[at(boxG(.18, .12, .05), 0, 1.04, .68), 0xfff4cc], [at(boxG(.16, .1, .04), 0, .64, -.85), 0xff1a1a]]) };
}
function bikeGeo(){
  const parts = [], P = 0xffffff, K = 0x1a1a1a, C = CHROME, J = 0x263238, H = 0x111111;
  // Motorcycle frame, tank, engine, chrome exhaust
  parts.push({ g: at(boxG(.24, .34, .64), 0, .5, .04), c: 0x424242 });  // engine block
  parts.push({ g: at(boxG(.34, .26, .62), 0, .82, .22), c: P });        // fuel tank (tinted)
  parts.push({ g: at(boxG(.3, .14, .76), 0, .74, -.34), c: K });        // seat
  parts.push({ g: at(boxG(.14, .58, .12), 0, .76, .64), c: C });        // front fork
  parts.push({ g: at(boxG(.74, .05, .06), 0, 1.06, .58), c: K });       // handlebars
  parts.push({ g: at(boxG(.09, .09, .95), .2, .38, -.32), c: C });      // chrome silencer
  parts.push({ g: at(wheelG(.31, .13), 0, .31, .76), c: TYRE });
  parts.push({ g: at(wheelG(.31, .13), 0, .31, -.74), c: TYRE });
  // Rider slightly leaned forward with helmet
  parts.push({ g: at(boxG(.4, .54, .24), 0, 1.18, -.16), c: J });       // jacket
  parts.push({ g: at(new THREE.SphereGeometry(.165, 8, 6), 0, 1.58, -.06), c: H }); // helmet
  parts.push({ g: at(boxG(.24, .09, .06), 0, 1.58, .09), c: 0x37474f });            // visor
  parts.push({ g: at(boxG(.13, .46, .14), -.22, .62, .08), c: 0x1a2332 });          // legs
  parts.push({ g: at(boxG(.13, .46, .14), .22, .62, .08), c: 0x1a2332 });
  parts.push({ g: at(boxG(.1, .1, .58), -.26, 1.16, .24), c: J });                  // arms
  parts.push({ g: at(boxG(.1, .1, .58), .26, 1.16, .24), c: J });
  return { body: mergeParts(parts), lights: mergeLights([[at(boxG(.18, .16, .06), 0, .96, .74), 0xfff4cc], [at(boxG(.14, .1, .04), 0, .72, -.8), 0xff1a1a]]) };
}
const VC_MAT = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .25, envMap: ENV, envMapIntensity: .8 });
const LIGHT_MAT = () => new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x9a9a9a, toneMapped: false });
const VEH_LIGHT_MATS = [];

// plate texture
function plateTex(text){ const t = tex(cnv(256, 64, g => { g.fillStyle = '#f5f5f5'; g.fillRect(0, 0, 256, 64); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 58); g.fillStyle = '#1e3a8a'; g.fillRect(6, 6, 26, 52); txt(g, 'IND', 19, 32, 11, '#fff'); txt(g, text, 142, 34, 40, '#111', 210); }), false); return t; }

// cracked windshield texture (for damaged car)
const crackedGlassT = tex(cnv(128, 128, g => {
  g.fillStyle = '#151c23'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(230,245,255,.78)'; g.lineWidth = 1.6;
  const cx = 64, cy = 62;
  for (let i = 0; i < 14; i++){ const a = i * (Math.PI * 2 / 14) + (i % 3) * .12, len = 24 + (i % 4) * 14; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len); g.stroke(); }
  for (const r of [12, 24, 38]){ g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke(); }
}), false);

// player / hero cars (individual meshes)
const CAR_COLORS = [0xc81d25, 0x111317, 0xeeeeee, 0x1565c0, 0xf2b705];
function buildHeroCar(color, plate, opts){
  opts = opts || {};
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const L = opts.L || 4.4, W = opts.W || 1.82;
  const p = opts.suv ? suvParts(L, W) : sedanParts(L, W);
  const paintM = new THREE.MeshStandardMaterial({ color, vertexColors: true, metalness: .55, roughness: .3, envMap: ENV, envMapIntensity: 1.1 });
  const paintParts = p.paint.map(g => ({ g, c: 0xffffff })); if (opts.stripe) paintParts.push(...opts.stripe);
  const paint = new THREE.Mesh(mergeParts(paintParts), paintM);
  const glassM = new THREE.MeshStandardMaterial({ color: GLASS, metalness: .9, roughness: .08, envMap: ENV, envMapIntensity: 1.3 });
  const glass = new THREE.Mesh(mergeParts(p.glass.map(g => ({ g, c: 0xffffff }))), glassM);
  const darkNoWheels = opts.damageable ? p.dark.slice(2, p.dark.length - 4) : p.dark.slice(0, p.dark.length - 4);
  const darkM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 });
  const dark = new THREE.Mesh(mergeParts(darkNoWheels.map(g => ({ g, c: DARKP }))), darkM);
  const lm = LIGHT_MAT(); VEH_LIGHT_MATS.push(lm);
  const lights = new THREE.Mesh(mergeLights(p.lights), lm);
  [paint, glass, dark].forEach(m => { m.castShadow = true; m.receiveShadow = true; body.add(m); }); body.add(lights);
  let dmg = null;
  const origCol = new THREE.Color(color);
  // wheels (created before dmg so dmg can bend a wheel on heavy wreck)
  const tyreG = wheelG(.35, .25), rimG = wheelG(.22, .27); const tyreM = new THREE.MeshStandardMaterial({ color: TYRE, roughness: .9 }), rimM = new THREE.MeshStandardMaterial({ color: CHROME, metalness: .8, roughness: .3, envMap: ENV });
  const spokeG = boxG(.28, .05, .36);
  const wheels = [];
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]){
    const steer = new THREE.Group(), spin = new THREE.Group(); steer.position.set(sx * (W / 2 - .13), .35, sz * (L / 2 - 1.05)); steer.add(spin); root.add(steer);
    const t = new THREE.Mesh(tyreG, tyreM); t.castShadow = true; spin.add(t); spin.add(new THREE.Mesh(rimG, rimM)); const s = new THREE.Mesh(spokeG, rimM); spin.add(s);
    wheels.push({ steer, spin, front: sz > 0 });
  }
  if (opts.damageable){
    const bm = new THREE.MeshStandardMaterial({ color: DARKP, roughness: .65 });
    const engM = new THREE.MeshStandardMaterial({ color: 0x161618, roughness: .95, metalness: .4 });
    const fBump = new THREE.Mesh(boxG(W + .06, .22, .18), bm); fBump.position.set(0, .4, L / 2 - .02); fBump.castShadow = true; body.add(fBump);
    const rBump = new THREE.Mesh(boxG(W + .06, .22, .18), bm); rBump.position.set(0, .4, -L / 2 + .02); rBump.castShadow = true; body.add(rBump);
    // exposed dark engine bay & trunk cavity (visible when hood/trunk pop or tear off)
    const eng = new THREE.Mesh(boxG(W * .66, .26, .95), engM); eng.position.set(0, .86, 1.32); body.add(eng);
    const cav = new THREE.Mesh(boxG(W * .7, .24, .85), engM); cav.position.set(0, .86, -1.65); body.add(cav);
    // hinged hood (bonnet)
    const hoodP = new THREE.Group(); hoodP.position.set(0, 1.0, .82);
    const hood = new THREE.Mesh(boxG(W * .9, .08, 1.24), paintM); hood.position.set(0, 0, .6); hood.castShadow = true; hoodP.add(hood); body.add(hoodP);
    // hinged trunk lid (clearly visible from behind!)
    const trunkP = new THREE.Group(); trunkP.position.set(0, 1.02, -1.25);
    const trunk = new THREE.Mesh(boxG(W * .9, .08, .92), paintM); trunk.position.set(0, 0, -.44); trunk.castShadow = true; trunkP.add(trunk); body.add(trunkP);
    // hinged side doors (left & right)
    const doorL = new THREE.Group(); doorL.position.set(W / 2 + .01, .68, .55);
    const dLm = new THREE.Mesh(boxG(.08, .58, 1.28), paintM); dLm.position.set(0, 0, -.64); dLm.castShadow = true; doorL.add(dLm); body.add(doorL);
    const doorR = new THREE.Group(); doorR.position.set(-W / 2 - .01, .68, .55);
    const dRm = new THREE.Mesh(boxG(.08, .58, 1.28), paintM); dRm.position.set(0, 0, -.64); dRm.castShadow = true; doorR.add(dRm); body.add(doorR);
    dmg = { fBump, rBump, hoodP, trunkP, doorL, doorR, glass, glassM, origCol,
      lost: { f: 0, r: 0, h: 0, t: 0, dl: 0, dr: 0, g: 0 }, cracked: false,
      setColor(c){ this.origCol.set(c); paintM.color.set(c); },
      apply(hp, car){
        const k = clamp(1 - hp / 100, 0, 1);
        const pc = this.origCol.getHex();
        // darken & roughen paint as car gets wrecked/charred
        paintM.roughness = lerp(.3, .92, k);
        paintM.color.copy(this.origCol).multiplyScalar(lerp(1, .38, k * k));
        // body crush/crumple
        body.scale.set(lerp(1, .97, k), lerp(1, .89, k), lerp(1, .92, k));
        const burst = (ox, oz, col, big) => { if (car && typeof debris !== 'undefined') debris.burst(car.x + Math.sin(car.th) * oz + Math.cos(car.th) * ox, car.y + .7, car.z + Math.cos(car.th) * oz - Math.sin(car.th) * ox, big ? 5 : 10, col, big); };
        // windshield crack -> shatter
        const cr = hp < 72;
        if (cr !== this.cracked){ this.cracked = cr; glassM.map = cr ? crackedGlassT : null; glassM.color.set(cr ? 0x9aa8b4 : GLASS); glassM.needsUpdate = true; }
        if (hp < 28 && !this.lost.g){ this.lost.g = 1; glass.visible = false; burst(0, .2, 0xcfe8ff, false); }
        // front bumper
        if (hp < 52 && !this.lost.f){ this.lost.f = 1; fBump.visible = false; burst(0, 2.2, DARKP, true); }
        else if (!this.lost.f){ fBump.visible = true; fBump.rotation.z = hp < 82 ? .18 * (82 - hp) / 30 : 0; fBump.position.y = hp < 82 ? .32 : .4; }
        // rear bumper
        if (hp < 45 && !this.lost.r){ this.lost.r = 1; rBump.visible = false; burst(0, -2.2, DARKP, true); }
        else if (!this.lost.r){ rBump.visible = true; rBump.rotation.z = hp < 75 ? -.18 * (75 - hp) / 30 : 0; rBump.position.y = hp < 75 ? .32 : .4; }
        // hood buckles up -> rips off
        if (hp < 24 && !this.lost.h){ this.lost.h = 1; hoodP.visible = false; burst(0, 1.4, pc, true); }
        else if (!this.lost.h){ hoodP.visible = true; hoodP.rotation.x = hp < 68 ? -clamp((68 - hp) / 60, 0, .75) : 0; hoodP.rotation.z = hp < 50 ? .12 : 0; }
        // trunk pops up -> rips off
        if (hp < 16 && !this.lost.t){ this.lost.t = 1; trunkP.visible = false; burst(0, -1.7, pc, true); }
        else if (!this.lost.t){ trunkP.visible = true; trunkP.rotation.x = hp < 65 ? clamp((65 - hp) / 55, 0, .92) : 0; trunkP.rotation.z = hp < 45 ? -.14 : 0; }
        // doors swing ajar -> tear off
        if (hp < 32 && !this.lost.dr){ this.lost.dr = 1; doorR.visible = false; burst(-1, 0, pc, true); }
        else if (!this.lost.dr){ doorR.visible = true; doorR.rotation.y = hp < 58 ? -clamp((58 - hp) / 45, 0, .65) : 0; }
        if (hp < 18 && !this.lost.dl){ this.lost.dl = 1; doorL.visible = false; burst(1, 0, pc, true); }
        else if (!this.lost.dl){ doorL.visible = true; doorL.rotation.y = hp < 50 ? clamp((50 - hp) / 45, 0, .6) : 0; }
        // bent front wheel axle on heavy damage
        if (wheels[0]) wheels[0].steer.rotation.z = hp < 35 ? .28 : 0;
        if (wheels[1]) wheels[1].steer.rotation.z = hp < 15 ? -.24 : 0;
      },
      reset(){
        for (const k in this.lost) this.lost[k] = 0;
        fBump.visible = rBump.visible = hoodP.visible = trunkP.visible = doorL.visible = doorR.visible = glass.visible = true;
        fBump.rotation.z = rBump.rotation.z = hoodP.rotation.x = hoodP.rotation.z = trunkP.rotation.x = trunkP.rotation.z = doorL.rotation.y = doorR.rotation.y = 0;
        fBump.position.y = rBump.position.y = .4; body.scale.set(1, 1, 1);
        if (wheels[0]) wheels[0].steer.rotation.z = 0; if (wheels[1]) wheels[1].steer.rotation.z = 0;
        this.apply(100);
      }
    };
  }
  if (plate){ const pm = new THREE.MeshBasicMaterial({ map: plateTex(plate) }); const pg = new THREE.PlaneGeometry(.52, .13);
    const f = new THREE.Mesh(pg, pm); f.position.set(0, .45, L / 2 + .1); body.add(f); const b = new THREE.Mesh(pg, pm); b.position.set(0, .55, -L / 2 - .07); b.rotation.y = Math.PI; body.add(b); }
  let bar = null;
  if (opts.lightbar){
    const red = new THREE.MeshBasicMaterial({ color: 0x330000, toneMapped: false }), blue = new THREE.MeshBasicMaterial({ color: 0x000833, toneMapped: false });
    const r = new THREE.Mesh(boxG(.6, .16, .3), red), b = new THREE.Mesh(boxG(.6, .16, .3), blue); r.position.set(.32, 1.78, -.2); b.position.set(-.32, 1.78, -.2); body.add(r); body.add(b);
    bar = { red, blue };
  }
  return { root, body, wheels, paintM, lights: lm, bar, dmg };
}
function suvParts(L, W){
  const h = L / 2;
  return {
    paint: [extrudeSide([[-h, .4], [h, .4], [h + .02, .9], [h - .5, 1.08], [.9, 1.12], [-h + .05, 1.14], [-h, .5]], W, true), at(boxG(W * .94, .08, 2.2), 0, 1.74, -.55)],
    glass: [extrudeSide([[.95, 1.1], [.35, 1.7], [-h + .15, 1.72], [-h + .12, 1.12]], W * .9, false)],
    dark: [at(boxG(W + .06, .26, .18), 0, .5, h), at(boxG(W + .06, .26, .18), 0, .5, -h), at(boxG(W * .6, .2, .04), 0, .8, h + .03),
           ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => at(wheelG(.38, .28), sx * (W / 2 - .12), .38, sz * (h - 1.05)))],
    lights: [[at(boxG(.36, .14, .05), .64, .96, h + .02), 0xfff2c8], [at(boxG(.36, .14, .05), -.64, .96, h + .02), 0xfff2c8],
             [at(boxG(.2, .4, .05), .8, 1.0, -h - .01), 0xff1a1a], [at(boxG(.2, .4, .05), -.8, 1.0, -h - .01), 0xff1a1a]]
  };
}

// ============================== CAR PHYSICS ==============================
class Car {
  constructor(model, o){
    o = o || {};
    this.m = model; this.x = 0; this.z = 0; this.y = 0; this.th = 0; this.vx = 0; this.vz = 0; this.vf = 0; this.vl = 0; this.steer = 0; this.spin = 0;
    this.maxV = o.maxV || 38; this.acc = o.acc || 14; this.brk = o.brk || 28; this.grip = o.grip || 9; this.turn = o.turn || 1; this.mass = o.mass || 1.4; this.armor = o.armor || 1;
    this.ctl = { thr: 0, brk: 0, st: 0, hb: 0, nitro: 0 };
    this.wrot = 0; this.roll = 0; this.pitch = 0; this.impact = 0; this.drift = 0; this.speed = 0; this.r = 1.0; this.off = 1.25;
  }
  place(x, z, th){ this.x = x; this.z = z; this.th = th; this.vx = this.vz = this.vf = this.vl = 0; this.spin = 0; this.y = groundAt(x, z); this.sync(0); }
  step(dt){
    const c = this.ctl, fx = Math.sin(this.th), fz = Math.cos(this.th), rx = -fz, rz = fx;
    let vf = this.vx * fx + this.vz * fz, vl = this.vx * rx + this.vz * rz;
    const nit = c.nitro ? 1 : 0, max = this.maxV * (nit ? 1.3 : 1), acc = this.acc * (nit ? 1.7 : 1);
    if (c.thr > 0){ if (vf < -.3) vf = Math.min(0, vf + this.brk * dt); else if (vf < max) vf += acc * c.thr * dt * clamp(1.2 - vf / max, .12, 1); }
    if (c.brk > 0){ if (vf > .3) vf = Math.max(0, vf - this.brk * dt * c.brk); else if (vf > -10) vf -= 8 * dt * c.brk; }
    if (vf > max) vf -= (vf - max) * 1.2 * dt;
    vf -= vf * (.05 + .0018 * Math.abs(vf)) * dt;
    if (!c.thr && !c.brk){ const rl = 2.2 * dt; vf = Math.abs(vf) < rl ? 0 : vf - Math.sign(vf) * rl; }
    let grip = this.grip;
    if (c.hb){ grip = Math.max(1.2, this.grip * .18); const hbB = 5 * dt; vf = Math.abs(vf) < hbB ? 0 : vf - Math.sign(vf) * hbB; }
    vl *= Math.exp(-grip * dt);
    if (c.hold){ vf = 0; vl = 0; }
    const sp = Math.abs(vf), maxSt = lerp(.62, .2, clamp(sp / 42, 0, 1)) * this.turn;
    this.steer += (c.st * maxSt - this.steer) * Math.min(1, dt * (6.5 + this.turn * 1.2));
    let yaw = -(vf / 2.6) * Math.tan(this.steer) * (c.hb ? 1.4 : 1);
    this.vx = fx * vf + rx * vl; this.vz = fz * vf + rz * vl;
    this.th += (yaw + this.spin) * dt; this.spin *= Math.exp(-4 * dt);
    this.x += this.vx * dt; this.z += this.vz * dt;
    this.vf = vf; this.vl = vl; this.speed = Math.hypot(this.vx, this.vz);
    this.drift = Math.abs(vl) > 3.5 && sp > 9 ? Math.abs(vl) : 0;
    this.impact = resolveCar(this);
    this.y = lerp(this.y, groundAt(this.x, this.z), Math.min(1, dt * 12));
    this.wrot += vf * dt / .35;
    this.roll = lerp(this.roll, clamp(-yaw * vf * .012, -.09, .09), Math.min(1, dt * 6));
    this.pitch = lerp(this.pitch, clamp((c.brk && vf > 1 ? .045 : 0) - (c.thr && vf < max * .6 ? .025 : 0), -.05, .05), Math.min(1, dt * 5));
  }
  sync(){
    const m = this.m; m.root.position.set(this.x, this.y, this.z); m.root.rotation.y = this.th;
    m.body.rotation.z = this.roll; m.body.rotation.x = this.pitch;
    for (const w of m.wheels){ w.spin.rotation.x = this.wrot; if (w.front) w.steer.rotation.y = this.steer * 1.0; }
  }
}
// circle index for trees / poles / cows
const CGRID = new Map();
function indexCircles(){ CGRID.clear(); for (const c of circles){ const k = Math.floor(c.x / CELL) * 1000 + Math.floor(c.z / CELL); if (!CGRID.has(k)) CGRID.set(k, []); CGRID.get(k).push(c); } }
const DYN_CIRCLES = [];   // moving obstacles (cows)
const _tb = [];
function hitVel(car, nx, nz){ const vn = car.vx * nx + car.vz * nz; if (vn < 0){ car.vx -= nx * vn * 1.3; car.vz -= nz * vn * 1.3; const k = vn < -4 ? .85 : .97; car.vx *= k; car.vz *= k; return -vn; } return 0; }
function pushCircle(car, cx, cz, r, ox, oz, or, o){
  const dx = cx - ox, dz = cz - oz, d2 = dx * dx + dz * dz, rs = r + or; if (d2 >= rs * rs) return [0, cx, cz];
  const d = Math.sqrt(d2) || .001, nx = dx / d, nz = dz / d, pen = rs - d; car.x += nx * pen; car.z += nz * pen;
  const im = hitVel(car, nx, nz); car.spin += o * (Math.sin(car.th) * nz - Math.cos(car.th) * nx) * im * .06; return [im, cx + nx * pen, cz + nz * pen];
}
function resolveCar(car){
  let impact = 0; const fx = Math.sin(car.th), fz = Math.cos(car.th), r = car.r;
  for (const o of [car.off, -car.off]){
    let cx = car.x + fx * o, cz = car.z + fz * o;
    queryBoxes(cx, cz, r + .5, _tb);
    for (const b of _tb){
      const px = clamp(cx, b.x0, b.x1), pz = clamp(cz, b.z0, b.z1); const dx = cx - px, dz = cz - pz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      let d = Math.sqrt(d2), nx, nz;
      if (d < 1e-4){ const l = cx - b.x0, rg = b.x1 - cx, t = cz - b.z0, bt = b.z1 - cz, m = Math.min(l, rg, t, bt);
        if (m === l){ nx = -1; nz = 0; d = -l; } else if (m === rg){ nx = 1; nz = 0; d = -rg; } else if (m === t){ nx = 0; nz = -1; d = -t; } else { nx = 0; nz = 1; d = -bt; } }
      else { nx = dx / d; nz = dz / d; }
      const pen = r - d; car.x += nx * pen; car.z += nz * pen; cx += nx * pen; cz += nz * pen;
      const im = hitVel(car, nx, nz); car.spin += o * (fx * nz - fz * nx) * im * .05; impact = Math.max(impact, im);
    }
    const kx = Math.floor(cx / CELL), kz = Math.floor(cz / CELL);
    for (let a = kx - 1; a <= kx + 1; a++) for (let b = kz - 1; b <= kz + 1; b++){ const l = CGRID.get(a * 1000 + b); if (!l) continue;
      for (const c of l){ const res = pushCircle(car, cx, cz, r, c.x, c.z, c.r, o); if (res[0] || res[1] !== cx){ impact = Math.max(impact, res[0]); cx = res[1]; cz = res[2]; } } }
    for (const c of DYN_CIRCLES){ if (Math.abs(c.x - cx) > 4 || Math.abs(c.z - cz) > 4) continue; const res = pushCircle(car, cx, cz, r, c.x, c.z, c.r, o); if (res[0] > 0){ impact = Math.max(impact, res[0]); if (car.isPlayer) c.bumped = res[0]; } cx = res[1]; cz = res[2]; }
  }
  if (car.x < -EDGE){ car.x = -EDGE; impact = Math.max(impact, hitVel(car, 1, 0)); } if (car.x > EDGE){ car.x = EDGE; impact = Math.max(impact, hitVel(car, -1, 0)); }
  if (car.z < -EDGE){ car.z = -EDGE; impact = Math.max(impact, hitVel(car, 0, 1)); } if (car.z > EDGE){ car.z = EDGE; impact = Math.max(impact, hitVel(car, 0, -1)); }
  return impact;
}
// AI driver: steer towards (tx,tz) with a speed target
function aiDrive(car, tx, tz, vt, dt){
  const fx = Math.sin(car.th), fz = Math.cos(car.th); let dx = tx - car.x, dz = tz - car.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
  const cross = fx * dz - fz * dx, dot = fx * dx + fz * dz, a = Math.atan2(cross, dot);
  const c = car.ctl; car.ai = car.ai || { stuck: 0, rev: 0 };
  if (car.ai.rev > 0){ car.ai.rev -= dt; c.thr = 0; c.brk = 1; c.st = -Math.sign(a || 1); c.hb = 0; return; }
  c.st = clamp(a * 2.2, -1, 1);
  const vWant = Math.min(vt, Math.abs(a) > 1.2 ? 8 : vt);
  c.thr = car.vf < vWant ? 1 : 0; c.brk = car.vf > vWant + 3 ? 1 : 0; c.hb = Math.abs(a) > 1.0 && car.vf > 14 ? 1 : 0; c.nitro = 0;
  if (c.thr && car.speed < 1.2) car.ai.stuck += dt; else car.ai.stuck = Math.max(0, car.ai.stuck - dt * 2);
  if (car.ai.stuck > 1.3){ car.ai.stuck = 0; car.ai.rev = 1.1; }
}
// graph routing on real Indore road network (Dijkstra)
function nearestNode(x, z){
  let best = 0, bd = 1e18;
  for (let i = 0; i < NODES.length; i++){ const d = (NODES[i][0] - x) ** 2 + (NODES[i][1] - z) ** 2; if (d < bd){ bd = d; best = i; } }
  return best;
}
function routeTo(fx, fz, tx, tz){
  const s = nearestNode(fx, fz), g = nearestNode(tx, tz);
  if (s === g) return [[tx, tz]];
  const n = NODES.length, dist = new Float64Array(n).fill(1e18), prev = new Int16Array(n).fill(-1), vis = new Uint8Array(n);
  dist[s] = 0;
  for (let it = 0; it < n; it++){
    let u = -1, best = 1e18;
    for (let i = 0; i < n; i++) if (!vis[i] && dist[i] < best){ best = dist[i]; u = i; }
    if (u === -1 || u === g) break;
    vis[u] = 1;
    for (const e of ADJ[u]){ const nd = dist[u] + e.L; if (nd < dist[e.to]){ dist[e.to] = nd; prev[e.to] = u; } }
  }
  const chain = []; let cur = g;
  while (cur !== -1){ chain.push(cur); if (cur === s) break; cur = prev[cur]; }
  chain.reverse();
  const pts = chain.map(i => [NODES[i][0], NODES[i][1]]);
  pts.push([tx, tz]);
  // drop first node if we are already past it toward the second (prevents backtracking U-turn glitches)
  while (pts.length > 2){
    const [p0, p1] = pts;
    const vx = p1[0] - p0[0], vz = p1[1] - p0[1], l2 = vx * vx + vz * vz || 1;
    const proj = ((fx - p0[0]) * vx + (fz - p0[1]) * vz) / l2;
    const d0 = Math.hypot(p0[0] - fx, p0[1] - fz);
    if ((proj > 0 && proj < 1.15) || d0 < 22) pts.shift(); else break;
  }
  return pts;
}

// ============================== TRAFFIC ==============================
const TRAFFIC = [];
const TCOLS = [0xffffff, 0xd8d8d8, 0x9e9e9e, 0x263238, 0xb71c1c, 0x1565c0, 0x6d4c41, 0xfafafa, 0x37474f, 0x8d6e63, 0x2e7d32, 0xf5f5f5];
const TTYPES = {
  car: { L: 4.3, circ: [[1.2, 1.0], [-1.2, 1.0]], vmin: 11, vmax: 15 },
  auto: { L: 2.7, circ: [[.6, .85], [-.6, .85]], vmin: 8, vmax: 10.5 },
  scooter: { L: 2.0, circ: [[.45, .52], [-.45, .52]], vmin: 9.5, vmax: 14 },
  bike: { L: 2.1, circ: [[.5, .52], [-.5, .52]], vmin: 12, vmax: 17 },
  bus: { L: 12, circ: [[4.5, 1.35], [1.5, 1.35], [-1.5, 1.35], [-4.5, 1.35]], vmin: 9, vmax: 12 },
};
const TMESH = {};
function buildTraffic(){
  const counts = LOWQ ? { scooter: 14, bike: 12, car: 9, auto: 6, bus: 2 } : { scooter: 24, bike: 20, car: 16, auto: 10, bus: 3 };
  const geos = { car: trafficSedanGeo(), auto: autoGeo(), scooter: scooterGeo(), bike: bikeGeo(), bus: busGeo() };
  const bikeCols = [0xf5f5f5, 0xd32f2f, 0x1976d2, 0x263238, 0x757575, 0x00897b, 0xf9a825, 0x5d4037];
  for (const k in counts){
    const n = counts[k], body = new THREE.InstancedMesh(geos[k].body, VC_MAT(), n), lm = LIGHT_MAT(); VEH_LIGHT_MATS.push(lm);
    const lights = new THREE.InstancedMesh(geos[k].lights, lm, n);
    body.castShadow = true; body.receiveShadow = true; body.frustumCulled = false; lights.frustumCulled = false;
    const c = new THREE.Color();
    for (let i = 0; i < n; i++){
      c.set(k === 'car' ? TCOLS[i % TCOLS.length] : (k === 'scooter' || k === 'bike') ? bikeCols[i % bikeCols.length] : 0xffffff);
      body.setColorAt(i, c);
    }
    scene.add(body); scene.add(lights); TMESH[k] = { body, lights };
    for (let i = 0; i < n; i++) TRAFFIC.push({ type: k, idx: i, x: 0, z: 0, th: 0, v: 0, from: 0, to: 1, nxt: 2, s: 0, stop: 0, nm: 0, vmax: rr(TTYPES[k].vmin, TTYPES[k].vmax, Math.random), spawned: false });
  }
}
function pickNext(t){
  if (t.type === 'bus'){
    const idx = AB_CHAIN.indexOf(t.to);
    const opts = [];
    if (idx > 0) opts.push(AB_CHAIN[idx - 1]);
    if (idx >= 0 && idx < AB_CHAIN.length - 1) opts.push(AB_CHAIN[idx + 1]);
    const fwd = opts.filter(n => n !== t.from);
    return fwd.length ? fwd[0] : (opts[0] ?? t.from);
  }
  const opts = ADJ[t.to].map(e => e.to).filter(n => n !== t.from);
  return opts.length ? pick(opts) : t.from;
}
function edgeLen(a, b){ const e = EDGE_MAP.get(a + ',' + b); return e ? e.L : Math.hypot(NODES[b][0] - NODES[a][0], NODES[b][1] - NODES[a][1]) || 1; }
function lanePt(a, b, s, out){
  const ax = NODES[a][0], az = NODES[a][1], bx = NODES[b][0], bz = NODES[b][1];
  const L = Math.hypot(bx - ax, bz - az) || 1, dx = (bx - ax) / L, dz = (bz - az) / L, lane = 4;
  out[0] = ax + dx * s + dz * lane; out[1] = az + dz * s - dx * lane; out[2] = dx; out[3] = dz; return out;
}
const _lp = [0, 0, 0, 0];
function spawnTraffic(t, px, pz, minD, maxD){
  for (let tries = 0; tries < 36; tries++){
    let from, to;
    if (t.type === 'bus'){
      const j = Math.floor(Math.random() * (AB_CHAIN.length - 1));
      from = AB_CHAIN[j]; to = AB_CHAIN[j + 1];
      if (Math.random() < .5) [from, to] = [to, from];
    } else {
      const e = EDGES[Math.floor(Math.random() * EDGES.length)];
      from = e[0]; to = e[1]; if (Math.random() < .5) [from, to] = [to, from];
    }
    const L = edgeLen(from, to), s = rr(Math.min(14, L * .2), Math.max(L - 14, L * .8), Math.random);
    lanePt(from, to, s, _lp);
    const d = Math.hypot(_lp[0] - px, _lp[1] - pz); if (d < minD || d > maxD) continue;
    if (TRAFFIC.some(o => o !== t && o.spawned && Math.abs(o.x - _lp[0]) < 14 && Math.abs(o.z - _lp[1]) < 14)) continue;
    t.from = from; t.to = to; t.s = s; t.x = _lp[0]; t.z = _lp[1]; t.th = Math.atan2(_lp[2], _lp[3]); t.v = t.vmax * .7; t.nxt = pickNext(t); t.spawned = true; t.stop = 0; t.nm = 0; return true;
  }
  return false;
}
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p3 = new V3(), _s3 = new V3(1, 1, 1), _yAxis = new V3(0, 1, 0);
function stepTraffic(dt, bodies){
  const px = bodies[0].x, pz = bodies[0].z;
  for (const t of TRAFFIC){
    if (!t.spawned || Math.hypot(t.x - px, t.z - pz) > 290){ spawnTraffic(t, px, pz, t.spawned ? 140 : 25, 250); }
    if (!t.spawned) continue;
    const fx = Math.sin(t.th), fz = Math.cos(t.th);
    const L = edgeLen(t.from, t.to);
    // speed target
    let vt = t.vmax;
    const a1 = Math.atan2(NODES[t.to][0] - NODES[t.from][0], NODES[t.to][1] - NODES[t.from][1]);
    const a2 = Math.atan2(NODES[t.nxt][0] - NODES[t.to][0], NODES[t.nxt][1] - NODES[t.to][1]);
    const turning = Math.abs(angDiff(a1, a2)) > .42;
    if (turning && L - t.s < 22) vt = Math.min(vt, 6.5);
    const look = t.type === 'bus' ? 18 : 13;
    for (const o of TRAFFIC){ if (o === t || !o.spawned) continue; const dx = o.x - t.x, dz = o.z - t.z; if (Math.abs(dx) > 22 || Math.abs(dz) > 22) continue; const al = dx * fx + dz * fz; if (al <= 0 || al > look + 4) continue; const la = Math.abs(dx * fz - dz * fx); if (la < 2.3){ const gap = al - (TTYPES[o.type].L + TTYPES[t.type].L) / 2; vt = Math.min(vt, Math.max(0, (gap - 2) * 1.1)); } }
    for (const o of bodies){ if (!o) continue; const dx = o.x - t.x, dz = o.z - t.z; if (Math.abs(dx) > 25 || Math.abs(dz) > 25) continue; const al = dx * fx + dz * fz; if (al <= 0 || al > look + 6) continue; const la = Math.abs(dx * fz - dz * fx); if (la < 2.8) vt = Math.min(vt, Math.max(0, (al - TTYPES[t.type].L / 2 - 4) * 1.0)); }
    if (t.stop > 0){ t.stop -= dt; vt = 0; }
    t.v += clamp(vt - t.v, -12 * dt, 4 * dt);
    // advance along rail
    t.s += t.v * dt;
    let curL = L;
    if (t.s >= curL){ t.s -= curL; t.from = t.to; t.to = t.nxt; t.nxt = pickNext(t); curL = edgeLen(t.from, t.to); }
    // carrot
    const cs = t.s + Math.max(5, t.v * .6);
    if (cs <= curL) lanePt(t.from, t.to, cs, _lp); else lanePt(t.to, t.nxt, cs - curL, _lp);
    const want = Math.atan2(_lp[0] - t.x, _lp[1] - t.z), da = angDiff(t.th, want);
    t.th += clamp(da, -Math.max(.6, t.v / 4.5) * dt, Math.max(.6, t.v / 4.5) * dt);
    // move along heading, but keep close to the rail point
    lanePt(t.from, t.to, Math.min(t.s, curL), _lp);
    t.x += Math.sin(t.th) * t.v * dt; t.z += Math.cos(t.th) * t.v * dt;
    const ex = _lp[0] - t.x, ez = _lp[1] - t.z; t.x += ex * Math.min(1, dt * .8); t.z += ez * Math.min(1, dt * .8);
    // write instance
    const tm = TMESH[t.type]; _q.setFromAxisAngle(_yAxis, t.th); _p3.set(t.x, 0, t.z); _m4.compose(_p3, _q, _s3); tm.body.setMatrixAt(t.idx, _m4); tm.lights.setMatrixAt(t.idx, _m4);
  }
  for (const k in TMESH){ TMESH[k].body.instanceMatrix.needsUpdate = true; TMESH[k].lights.instanceMatrix.needsUpdate = true; }
}
// dynamic car vs traffic collisions; returns {impact, near}
function carVsTraffic(car, isPlayer, cb){
  const fx = Math.sin(car.th), fz = Math.cos(car.th);
  for (const t of TRAFFIC){
    if (!t.spawned) continue; const dx0 = t.x - car.x, dz0 = t.z - car.z; if (Math.abs(dx0) > 12 || Math.abs(dz0) > 12){ if (t.nm === 1 && isPlayer){ t.nm = 0; cb && cb('near', t); } else if (Math.abs(dx0) > 16 || Math.abs(dz0) > 16) t.nm = 0; continue; }
    const tfx = Math.sin(t.th), tfz = Math.cos(t.th); let minGap = 99, hit = 0;
    for (const [to, tr] of TTYPES[t.type].circ){ const ox = t.x + tfx * to, oz = t.z + tfz * to;
      for (const o of [car.off, -car.off]){ const cx = car.x + fx * o, cz = car.z + fz * o; const g = Math.hypot(cx - ox, cz - oz) - car.r - tr; minGap = Math.min(minGap, g);
        if (g < 0){ const res = pushCircle(car, cx, cz, car.r, ox, oz, tr, o); hit = Math.max(hit, res[0] + .01); } } }
    if (hit){ t.stop = 2.5; t.v = 0; if (t.nm !== 2 && isPlayer && cb) cb('hit', t, hit); t.nm = 2; car.impact = Math.max(car.impact, hit); }
    else if (isPlayer && minGap < 1.3 && car.speed > 15 && t.nm === 0) t.nm = 1;
  }
}
function carVsCar(a, b){
  const afx = Math.sin(a.th), afz = Math.cos(a.th), bfx = Math.sin(b.th), bfz = Math.cos(b.th); let im = 0;
  if (Math.abs(a.x - b.x) > 8 || Math.abs(a.z - b.z) > 8) return 0;
  const ma = a.mass || 1.4, mb = b.mass || 1.4, wa = mb / (ma + mb), wb = ma / (ma + mb);
  for (const oa of [a.off, -a.off]) for (const ob of [b.off, -b.off]){
    const ax = a.x + afx * oa, az = a.z + afz * oa, bx = b.x + bfx * ob, bz = b.z + bfz * ob; let dx = ax - bx, dz = az - bz; const d = Math.hypot(dx, dz), rs = a.r + b.r;
    if (d < rs && d > 1e-3){ dx /= d; dz /= d; const pen = rs - d; a.x += dx * pen * wa; a.z += dz * pen * wa; b.x -= dx * pen * wb; b.z -= dz * pen * wb;
      const rv = (a.vx - b.vx) * dx + (a.vz - b.vz) * dz; if (rv < 0){ const j = -rv * 1.15; a.vx += dx * j * wa; a.vz += dz * j * wa; b.vx -= dx * j * wb; b.vz -= dz * j * wb; im = Math.max(im, -rv * wa * 1.8); } }
  }
  return im;
}

// ============================== CAMERA ==============================
const CAM = { yaw: 0, mode: 0, shake: 0, pos: new V3(0, 5, -10), look: new V3(), fov: 62, init: false };
function camBlocked(x, z, y){ queryBoxes(x, z, .1, _tb); for (const b of _tb) if (b.h && y < b.h && x > b.x0 - .3 && x < b.x1 + .3 && z > b.z0 - .3 && z < b.z1 + .3) return true; return false; }
function updateCamera(dt, car, nitroOn){
  const sp = car.speed;
  if (!CAM.init){ CAM.yaw = car.th; CAM.init = true; CAM.pos.set(car.x - Math.sin(car.th) * 7, car.y + 3, car.z - Math.cos(car.th) * 7); }
  CAM.yaw += angDiff(CAM.yaw, car.th) * Math.min(1, dt * (2.6 + sp * .06));
  const fx = Math.sin(CAM.yaw), fz = Math.cos(CAM.yaw);
  let fovT = 60 + clamp(sp, 0, 50) * .32 + (nitroOn ? 9 : 0);
  if (CAM.mode === 2){
    const cfx = Math.sin(car.th), cfz = Math.cos(car.th);
    CAM.pos.set(car.x + cfx * .1, car.y + 1.32, car.z + cfz * .1); CAM.look.set(car.x + cfx * 20, car.y + 1.0, car.z + cfz * 20); fovT += 6;
  } else {
    const far = CAM.mode === 1;
    let dist = (far ? 10.5 : 6.6) + sp * .05, h = (far ? 4.2 : 2.4) + sp * .012;
    let tx = car.x - fx * dist, tz = car.z - fz * dist, ty = car.y + h;
    for (let k = 1; k <= 10; k++){ const t = k / 10, sx = lerp(car.x, tx, t), sz = lerp(car.z, tz, t), sy = lerp(car.y + 1.4, ty, t); if (camBlocked(sx, sz, sy)){ const tt = Math.max(.15, (k - 1.5) / 10); tx = lerp(car.x, tx, tt); tz = lerp(car.z, tz, tt); ty = lerp(car.y + 1.6, ty, tt) + .6; break; } }
    const k = Math.min(1, dt * 12); CAM.pos.x = lerp(CAM.pos.x, tx, k); CAM.pos.z = lerp(CAM.pos.z, tz, k); CAM.pos.y = lerp(CAM.pos.y, ty, Math.min(1, dt * 6));
    CAM.look.set(car.x + fx * 3.5, car.y + 1.15, car.z + fz * 3.5);
  }
  CAM.fov = lerp(CAM.fov, fovT, Math.min(1, dt * 3)); camera.fov = CAM.fov; camera.updateProjectionMatrix();
  camera.position.copy(CAM.pos);
  if (CAM.shake > 0){ camera.position.x += (Math.random() - .5) * CAM.shake; camera.position.y += (Math.random() - .5) * CAM.shake; CAM.shake = Math.max(0, CAM.shake - dt * 2.2); }
  if (nitroOn && CAM.mode !== 2){ camera.position.x += (Math.random() - .5) * .04; camera.position.y += (Math.random() - .5) * .04; }
  camera.lookAt(CAM.look);
}

// ============================== SMOKE / DUST PARTICLES ==============================
const SMOKE_N = 90;
const smoke = (() => {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(SMOKE_N * 3), al = new Float32Array(SMOKE_N), sz = new Float32Array(SMOKE_N);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('alpha', new THREE.BufferAttribute(al, 1)); g.setAttribute('size', new THREE.BufferAttribute(sz, 1));
  const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: smokeT }, scale: { value: 500 }, tint: { value: new THREE.Color(1, 1, 1) } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute float alpha; attribute float size; varying float vA; uniform float scale; void main(){ vA = alpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * scale / max(.5,-mv.z); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; uniform vec3 tint; varying float vA; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(tint * t.rgb, t.a * vA); }' });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 3;
  const P = []; for (let i = 0; i < SMOKE_N; i++) P.push({ life: 0, max: 1, x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, s: 1 });
  let head = 0;
  return { pts, mat,
    emit(x, y, z, vx, vy, vz, s, life){ const p = P[head]; head = (head + 1) % SMOKE_N; Object.assign(p, { x, y, z, vx, vy, vz, s, life, max: life }); },
    step(dt){ for (let i = 0; i < SMOKE_N; i++){ const p = P[i]; if (p.life > 0){ p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.s += dt * 1.6; }
      pos[i * 3] = p.x; pos[i * 3 + 1] = p.life > 0 ? p.y : -50; pos[i * 3 + 2] = p.z; al[i] = p.life > 0 ? (p.life / p.max) * .55 : 0; sz[i] = p.s; }
      g.attributes.position.needsUpdate = true; g.attributes.alpha.needsUpdate = true; g.attributes.size.needsUpdate = true;
      mat.uniforms.scale.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)); }
  };
})();

// ============================== CRASH DEBRIS & SPARKS ==============================
const debris = (() => {
  const N = 60, mesh = new THREE.InstancedMesh(boxG(.28, .12, .22), new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
  mesh.frustumCulled = false;
  const P = [], d = new THREE.Object3D(), tc = new THREE.Color();
  for (let i = 0; i < N; i++){ P.push({ life: 0, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, vr: 0, sx: 1, sy: 1, sz: 1 }); mesh.setColorAt(i, tc.set(0xffaa00)); }
  let head = 0;
  return { mesh,
    burst(x, y, z, n, col, big){
      for (let k = 0; k < n; k++){
        const p = P[head]; head = (head + 1) % N;
        const a = Math.random() * 6.28, sp = rr(big ? 4 : 3, big ? 11 : 9, Math.random);
        const isSpark = !big && (k % 2 === 0);
        Object.assign(p, { x, y: y + .2, z, vx: Math.cos(a) * sp, vy: rr(2.5, big ? 7.5 : 6, Math.random), vz: Math.sin(a) * sp, rx: Math.random() * 6, ry: Math.random() * 6, vr: rr(4, 14, Math.random),
          sx: big ? 2.6 : (isSpark ? .45 : 1.1), sy: big ? .9 : (isSpark ? .45 : .7), sz: big ? 1.0 : (isSpark ? .45 : 1.1), life: isSpark ? rr(.35, .65, Math.random) : rr(1.2, 2.4, Math.random) });
        mesh.setColorAt(head === 0 ? N - 1 : head - 1, tc.set(isSpark ? (Math.random() < .5 ? 0xffeb3b : 0xff7043) : (col || 0x333333)));
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    step(dt){
      let any = false;
      for (let i = 0; i < N; i++){
        const p = P[i];
        if (p.life > 0){
          any = true; p.life -= dt; p.vy -= 18 * dt;
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rx += p.vr * dt; p.ry += p.vr * .7 * dt;
          if (p.y < .08){ p.y = .08; p.vy = -p.vy * .35; p.vx *= .75; p.vz *= .75; }
          d.position.set(p.x, p.y, p.z); d.rotation.set(p.rx, p.ry, 0); d.scale.set(p.sx, p.sy, p.sz);
        } else { d.position.set(0, -50, 0); d.scale.set(0, 0, 0); }
        d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
      }
      if (any) mesh.instanceMatrix.needsUpdate = true;
    }
  };
})();

// ============================== PLAYABLE ON-FOOT CHARACTER (BHIYA) ==============================
function buildPlayerChar(){
  const root = new THREE.Group();
  const m = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78 });
  const torso = new THREE.Mesh(mergeParts([
    { g: at(boxG(.44, .56, .24), 0, .28, 0), c: 0xff6f00 }, // saffron Indori jacket/shirt
    { g: at(boxG(.46, .08, .25), 0, .02, 0), c: 0x222222 },
    { g: at(new THREE.CylinderGeometry(.065, .075, .12, 6), 0, .6, 0), c: 0xb07546 },
    { g: at(new THREE.SphereGeometry(.145, 10, 8), 0, .76, 0), c: 0xb07546 },
    { g: at(new THREE.SphereGeometry(.155, 10, 6, 0, Math.PI * 2, 0, Math.PI * .58), 0, .78, -.01), c: 0x1a1410 },
    { g: at(boxG(.19, .05, .04), 0, .77, .135), c: 0x111111 } // cool sunglasses
  ]), m());
  torso.position.y = .84; torso.castShadow = true; root.add(torso);
  const legG = mergeParts([{ g: at(boxG(.16, .74, .17), 0, -.37, 0), c: 0x1a2639 }, { g: at(boxG(.16, .10, .25), 0, -.79, .04), c: 0xeeeeee }]);
  const armG = mergeParts([{ g: at(boxG(.13, .26, .14), 0, -.13, 0), c: 0xff6f00 }, { g: at(boxG(.10, .30, .12), 0, -.41, 0), c: 0xb07546 }]);
  const legL = new THREE.Mesh(legG, m()), legR = new THREE.Mesh(legG, m()), armL = new THREE.Mesh(armG, m()), armR = new THREE.Mesh(armG, m());
  legL.position.set(-.11, .84, 0); legR.position.set(.11, .84, 0);
  armL.position.set(-.28, 1.32, 0); armR.position.set(.28, 1.32, 0);
  [legL, legR, armL, armR].forEach(p => { p.castShadow = true; root.add(p); });
  root.visible = false; scene.add(root);
  return { root, legL, legR, armL, armR,
    sync(x, y, z, th, sp, t, atk){
      const sw = sp > .3 ? Math.sin(t * (sp > 6 ? 13 : 9)) * (sp > 6 ? .85 : .55) : 0;
      let lL = sw, lR = -sw, aL = -sw * .85, aR = sw * .85, twist = 0, lean = 0;
      if (atk && atk.t > 0){
        const k = Math.sin((1 - atk.t / atk.dur) * Math.PI); // smooth 0 -> 1 -> 0 snap
        if (atk.type === 'punch'){
          if (atk.side > 0){ aR = -1.75 * k; aL = .45 * k; twist = -.38 * k; }
          else { aL = -1.75 * k; aR = .45 * k; twist = .38 * k; }
          lean = .14 * k;
        } else {
          lR = -1.6 * k; lL = .25 * k; aL = -.65 * k; aR = .65 * k; lean = -.22 * k;
        }
      }
      root.position.set(x, y + Math.abs(sw) * .05, z);
      root.rotation.set(lean, th + twist, 0);
      legL.rotation.x = lL; legR.rotation.x = lR; armL.rotation.x = aL; armR.rotation.x = aR;
    }
  };
}

// ============================== DRIVABLE VEHICLE FACTORY ==============================
const VEH_SPECS = {
  sports:  { kind: 'sports',  name: 'MP09 Turbo GT 🏎️', trait: '⚡ Fast & Agile • Fragile', maxV: 50, acc: 21, brk: 34, grip: 12.2, turn: 1.15, armor: 1.28, mass: 1.1, r: 1.0, off: 1.3 },
  sedan:   { kind: 'sedan',   name: 'MP09 Sedan 🚗',    trait: '⚖️ Balanced All-Rounder',   maxV: 39, acc: 14.5, brk: 28, grip: 9.2, turn: 1.0, armor: 1.0, mass: 1.4, r: 1.0, off: 1.25 },
  suv:     { kind: 'suv',     name: 'MP09 Thar SUV 🚙', trait: '🛡️ Strong & Heavy • Tough', maxV: 36, acc: 13, brk: 26, grip: 8.5, turn: .9, armor: .52, mass: 2.4, r: 1.05, off: 1.35 },
  police:  { kind: 'police',  name: 'Police SUV 🚓',    trait: '🚨 Fast & Armored',         maxV: 44, acc: 17.5, brk: 32, grip: 10.5, turn: 1.05, armor: .55, mass: 2.2, r: 1.05, off: 1.35 },
  bike:    { kind: 'bike',    name: 'MP09 Bullet 🏍️',   trait: '🏍️ Quick & Nimble • Fragile', maxV: 43, acc: 20, brk: 32, grip: 12.5, turn: 1.4, armor: 1.55, mass: .55, r: .58, off: .52 },
  scooter: { kind: 'scooter', name: 'Indori Activa 🛵', trait: '🛵 Easy Weave • Light',     maxV: 31, acc: 16, brk: 26, grip: 11.8, turn: 1.5, armor: 1.6, mass: .45, r: .55, off: .48 },
  auto:    { kind: 'auto',    name: 'Indori Auto 🛺',   trait: '🌀 Slow • Sharp Turns',     maxV: 25, acc: 15, brk: 24, grip: 11, turn: 1.45, armor: 1.45, mass: .65, r: .85, off: .7 },
  bus:     { kind: 'bus',     name: 'Indore iBus 🚌',   trait: '🦏 Slow • Unstoppable Tank', maxV: 27, acc: 8, brk: 19, grip: 6.8, turn: .62, armor: .3, mass: 4.5, r: 1.35, off: 3.6 },
};
function buildDrivable(kind, color, plate){
  const k = kind === 'car' ? 'sedan' : (VEH_SPECS[kind] ? kind : 'sedan');
  const spec = Object.assign({}, VEH_SPECS[k]);
  if (k === 'sports'){
    const stripe = [
      { g: at(boxG(.34, .03, 4.15), 0, 1.01, 0), c: 0xffffff },
      { g: at(boxG(1.75, .08, .28), 0, 1.18, -2.02), c: 0x181818 },
      { g: at(boxG(.09, .24, .14), .62, 1.04, -2.02), c: 0x181818 },
      { g: at(boxG(.09, .24, .14), -.62, 1.04, -2.02), c: 0x181818 },
    ];
    const m = buildHeroCar(color ?? 0xff6d00, plate || 'MP09 TURBO', { L: 4.5, W: 1.9, stripe, damageable: true });
    scene.add(m.root); return { model: m, spec };
  }
  if (k === 'sedan'){
    const m = buildHeroCar(color ?? 0xc81d25, plate || 'MP09 BHIYA', { damageable: true });
    scene.add(m.root); return { model: m, spec };
  }
  if (k === 'police' || k === 'suv'){
    const isCop = k === 'police';
    const stripe = isCop ? [{ g: at(boxG(1.96, .16, 4.2), 0, .82, 0), c: 0x1565c0 }] : null;
    const m = buildHeroCar(isCop ? 0xf5f5f5 : (color ?? 0x1565c0), plate || (isCop ? 'MP09 POLICE' : 'MP09 THAR'), { suv: true, L: 4.6, W: 1.9, lightbar: isCop, stripe, damageable: true });
    scene.add(m.root); return { model: m, spec };
  }
  const g = k === 'auto' ? autoGeo() : k === 'scooter' ? scooterGeo() : k === 'bike' ? bikeGeo() : busGeo();
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const bm = new THREE.Mesh(g.body, VC_MAT()); bm.castShadow = bm.receiveShadow = true;
  if (k === 'scooter' || k === 'bike') bm.material.color.set(color ?? 0xe53935);
  body.add(bm);
  const lm = LIGHT_MAT(); VEH_LIGHT_MATS.push(lm);
  const lights = new THREE.Mesh(g.lights, lm); body.add(lights);
  scene.add(root);
  const dmg = {
    apply(hp){ const k = clamp(1 - hp / 100, 0, 1); bm.material.color.setScalar(lerp(1, .35, k * k)); bm.material.roughness = lerp(.45, .95, k); body.scale.set(lerp(1, .95, k), lerp(1, .86, k), lerp(1, .9, k)); },
    reset(){ this.apply(100); }
  };
  return { model: { root, body, wheels: [], paintM: bm.material, lights: lm, bar: null, dmg }, spec };
}
