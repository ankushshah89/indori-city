
// ============================== ENV MAP (GTA-style glossy car reflections) ==============================
let ENV = null;
try {
  const es = new THREE.Scene();
  const sg = new THREE.SphereGeometry(20, 32, 16), sc = [];
  const sp = sg.attributes.position;
  for (let i = 0; i < sp.count; i++){
    const y = sp.getY(i) / 20;
    const c = new THREE.Color();
    if (y > 0.08) c.setRGB(lerp(.85, .28, y), lerp(.92, .52, y), lerp(1.0, .92, y));
    else if (y > -0.04) c.setRGB(1.15, 1.08, .96); // crisp bright horizon reflection band
    else c.setRGB(lerp(.24, .12, -y), lerp(.22, .11, -y), lerp(.20, .10, -y));
    sc.push(c.r, c.g, c.b);
  }
  sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
  es.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  // bright sun disc + soft studio reflection strips so curved car panels catch crisp specular highlights
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(1.8, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff4d6 }));
  sunDisc.position.set(12, 12, -8); es.add(sunDisc);
  const stripM = new THREE.MeshBasicMaterial({ color: 0x9ec0e0 });
  for (const [x, y, z] of [[-14, 9, 6], [14, 8, 8], [0, 11, -15]]){
    const st = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.8), stripM);
    st.position.set(x, y, z); st.lookAt(0, 0, 0); es.add(st);
  }
  const pm = new THREE.PMREMGenerator(renderer); ENV = pm.fromScene(es, 0.015).texture; pm.dispose();
} catch(e){ ENV = null; }

// ============================== 3D VEHICLE MODELING HELPERS ==============================
const GLASS = 0x111820, TYRE = 0x16171a, CHROME = 0xd0d6dc, DARKP = 0x1e2024;
const at = (g, x, y, z) => { g.translate(x, y, z); return g; };
const rotG = (g, rx, ry, rz) => { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); return g; };

// Symmetric 3D cross-section lofter: produces smooth sculpted automotive shells (non-boxy!)
// sections: [{ z, pts: [[x0,y0], [x1,y1], ...] }] ordered from rear (-z) to front (+z), pts bottom->top on +X half
function loftSym(sections, capBack = true, capFront = true){
  const nS = sections.length, nP = sections[0].pts.length;
  const pos = [], ix = [];
  // build right (+X) and left (-X) vertex grids
  for (let i = 0; i < nS; i++){
    const z = sections[i].z, pts = sections[i].pts;
    for (let j = 0; j < nP; j++) pos.push(pts[j][0], pts[j][1], z);
  }
  const leftBase = nS * nP;
  for (let i = 0; i < nS; i++){
    const z = sections[i].z, pts = sections[i].pts;
    for (let j = 0; j < nP; j++) pos.push(-pts[j][0], pts[j][1], z);
  }
  // stitch right side (+X outward normals) & left side (-X outward normals)
  for (let i = 0; i < nS - 1; i++){
    for (let j = 0; j < nP - 1; j++){
      const r00 = i * nP + j, r10 = (i + 1) * nP + j, r01 = r00 + 1, r11 = r10 + 1;
      ix.push(r00, r01, r11, r00, r11, r10);
      const l00 = leftBase + r00, l10 = leftBase + r10, l01 = leftBase + r01, l11 = leftBase + r11;
      ix.push(l00, l11, l01, l00, l10, l11);
    }
  }
  // center seam bridge if top or bottom x > 0.001
  for (let i = 0; i < nS - 1; i++){
    const rB0 = i * nP, rB1 = (i + 1) * nP, lB0 = leftBase + rB0, lB1 = leftBase + rB1;
    if (sections[i].pts[0][0] > 0.002 || sections[i + 1].pts[0][0] > 0.002) ix.push(rB0, rB1, lB1, rB0, lB1, lB0);
    const rT0 = i * nP + nP - 1, rT1 = (i + 1) * nP + nP - 1, lT0 = leftBase + rT0, lT1 = leftBase + rT1;
    if (sections[i].pts[nP - 1][0] > 0.002 || sections[i + 1].pts[nP - 1][0] > 0.002) ix.push(rT0, lT1, rT1, rT0, lT0, lT1);
  }
  const addCap = (si, flip) => {
    const s = sections[si], pts = s.pts;
    let ym = 0; for (let j = 0; j < nP; j++) ym += pts[j][1]; ym /= nP;
    const ci = pos.length / 3; pos.push(0, ym, s.z);
    for (let j = 0; j < nP - 1; j++){
      const r0 = si * nP + j, r1 = r0 + 1, l0 = leftBase + r0, l1 = leftBase + r1;
      if (flip){ ix.push(ci, r1, r0); ix.push(ci, l0, l1); }
      else { ix.push(ci, r0, r1); ix.push(ci, l1, l0); }
    }
    const rB = si * nP, lB = leftBase + rB, rT = si * nP + nP - 1, lT = leftBase + rT;
    if (flip){ ix.push(ci, rB, lB); ix.push(ci, lT, rT); }
    else { ix.push(ci, lB, rB); ix.push(ci, rT, lT); }
  };
  if (capBack) addCap(0, true);
  if (capFront) addCap(nS - 1, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(ix); g.computeVertexNormals();
  return g;
}

// Sculpted curved-sidewall tire via LatheGeometry (looks like a real radial tire, not a sharp cylinder)
function tireG(r, w, segs = 18){
  const hw = w * .5, ir = r * .60;
  const pts = [
    new THREE.Vector2(ir, -hw * .88),
    new THREE.Vector2(r * .86, -hw),
    new THREE.Vector2(r * .97, -hw * .84),
    new THREE.Vector2(r, -hw * .45),
    new THREE.Vector2(r, hw * .45),
    new THREE.Vector2(r * .97, hw * .84),
    new THREE.Vector2(r * .86, hw),
    new THREE.Vector2(ir, hw * .88),
    new THREE.Vector2(ir, -hw * .88)
  ];
  const g = new THREE.LatheGeometry(pts, segs);
  g.rotateZ(Math.PI / 2);
  return g;
}
function wheelG(r, w){ return tireG(r, w, 16); }
function tubeG(pts, r, segs = 12, rSegs = 6){
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], p[2]))), segs, r, rSegs, false);
}
function cylG(rt, rb, h, s = 10){ return new THREE.CylinderGeometry(rt, rb, h, s); }
function sphG(r, w = 10, h = 8){ return new THREE.SphereGeometry(r, w, h); }
function capG(r, l, cs = 4, rs = 8){ return new THREE.CapsuleGeometry(r, l, cs, rs); }

// 5-spoke deep-dish alloy rim geometry (merged into one mesh per wheel or traffic wheel)
function alloyRimParts(r, w){
  const rr = r * .62, out = [];
  out.push({ g: rotG(cylG(rr, rr, w * .82, 16), 0, 0, Math.PI / 2), c: 0x262a30 }); // inner barrel
  out.push({ g: rotG(new THREE.TorusGeometry(rr * .95, r * .055, 6, 16), 0, Math.PI / 2, 0), c: CHROME }); // outer lip (centered)
  out.push({ g: at(rotG(new THREE.TorusGeometry(rr * .95, r * .05, 6, 16), 0, Math.PI / 2, 0), w * .38, 0, 0), c: CHROME });
  out.push({ g: at(rotG(new THREE.TorusGeometry(rr * .95, r * .05, 6, 16), 0, Math.PI / 2, 0), -w * .38, 0, 0), c: CHROME });
  out.push({ g: rotG(cylG(r * .14, r * .14, w * .92, 10), 0, 0, Math.PI / 2), c: CHROME }); // center hub
  for (let i = 0; i < 5; i++){
    const a = i * (Math.PI * 2 / 5);
    const sp = boxG(w * .84, r * .09, rr * .92);
    sp.translate(0, 0, rr * .46); sp.rotateX(a);
    out.push({ g: sp, c: CHROME });
  }
  return out;
}

// ============================== 4W VEHICLE MODELS ==============================
// GTA-style sculpted Sedan (Honda City / BMW 3-Series proportions, smooth lofted body + tumblehome cabin)
function sedanParts(L, W){
  const h = L / 2, hw = W / 2;
  const paint = [
    // Main sculpted lower hull with curved front nose, contoured hood, flared fenders, beltline & rear deck
    loftSym([
      { z: -h,        pts: [[0, .34], [hw * .76, .36], [hw * .88, .54], [hw * .84, .82], [hw * .74, .92], [0, .94]] },
      { z: -h + .22,  pts: [[0, .30], [hw * .88, .32], [hw * .98, .56], [hw * .96, .88], [hw * .82, .98], [0, 1.00]] },
      { z: -h + .95,  pts: [[0, .28], [hw * .94, .30], [hw * 1.03, .58], [hw * 1.00, .92], [hw * .85, 1.01], [0, 1.02]] },
      { z: 0.0,       pts: [[0, .27], [hw * .92, .29], [hw * 1.00, .56], [hw * .98, .92], [hw * .84, 1.00], [0, 1.00]] },
      { z: h - 1.05,  pts: [[0, .28], [hw * .94, .30], [hw * 1.03, .58], [hw * .99, .90], [hw * .84, .97], [0, .99]] },
      { z: h - .35,   pts: [[0, .30], [hw * .88, .32], [hw * .96, .54], [hw * .90, .80], [hw * .76, .86], [0, .88]] },
      { z: h,         pts: [[0, .34], [hw * .72, .36], [hw * .84, .52], [hw * .78, .70], [hw * .64, .76], [0, .78]] }
    ]),
    // Sculpted roof cap (slightly domed)
    loftSym([
      { z: -1.16, pts: [[0, 1.38], [hw * .68, 1.37], [hw * .70, 1.42], [0, 1.45]] },
      { z: -.40,  pts: [[0, 1.41], [hw * .71, 1.40], [hw * .73, 1.45], [0, 1.49]] },
      { z: .30,   pts: [[0, 1.38], [hw * .68, 1.37], [hw * .70, 1.42], [0, 1.45]] }
    ]),
    // Side mirror housings (painted caps)
    at(boxG(.16, .09, .14), hw + .06, 1.04, .62),
    at(boxG(.16, .09, .14), -hw - .06, 1.04, .62),
    // Subtle trunk lip spoiler
    at(boxG(W * .76, .04, .12), 0, .99, -h + .14),
  ];
  // Sculpted inward-tapering (tumblehome) glasshouse
  const glass = [
    loftSym([
      { z: -1.62, pts: [[0, .98], [hw * .80, .98], [hw * .78, 1.03], [0, 1.04]] },
      { z: -1.12, pts: [[0, .98], [hw * .82, .98], [hw * .69, 1.40], [0, 1.41]] },
      { z: -.35,  pts: [[0, .98], [hw * .83, .98], [hw * .71, 1.43], [0, 1.44]] },
      { z: .28,   pts: [[0, .98], [hw * .82, .98], [hw * .69, 1.40], [0, 1.41]] },
      { z: .96,   pts: [[0, .95], [hw * .80, .95], [hw * .78, .99], [0, 1.00]] }
    ])
  ];
  const dark = [
    // Front & rear sculpted bumpers (first 2 items sliced when damageable)
    at(boxG(W * .94, .20, .18), 0, .36, h - .02),
    at(boxG(W * .94, .22, .18), 0, .38, -h + .02),
    // Front radiator grille + lower air intake + slats
    at(boxG(W * .48, .18, .08), 0, .62, h + .01),
    at(boxG(W * .66, .10, .06), 0, .42, h + .04),
    // Side rocker skirts
    at(boxG(.08, .10, L * .56), hw * .96, .28, 0),
    at(boxG(.08, .10, L * .56), -hw * .96, .28, 0),
    // A/B/C window pillars for realistic GTA cabin look
    at(rotG(boxG(.06, .52, .08), -.72, 0, .22), hw * .76, 1.18, .62),
    at(rotG(boxG(.06, .52, .08), -.72, 0, -.22), -hw * .76, 1.18, .62),
    at(rotG(boxG(.06, .44, .10), 0, 0, .22), hw * .77, 1.20, -.30),
    at(rotG(boxG(.06, .44, .10), 0, 0, -.22), -hw * .77, 1.20, -.30),
    at(rotG(boxG(.07, .54, .12), .68, 0, .22), hw * .75, 1.18, -1.32),
    at(rotG(boxG(.07, .54, .12), .68, 0, -.22), -hw * .75, 1.18, -1.32),
    // Rear diffuser + dual exhaust pipes
    at(boxG(W * .64, .12, .08), 0, .32, -h - .02),
    at(rotG(cylG(.045, .045, .24, 8), Math.PI / 2, 0, 0), .48, .32, -h - .04),
    at(rotG(cylG(.045, .045, .24, 8), Math.PI / 2, 0, 0), -.48, .32, -h - .04),
    // Mirror stalks & door handles
    at(boxG(.12, .04, .06), hw * .94, 1.00, .62), at(boxG(.12, .04, .06), -hw * .94, 1.00, .62),
    at(boxG(.04, .04, .16), hw * 1.01, .84, -.05), at(boxG(.04, .04, .16), -hw * 1.01, .84, -.05),
    at(boxG(.04, .04, .16), hw * 1.01, .84, -.85), at(boxG(.04, .04, .16), -hw * 1.01, .84, -.85),
    // 4 traffic wheels (always last 4 items!)
    ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => at(wheelG(.35, .25), sx * (hw - .12), .35, sz * (h - .96)))
  ];
  const lights = [
    // Swept LED headlights + DRL strips
    [at(boxG(.42, .11, .08), hw * .62, .68, h - .02), 0xfff4d2],
    [at(boxG(.42, .11, .08), -hw * .62, .68, h - .02), 0xfff4d2],
    [at(boxG(.24, .05, .06), hw * .66, .46, h + .03), 0xffe8a0],
    [at(boxG(.24, .05, .06), -hw * .66, .46, h + .03), 0xffe8a0],
    // Wraparound LED taillights + center brake light
    [at(boxG(.46, .12, .08), hw * .62, .80, -h + .01), 0xff1a1a],
    [at(boxG(.46, .12, .08), -hw * .62, .80, -h + .01), 0xff1a1a],
    [at(boxG(.34, .04, .04), 0, 1.36, -1.16), 0xff2222]
  ];
  return { paint, glass, dark, lights };
}

// GTA-style sculpted Supercar / GT Coupe (MP09 Turbo GT: low, wide, aggressive fastback!)
function sportsParts(L, W){
  const h = L / 2, hw = W / 2;
  const paint = [
    loftSym([
      { z: -h,        pts: [[0, .30], [hw * .82, .32], [hw * .96, .52], [hw * .92, .82], [hw * .78, .90], [0, .92]] },
      { z: -h + .32,  pts: [[0, .24], [hw * .94, .26], [hw * 1.07, .54], [hw * 1.04, .88], [hw * .86, .95], [0, .97]] },
      { z: -h + 1.05, pts: [[0, .22], [hw * .98, .24], [hw * 1.08, .55], [hw * 1.03, .89], [hw * .86, .96], [0, .97]] },
      { z: 0.05,      pts: [[0, .21], [hw * .92, .23], [hw * .99, .50], [hw * .97, .85], [hw * .84, .92], [0, .94]] },
      { z: h - 1.05,  pts: [[0, .22], [hw * .96, .24], [hw * 1.06, .52], [hw * 1.00, .82], [hw * .84, .88], [0, .90]] },
      { z: h - .38,   pts: [[0, .24], [hw * .88, .26], [hw * .96, .46], [hw * .88, .68], [hw * .72, .74], [0, .76]] },
      { z: h,         pts: [[0, .26], [hw * .74, .28], [hw * .84, .42], [hw * .74, .58], [hw * .58, .64], [0, .66]] }
    ]),
    // Sleek low-slung coupe roof
    loftSym([
      { z: -1.10, pts: [[0, 1.24], [hw * .62, 1.23], [hw * .65, 1.28], [0, 1.31]] },
      { z: -.30,  pts: [[0, 1.27], [hw * .66, 1.26], [hw * .68, 1.31], [0, 1.35]] },
      { z: .25,   pts: [[0, 1.23], [hw * .62, 1.22], [hw * .64, 1.27], [0, 1.30]] }
    ]),
    // Racing side mirrors
    at(boxG(.16, .08, .16), hw + .05, .94, .55),
    at(boxG(.16, .08, .16), -hw - .05, .94, .55),
  ];
  const glass = [
    loftSym([
      { z: -1.82, pts: [[0, .92], [hw * .72, .92], [hw * .68, .97], [0, .98]] },
      { z: -1.06, pts: [[0, .92], [hw * .78, .92], [hw * .63, 1.26], [0, 1.28]] },
      { z: -.28,  pts: [[0, .92], [hw * .80, .92], [hw * .66, 1.29], [0, 1.31]] },
      { z: .24,   pts: [[0, .90], [hw * .78, .90], [hw * .63, 1.25], [0, 1.27]] },
      { z: 1.05,  pts: [[0, .86], [hw * .76, .86], [hw * .74, .90], [0, .91]] }
    ])
  ];
  const dark = [
    // Carbon front splitter & rear diffuser bumpers (first 2 items sliced when damageable)
    at(boxG(W * .98, .14, .24), 0, .26, h + .02),
    at(boxG(W * .96, .18, .22), 0, .30, -h + .02),
    // Aggressive front air intake & side intake vents
    at(boxG(W * .68, .18, .08), 0, .44, h + .02),
    at(boxG(.12, .26, .62), hw * .98, .54, -.42),
    at(boxG(.12, .26, .62), -hw * .98, .54, -.42),
    // Carbon side skirts
    at(boxG(.10, .09, L * .54), hw * .98, .22, 0),
    at(boxG(.10, .09, L * .54), -hw * .98, .22, 0),
    // Carbon GT rear wing + struts + endplates
    at(boxG(W * .94, .06, .30), 0, 1.22, -h + .18),
    at(boxG(.05, .24, .32), hw * .94, 1.22, -h + .18),
    at(boxG(.05, .24, .32), -hw * .94, 1.22, -h + .18),
    at(boxG(.07, .32, .16), .46, 1.04, -h + .22),
    at(boxG(.07, .32, .16), -.46, 1.04, -h + .22),
    // Quad exhaust tips
    at(rotG(cylG(.045, .045, .24, 8), Math.PI / 2, 0, 0), .52, .28, -h - .06),
    at(rotG(cylG(.045, .045, .24, 8), Math.PI / 2, 0, 0), .38, .28, -h - .06),
    at(rotG(cylG(.045, .045, .24, 8), Math.PI / 2, 0, 0), -.38, .28, -h - .06),
    at(rotG(cylG(.045, .045, .24, 8), Math.PI / 2, 0, 0), -.52, .28, -h - .06),
    // A-pillars
    at(rotG(boxG(.05, .56, .07), -.88, 0, .24), hw * .72, 1.06, .66),
    at(rotG(boxG(.05, .56, .07), -.88, 0, -.24), -hw * .72, 1.06, .66),
    // 4 wheels (last 4 items)
    ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => at(wheelG(.35, .27), sx * (hw - .10), .35, sz * (h - .96)))
  ];
  const lights = [
    // Sharp angular supercar LED headlights
    [at(rotG(boxG(.46, .09, .10), 0, -.16, 0), hw * .62, .56, h - .08), 0xfff8e0],
    [at(rotG(boxG(.46, .09, .10), 0, .16, 0), -hw * .62, .56, h - .08), 0xfff8e0],
    // Full-width cyberpunk/GTA LED rear light bar
    [at(boxG(W * .82, .08, .06), 0, .78, -h - .01), 0xff1111],
    [at(boxG(.28, .05, .06), hw * .66, .68, -h), 0xff5500],
    [at(boxG(.28, .05, .06), -hw * .66, .68, -h), 0xff5500]
  ];
  return { paint, glass, dark, lights };
}

// Iconic rugged Mahindra Thar / Police SUV (flared fender arches, 7-slot grille, bull-bar, spare tire!)
function suvParts(L, W){
  const h = L / 2, hw = W / 2;
  const paint = [
    loftSym([
      { z: -h + .10,  pts: [[0, .44], [hw * .88, .46], [hw * .96, .74], [hw * .95, 1.12], [hw * .86, 1.18], [0, 1.20]] },
      { z: -h + .50,  pts: [[0, .42], [hw * .94, .44], [hw * 1.00, .76], [hw * .98, 1.14], [hw * .90, 1.20], [0, 1.22]] },
      { z: .75,       pts: [[0, .42], [hw * .94, .44], [hw * 1.00, .76], [hw * .98, 1.14], [hw * .90, 1.20], [0, 1.22]] },
      { z: h - .45,   pts: [[0, .44], [hw * .88, .46], [hw * .94, .78], [hw * .88, 1.10], [hw * .78, 1.15], [0, 1.18]] },
      { z: h,         pts: [[0, .46], [hw * .80, .48], [hw * .86, .76], [hw * .82, 1.02], [hw * .72, 1.08], [0, 1.10]] }
    ]),
    // Sculpted hardtop roof with slight crown
    loftSym([
      { z: -h + .22, pts: [[0, 1.72], [hw * .84, 1.72], [hw * .86, 1.80], [0, 1.84]] },
      { z: .42,      pts: [[0, 1.72], [hw * .84, 1.72], [hw * .86, 1.80], [0, 1.84]] }
    ]),
    // Rugged square side mirrors
    at(boxG(.16, .16, .12), hw + .08, 1.24, .68),
    at(boxG(.16, .16, .12), -hw - .08, 1.24, .68),
  ];
  const glass = [
    loftSym([
      { z: -h + .20, pts: [[0, 1.16], [hw * .90, 1.16], [hw * .84, 1.74], [0, 1.74]] },
      { z: .40,      pts: [[0, 1.16], [hw * .90, 1.16], [hw * .84, 1.74], [0, 1.74]] },
      { z: .86,      pts: [[0, 1.14], [hw * .86, 1.14], [hw * .84, 1.18], [0, 1.18]] }
    ])
  ];
  const dark = [
    // Heavy steel front & rear off-road bumpers (first 2 items sliced when damageable)
    at(boxG(W * 1.04, .24, .24), 0, .50, h + .06),
    at(boxG(W * 1.02, .24, .22), 0, .50, -h + .04),
    // Front bull-bar + skid plate + 7-slot vertical grille
    tubeG([[-.58, .54, h + .14], [-.54, .98, h + .16], [.54, .98, h + .16], [.58, .54, h + .14]], .04, 10, 6),
    at(boxG(W * .56, .28, .08), 0, .86, h + .02),
    // Pronounced trapezoidal off-road fender flares over all 4 wheels
    ...[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([sx, sz]) => at(boxG(.20, .14, .98), sx * (hw + .04), .88, sz * (h - 1.02))),
    ...[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([sx, sz]) => at(rotG(boxG(.18, .12, .38), sz * .55, 0, 0), sx * (hw + .03), .72, sz * (h - .46))),
    // Side running-board steps
    at(boxG(.18, .07, L * .44), hw + .02, .38, 0),
    at(boxG(.18, .07, L * .44), -hw - .02, .38, 0),
    // Roof rack rails
    at(boxG(.06, .08, 2.1), hw * .72, 1.84, -.75),
    at(boxG(.06, .08, 2.1), -hw * .72, 1.84, -.75),
    // Strong A/B/C/D pillars
    at(rotG(boxG(.08, .64, .10), -.55, 0, .12), hw * .86, 1.44, .62),
    at(rotG(boxG(.08, .64, .10), -.55, 0, -.12), -hw * .86, 1.44, .62),
    at(boxG(.08, .58, .12), hw * .87, 1.44, -.25), at(boxG(.08, .58, .12), -hw * .87, 1.44, -.25),
    at(boxG(.09, .58, .16), hw * .86, 1.44, -h + .26), at(boxG(.09, .58, .16), -hw * .86, 1.44, -h + .26),
    // Rear tailgate-mounted full-size spare tire!
    at(rotG(wheelG(.38, .26), 0, Math.PI / 2, 0), 0, 1.06, -h - .10),
    // 4 wheels (last 4 items)
    ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => at(wheelG(.41, .30), sx * (hw - .08), .41, sz * (h - 1.02)))
  ];
  const lights = [
    // Iconic round Thar headlights + amber turn signals
    [at(rotG(cylG(.13, .13, .08, 12), Math.PI / 2, 0, 0), hw * .68, .88, h + .02), 0xfff5d6],
    [at(rotG(cylG(.13, .13, .08, 12), Math.PI / 2, 0, 0), -hw * .68, .88, h + .02), 0xfff5d6],
    [at(boxG(.14, .06, .06), hw * .78, .68, h + .03), 0xffa000],
    [at(boxG(.14, .06, .06), -hw * .78, .68, h + .03), 0xffa000],
    // Vertical rectangular LED taillights
    [at(boxG(.16, .36, .08), hw * .86, .96, -h + .05), 0xff1a1a],
    [at(boxG(.16, .36, .08), -hw * .86, .96, -h + .05), 0xff1a1a]
  ];
  return { paint, glass, dark, lights };
}

function mergeLights(list){ return mergeParts(list.map(([g, c]) => ({ g, c }))); }
// traffic sedan geometry (paint parts white so instanceColor tints them)
function trafficSedanGeo(){
  const L = 4.35, W = 1.80, h = L / 2, hw = W / 2;
  const p = sedanParts(L, W);
  const wheelRimParts = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => ({ g: at(rotG(cylG(.21, .21, .27, 10), 0, 0, Math.PI / 2), sx * .78, .35, sz * 1.21), c: CHROME }));
  const extras = [
    // Chrome grille bar, emblems, tailgate garnish, exhaust tips & MP09 plates
    { g: at(boxG(W * .50, .035, .04), 0, .58, h + .04), c: CHROME },
    { g: at(rotG(cylG(.055, .055, .03, 10), Math.PI / 2, 0, 0), 0, .66, h + .04), c: CHROME },
    { g: at(boxG(W * .58, .035, .03), 0, .82, -h - .01), c: CHROME },
    { g: at(rotG(cylG(.05, .05, .03, 10), Math.PI / 2, 0, 0), 0, .88, -h - .01), c: CHROME },
    { g: at(rotG(cylG(.042, .042, .16, 8), Math.PI / 2, 0, 0), hw * .56, .28, -h - .04), c: CHROME },
    { g: at(rotG(cylG(.042, .042, .16, 8), Math.PI / 2, 0, 0), -hw * .56, .28, -h - .04), c: CHROME },
    { g: at(boxG(.48, .11, .03), 0, .42, h + .06), c: 0xf0f2f5 },
    { g: at(boxG(.48, .11, .03), 0, .54, -h - .02), c: 0xf0f2f5 },
    { g: at(boxG(.04, .09, .18), 0, 1.48, -.82), c: 0x1a1c20 }, // shark-fin antenna
    ...[-1, 1].map(sx => ({ g: at(boxG(.025, .03, L * .36), sx * (hw * .92), .98, -.06), c: CHROME })) // beltline
  ];
  const extraLights = [
    [at(boxG(.14, .05, .05), hw * .62, .82, -h - .01), 0xf8fcff],
    [at(boxG(.14, .05, .05), -hw * .62, .82, -h - .01), 0xf8fcff],
    [at(boxG(.11, .05, .05), hw * .78, .82, -h - .01), 0xff9800],
    [at(boxG(.11, .05, .05), -hw * .78, .82, -h - .01), 0xff9800],
    [at(boxG(.34, .035, .04), 0, 1.42, -1.10), 0xff2020]
  ];
  return {
    body: mergeParts([
      ...p.paint.map(g => ({ g, c: 0xffffff })),
      ...p.glass.map(g => ({ g, c: 0x1a222b })),
      ...p.dark.map(g => ({ g, c: 0x22252a })),
      ...wheelRimParts,
      ...extras
    ]),
    lights: mergeLights([...p.lights, ...extraLights])
  };
}

// Sculpted Indori Auto-Rickshaw (curved nose, arched yellow ribbed canopy, open cabin, bench, 3 lathed wheels)
function autoGeo(){
  const W = 1.38, hw = W / 2, parts = [], G = 0x248232, Y = 0xf8c616, K = 0x1c1e21, C = CHROME;
  // Curved rear passenger tub (lofted green lower body)
  parts.push({ g: loftSym([
    { z: -1.24, pts: [[0, .34], [hw * .86, .36], [hw * .96, .58], [hw * .94, .92], [hw * .84, 1.02], [0, 1.02]] },
    { z: -.35,  pts: [[0, .30], [hw * .94, .32], [hw * 1.00, .58], [hw * .96, .82], [hw * .86, .84], [0, .42]] },
    { z: .62,   pts: [[0, .30], [hw * .90, .32], [hw * .96, .54], [hw * .90, .74], [hw * .78, .76], [0, .40]] }
  ]), c: G });
  // Curved teardrop front nose cowling
  parts.push({ g: loftSym([
    { z: .58,  pts: [[0, .34], [hw * .76, .36], [hw * .82, .72], [hw * .72, 1.18], [0, 1.24]] },
    { z: 1.08, pts: [[0, .38], [hw * .54, .42], [hw * .60, .74], [hw * .50, 1.16], [0, 1.20]] },
    { z: 1.36, pts: [[0, .46], [hw * .26, .52], [hw * .30, .78], [hw * .22, 1.06], [0, 1.08]] }
  ]), c: G });
  // Yellow beltline accent on nose
  parts.push({ g: at(boxG(.92, .12, .22), 0, .92, 1.14), c: Y });
  // Curved arched yellow canvas roof canopy (sculpted dome, NOT a flat box!)
  parts.push({ g: loftSym([
    { z: -1.26, pts: [[0, 1.72], [hw * .96, 1.72], [hw * .90, 1.84], [hw * .55, 1.94], [0, 1.97]] },
    { z: -.20,  pts: [[0, 1.74], [hw * 1.00, 1.74], [hw * .94, 1.88], [hw * .58, 1.98], [0, 2.01]] },
    { z: .76,   pts: [[0, 1.70], [hw * .86, 1.70], [hw * .80, 1.82], [hw * .48, 1.90], [0, 1.93]] }
  ]), c: Y });
  // Raked windshield + dark frame + windshield wiper
  parts.push({ g: at(rotG(boxG(W * .82, .56, .04), -.22, 0, 0), 0, 1.48, .86), c: 0x202c36 });
  parts.push({ g: at(rotG(boxG(.34, .025, .025), 0, 0, .35), .08, 1.38, .92), c: K });
  // Ribbed canvas roof seams + rear canvas back panel & window
  for (const rz of [-1.0, -.45, .15]) parts.push({ g: at(boxG(W * .94, .04, .05), 0, 1.98, rz), c: 0xd9a80e });
  parts.push({ g: at(boxG(W * .94, .74, .06), 0, 1.38, -1.20), c: Y });
  parts.push({ g: at(boxG(W * .56, .34, .08), 0, 1.46, -1.21), c: 0x1c252c });
  // Cushioned passenger bench + backrest + driver seat + handlebar
  parts.push({ g: at(boxG(W * .82, .16, .56), 0, .72, -.78), c: 0x5d3a24 });
  parts.push({ g: at(boxG(W * .82, .48, .12), 0, 1.02, -1.06), c: 0x4e2f1c });
  parts.push({ g: at(boxG(.42, .14, .38), 0, .74, .22), c: 0x3e2723 });
  parts.push({ g: tubeG([[-.34, 1.06, .64], [0, 1.02, .74], [.34, 1.06, .64]], .028, 8, 6), c: K });
  // Curved tubular canopy support pillars, chrome front & rear bumper guards, headlight bezel & rear mudflaps
  for (const sx of [-1, 1]){
    parts.push({ g: tubeG([[sx * (hw * .86), .76, .68], [sx * (hw * .84), 1.32, .78], [sx * (hw * .82), 1.72, .72]], .026, 8, 6), c: K });
    parts.push({ g: tubeG([[sx * (hw * .92), .92, -1.20], [sx * (hw * .94), 1.74, -1.20]], .026, 6, 6), c: K });
    parts.push({ g: at(boxG(.22, .20, .03), sx * .58, .22, -1.16), c: K }); // rear mudflaps
  }
  parts.push({ g: tubeG([[-.48, .54, 1.24], [-.32, .52, 1.40], [.32, .52, 1.40], [.48, .54, 1.24]], .028, 10, 6), c: C }); // front chrome bumper guard
  parts.push({ g: tubeG([[-hw * .82, .42, -1.30], [hw * .82, .42, -1.30]], .032, 6, 6), c: C });
  parts.push({ g: at(rotG(new THREE.TorusGeometry(.115, .022, 6, 12), 0, 0, 0), 0, .80, 1.34), c: C }); // chrome headlight bezel
  // Front mudguard + 3 lathed wheels with silver hubs
  parts.push({ g: at(rotG(cylG(.30, .30, .20, 10, 1, false, 0, Math.PI), 0, 0, Math.PI / 2), 0, .34, 1.12), c: G });
  for (const [x, z] of [[0, 1.12], [.58, -.84], [-.58, -.84]]){
    parts.push({ g: at(wheelG(.27, .19), x, .27, z), c: TYRE });
    parts.push({ g: at(rotG(cylG(.15, .15, .21, 10), 0, 0, Math.PI / 2), x, .27, z), c: C });
  }
  return {
    body: mergeParts(parts),
    lights: mergeLights([
      [at(rotG(cylG(.10, .10, .06, 12), Math.PI / 2, 0, 0), 0, .80, 1.35), 0xfff4cc],
      [at(boxG(.10, .06, .05), .36, .92, 1.24), 0xffa000], // front amber indicator R
      [at(boxG(.10, .06, .05), -.36, .92, 1.24), 0xffa000], // front amber indicator L
      [at(boxG(.18, .10, .05), .48, .66, -1.26), 0xff1a1a],
      [at(boxG(.18, .10, .05), -.48, .66, -1.26), 0xff1a1a]
    ])
  };
}

// Sculpted Modern Indore iBus BRTS (aerodynamic nose, panoramic windows, rooftop AC pod, proper wheels)
function busGeo(){
  const W = 2.52, hw = W / 2, L = 11.8, h = L / 2, parts = [], RB = 0xc62828, WH = 0xf4f4f2, C = CHROME;
  // Lofted aerodynamic bus body shell (curved roof brow + sloped front)
  parts.push({ g: loftSym([
    { z: -h,       pts: [[0, .46], [hw * .96, .48], [hw, .76], [hw, 1.56], [hw * .92, 1.62], [0, 1.62]] },
    { z: h - .45,  pts: [[0, .42], [hw * .98, .44], [hw, .76], [hw, 1.56], [hw * .92, 1.62], [0, 1.62]] },
    { z: h,        pts: [[0, .48], [hw * .88, .50], [hw * .94, .82], [hw * .92, 1.48], [hw * .80, 1.56], [0, 1.58]] }
  ]), c: RB });
  // Crisp white livery stripe + white sculpted roof cap
  parts.push({ g: at(boxG(W + .03, .16, L - .24), 0, 1.62, -.06), c: WH });
  parts.push({ g: loftSym([
    { z: -h + .04, pts: [[0, 2.74], [hw * .98, 2.74], [hw * .92, 3.16], [hw * .68, 3.28], [0, 3.30]] },
    { z: h - .55,  pts: [[0, 2.74], [hw * .98, 2.74], [hw * .92, 3.16], [hw * .68, 3.28], [0, 3.30]] },
    { z: h - .08,  pts: [[0, 2.70], [hw * .90, 2.70], [hw * .82, 3.04], [hw * .58, 3.16], [0, 3.18]] }
  ]), c: WH });
  // Panoramic tinted glass band + sloped front windshield
  parts.push({ g: loftSym([
    { z: -h + .08, pts: [[0, 1.68], [hw * .98, 1.68], [hw * .97, 2.76], [0, 2.76]] },
    { z: h - .42,  pts: [[0, 1.68], [hw * .98, 1.68], [hw * .97, 2.76], [0, 2.76]] },
    { z: h - .04,  pts: [[0, 1.58], [hw * .92, 1.58], [hw * .88, 2.72], [0, 2.72]] }
  ]), c: 0x1d2933 });
  // Window pillar dividers
  for (let z = -4.2; z <= 4.4; z += 1.72){
    parts.push({ g: at(boxG(W + .04, 1.08, .12), 0, 2.22, z), c: 0x202428 });
  }
  // Aerodynamic rooftop AC pod
  parts.push({ g: loftSym([
    { z: -3.8, pts: [[0, 3.28], [.88, 3.28], [.72, 3.56], [0, 3.60]] },
    { z: .4,   pts: [[0, 3.28], [.88, 3.28], [.72, 3.56], [0, 3.60]] },
    { z: 1.1,  pts: [[0, 3.28], [.62, 3.28], [.44, 3.44], [0, 3.46]] }
  ]), c: 0xd0d4d8 });
  // Sculpted front/rear bumpers & wing mirrors
  parts.push({ g: at(boxG(W * .96, .28, .22), 0, .54, h + .04), c: 0x232528 });
  parts.push({ g: at(boxG(W * .96, .28, .22), 0, .54, -h - .04), c: 0x232528 });
  for (const s of [-1, 1]){
    parts.push({ g: tubeG([[s * hw, 2.48, h - .25], [s * (hw + .26), 2.52, h + .05], [s * (hw + .26), 2.18, h + .05]], .025, 8, 6), c: 0x222222 });
    parts.push({ g: at(boxG(.12, .36, .10), s * (hw + .26), 2.18, h + .05), c: 0x1a1a1a });
  }
  // 4 heavy-duty lathed wheels with silver rims
  for (const z of [3.7, -3.5]) for (const s of [1, -1]){
    parts.push({ g: at(wheelG(.52, .34), s * (hw - .14), .52, z), c: TYRE });
    parts.push({ g: at(rotG(cylG(.30, .30, .36, 12), 0, 0, Math.PI / 2), s * (hw - .14), .52, z), c: C });
  }
  return {
    body: mergeParts(parts),
    lights: mergeLights([
      [at(boxG(.42, .18, .06), .82, .82, h + .02), 0xfff4cc],
      [at(boxG(.42, .18, .06), -.82, .82, h + .02), 0xfff4cc],
      [at(boxG(.28, .34, .06), .94, 1.02, -h - .02), 0xff1a1a],
      [at(boxG(.28, .34, .06), -.94, 1.02, -h - .02), 0xff1a1a],
      [at(boxG(1.56, .20, .06), 0, 2.86, h - .02), 0xffab00]
    ])
  };
}

// ============================== 2W VEHICLE MODELS (SCULPTED) ==============================
// Sculpted Indori Activa Scooter (curved front apron, teardrop rear body, lathed wheels, rounded rider!)
function scooterGeo(){
  const parts = [], P = 0xffffff, K = 0x1c1e22, S = 0x26262a, C = CHROME, J = 0x3949ab, H = 0x1c2026;
  // Curved teardrop rear body shell (Activa signature silhouette — white so instanceColor tints it)
  parts.push({ g: loftSym([
    { z: -.88, pts: [[0, .42], [.14, .44], [.18, .58], [.14, .68], [0, .70]] },
    { z: -.42, pts: [[0, .34], [.22, .38], [.28, .56], [.24, .70], [0, .72]] },
    { z: .08,  pts: [[0, .32], [.22, .34], [.25, .48], [.20, .62], [0, .64]] }
  ]), c: P });
  // Curved sculpted front apron / leg-shield
  parts.push({ g: loftSym([
    { z: .42, pts: [[0, .32], [.22, .34], [.24, .68], [.20, .94], [0, .98]] },
    { z: .64, pts: [[0, .36], [.20, .40], [.24, .70], [.18, .96], [0, 1.00]] },
    { z: .76, pts: [[0, .44], [.11, .48], [.14, .72], [.10, .92], [0, .94]] }
  ]), c: P });
  // Sculpted handlebar cowl + front mudguard
  parts.push({ g: loftSym([
    { z: .48, pts: [[0, .98], [.24, 1.00], [.22, 1.12], [0, 1.14]] },
    { z: .68, pts: [[0, 1.00], [.16, 1.02], [.14, 1.12], [0, 1.14]] }
  ]), c: P });
  parts.push({ g: at(rotG(cylG(.27, .27, .15, 10, 1, false, 0, Math.PI), 0, 0, Math.PI / 2), 0, .28, .68), c: P });
  // Floorboard, contoured seat, chrome grab-rail, handlebars, mirrors, rear muffler
  parts.push({ g: at(boxG(.44, .07, .52), 0, .31, .28), c: K });
  parts.push({ g: loftSym([
    { z: -.72, pts: [[0, .70], [.18, .70], [.19, .80], [0, .82]] },
    { z: -.22, pts: [[0, .68], [.20, .68], [.20, .79], [0, .81]] },
    { z: .14,  pts: [[0, .64], [.16, .64], [.15, .74], [0, .75]] }
  ]), c: S });
  parts.push({ g: tubeG([[-.16, .74, -.64], [-.14, .78, -.88], [.14, .78, -.88], [.16, .74, -.64]], .022, 10, 6), c: C });
  parts.push({ g: tubeG([[-.36, 1.05, .52], [-.18, 1.05, .58], [.18, 1.05, .58], [.36, 1.05, .52]], .022, 8, 6), c: K });
  for (const sx of [-1, 1]){
    parts.push({ g: tubeG([[sx * .22, 1.07, .55], [sx * .27, 1.22, .56]], .009, 4, 5), c: C });
    parts.push({ g: at(rotG(cylG(.055, .055, .02, 8), Math.PI / 2, 0, 0), sx * .27, 1.23, .56), c: K });
  }
  parts.push({ g: at(rotG(cylG(.05, .055, .48, 8), Math.PI / 2, 0, 0), .22, .32, -.56), c: K });
  parts.push({ g: at(boxG(.16, .18, .03), 0, .44, -.86), c: K }); // rear mudflap
  parts.push({ g: at(boxG(.15, .09, .02), 0, .50, -.88), c: 0xf2f4f7 }); // rear MP09 plate
  // Front fork + lathed wheels with alloy hubs + front brake disc
  parts.push({ g: at(rotG(cylG(.035, .035, .42, 6), -.22, 0, 0), 0, .44, .64), c: C });
  parts.push({ g: at(rotG(cylG(.16, .16, .02, 10), 0, 0, Math.PI / 2), -.07, .24, .68), c: 0x9aa4ae });
  for (const z of [.68, -.62]){
    parts.push({ g: at(wheelG(.24, .12), 0, .24, z), c: TYRE });
    parts.push({ g: at(rotG(cylG(.14, .14, .14, 10), 0, 0, Math.PI / 2), 0, .24, z), c: C });
  }
  // Sculpted Rider (rounded torso, articulated capsule limbs, aerodynamic helmet + visor)
  parts.push({ g: at(rotG(capG(.17, .34, 4, 10), .12, 0, 0), 0, 1.15, -.18), c: J }); // torso
  parts.push({ g: at(sphG(.165, 12, 10), 0, 1.56, -.10), c: H }); // helmet shell
  parts.push({ g: at(rotG(cylG(.166, .162, .09, 12, 1, false, -Math.PI * .36, Math.PI * .72), 0, 0, 0), 0, 1.55, -.08), c: 0x10202a }); // curved tinted visor
  for (const sx of [-1, 1]){
    parts.push({ g: tubeG([[sx * .14, .82, -.16], [sx * .18, .72, .20], [sx * .16, .38, .26]], .062, 8, 6), c: 0x1e293b }); // bent leg
    parts.push({ g: tubeG([[sx * .20, 1.32, -.14], [sx * .26, 1.14, .16], [sx * .32, 1.05, .52]], .048, 8, 6), c: J }); // arm to grip
  }
  return {
    body: mergeParts(parts),
    lights: mergeLights([
      [at(boxG(.20, .11, .05), 0, 1.06, .70), 0xfff4cc],
      [at(boxG(.16, .09, .05), 0, .64, -.90), 0xff1a1a],
      [at(boxG(.06, .05, .04), .13, .64, -.89), 0xffa000],
      [at(boxG(.06, .05, .04), -.13, .64, -.89), 0xffa000]
    ])
  };
}

// Sculpted MP09 Bullet Motorcycle (teardrop fuel tank, finned engine, chrome forks, peashooter exhaust, rider!)
function bikeGeo(){
  const parts = [], P = 0xffffff, K = 0x181a1e, C = CHROME, J = 0x263238, H = 0x121418;
  // Iconic sculpted teardrop fuel tank (white so instanceColor tints it!)
  parts.push({ g: loftSym([
    { z: -.16, pts: [[0, .74], [.10, .76], [.11, .86], [0, .88]] },
    { z: .14,  pts: [[0, .76], [.20, .80], [.22, .92], [.16, .98], [0, 1.00]] },
    { z: .44,  pts: [[0, .78], [.17, .82], [.18, .92], [.12, .96], [0, .98]] },
    { z: .56,  pts: [[0, .82], [.07, .84], [.07, .90], [0, .92]] }
  ]), c: P });
  // Air-cooled metallic engine block + cooling fins + crankcase
  parts.push({ g: at(cylG(.11, .12, .32, 10), 0, .58, .08), c: 0x60666e });
  parts.push({ g: at(rotG(cylG(.13, .13, .22, 10), 0, 0, Math.PI / 2), 0, .42, .02), c: 0x8a929a });
  for (let y = .50; y <= .68; y += .045) parts.push({ g: at(cylG(.14, .14, .018, 10), 0, y, .08), c: 0x9aa2aa });
  // Tubular cradle frame + swingarm
  parts.push({ g: tubeG([[0, .88, .54], [0, .38, .36], [0, .32, -.12], [0, .70, -.26], [0, .88, .54]], .026, 12, 6), c: K });
  for (const sx of [-1, 1]){
    parts.push({ g: tubeG([[sx * .09, .34, -.12], [sx * .11, .31, -.74]], .022, 6, 6), c: K }); // swingarm
    parts.push({ g: tubeG([[sx * .11, .34, -.68], [sx * .12, .68, -.38]], .024, 6, 6), c: C }); // twin rear shocks
    parts.push({ g: tubeG([[sx * .11, .32, .76], [sx * .10, .98, .50]], .028, 6, 6), c: C }); // raked chrome front forks
  }
  // Contoured stepped cruiser saddle + rear & front curved metal mudguards
  parts.push({ g: loftSym([
    { z: -.78, pts: [[0, .72], [.14, .74], [.14, .82], [0, .84]] },
    { z: -.36, pts: [[0, .68], [.16, .70], [.16, .79], [0, .81]] },
    { z: -.08, pts: [[0, .72], [.12, .74], [.11, .80], [0, .82]] }
  ]), c: K });
  parts.push({ g: at(rotG(cylG(.34, .34, .14, 12, 1, false, -.4, Math.PI * .75), 0, 0, Math.PI / 2), 0, .32, .76), c: P });
  parts.push({ g: at(rotG(cylG(.34, .34, .16, 12, 1, false, Math.PI * .2, Math.PI * .75), 0, 0, Math.PI / 2), 0, .32, -.74), c: P });
  // Swept cruiser handlebars + twin chrome dials + mirrors + long chrome peashooter exhaust + rear MP09 plate
  parts.push({ g: tubeG([[-.38, 1.04, .46], [-.18, 1.06, .54], [.18, 1.06, .54], [.38, 1.04, .46]], .022, 8, 6), c: C });
  for (const sx of [-1, 1]){
    parts.push({ g: tubeG([[sx * .24, 1.06, .52], [sx * .30, 1.22, .50]], .009, 4, 5), c: C });
    parts.push({ g: at(rotG(cylG(.055, .055, .02, 8), Math.PI / 2, 0, 0), sx * .31, 1.23, .50), c: C });
  }
  parts.push({ g: at(cylG(.04, .04, .05, 8), .05, 1.06, .60), c: C });
  parts.push({ g: at(cylG(.04, .04, .05, 8), -.05, 1.06, .60), c: C });
  parts.push({ g: tubeG([[.12, .56, .22], [.18, .34, .26], [.19, .30, -.15], [.19, .34, -.84]], .042, 12, 8), c: C }); // iconic Bullet silencer
  parts.push({ g: at(boxG(.16, .10, .02), 0, .58, -.92), c: 0xf2f4f7 }); // rear MP09 plate
  // Round retro chrome headlight housing
  parts.push({ g: at(rotG(cylG(.11, .09, .14, 12), Math.PI / 2, 0, 0), 0, .94, .68), c: C });
  // Lathed motorcycle wheels with alloy hubs + front brake disc
  parts.push({ g: at(rotG(cylG(.20, .20, .02, 10), 0, 0, Math.PI / 2), -.08, .31, .76), c: 0x9aa4ae });
  for (const z of [.76, -.74]){
    parts.push({ g: at(wheelG(.31, .13), 0, .31, z), c: TYRE });
    parts.push({ g: at(rotG(cylG(.19, .19, .14, 12), 0, 0, Math.PI / 2), 0, .31, z), c: C });
  }
  // Sculpted Rider leaning slightly forward
  parts.push({ g: at(rotG(capG(.175, .36, 4, 10), .28, 0, 0), 0, 1.18, -.16), c: J });
  parts.push({ g: at(sphG(.165, 12, 10), 0, 1.56, -.02), c: H });
  parts.push({ g: at(rotG(cylG(.167, .163, .09, 12, 1, false, -Math.PI * .36, Math.PI * .72), 0, 0, 0), 0, 1.55, 0), c: 0x16222c });
  for (const sx of [-1, 1]){
    parts.push({ g: tubeG([[sx * .15, .82, -.22], [sx * .22, .68, .12], [sx * .19, .36, .04]], .064, 8, 6), c: 0x1a2332 });
    parts.push({ g: tubeG([[sx * .21, 1.32, -.08], [sx * .28, 1.14, .20], [sx * .34, 1.04, .46]], .050, 8, 6), c: J });
  }
  return {
    body: mergeParts(parts),
    lights: mergeLights([
      [at(rotG(cylG(.095, .095, .04, 12), Math.PI / 2, 0, 0), 0, .94, .75), 0xfff4cc],
      [at(boxG(.13, .09, .05), 0, .72, -.84), 0xff1a1a],
      [at(boxG(.05, .05, .04), .13, .72, -.84), 0xffa000],
      [at(boxG(.05, .05, .04), -.13, .72, -.84), 0xffa000]
    ])
  };
}

// ============================== REAL INDORE 4W MODELS (MOST SOLD IN MP-09) ==============================
// 1. Maruti Suzuki Swift (#1 most visible hatchback in Indore: stubby sporty nose, floating roof, sloped hatch!)
function swiftParts(L, W){
  const h = L / 2, hw = W / 2;
  const paint = [
    loftSym([
      { z: -h,       pts: [[0, .32], [hw * .78, .34], [hw * .92, .56], [hw * .88, .88], [hw * .76, .98], [0, 1.00]] },
      { z: -h + .36, pts: [[0, .28], [hw * .92, .30], [hw * 1.03, .58], [hw * .98, .94], [hw * .84, 1.02], [0, 1.03]] },
      { z: 0.05,     pts: [[0, .27], [hw * .92, .29], [hw * 1.00, .56], [hw * .97, .93], [hw * .84, 1.00], [0, 1.01]] },
      { z: h - .86,  pts: [[0, .28], [hw * .93, .30], [hw * 1.02, .58], [hw * .97, .90], [hw * .82, .96], [0, .98]] },
      { z: h - .28,  pts: [[0, .30], [hw * .86, .32], [hw * .94, .54], [hw * .88, .78], [hw * .72, .84], [0, .86]] },
      { z: h,        pts: [[0, .34], [hw * .70, .36], [hw * .82, .52], [hw * .74, .68], [hw * .58, .74], [0, .76]] }
    ]),
    // Sporty hatchback floating roof (extends almost to rear edge!)
    loftSym([
      { z: -h + .36, pts: [[0, 1.40], [hw * .66, 1.39], [hw * .68, 1.45], [0, 1.48]] },
      { z: -.20,     pts: [[0, 1.44], [hw * .70, 1.43], [hw * .72, 1.49], [0, 1.52]] },
      { z: .48,      pts: [[0, 1.39], [hw * .66, 1.38], [hw * .68, 1.44], [0, 1.47]] }
    ]),
    at(boxG(.15, .09, .13), hw + .05, 1.02, .68),
    at(boxG(.15, .09, .13), -hw - .05, 1.02, .68),
  ];
  const glass = [
    loftSym([
      { z: -h + .08, pts: [[0, .98], [hw * .82, .98], [hw * .76, 1.04], [0, 1.05]] },
      { z: -h + .38, pts: [[0, .98], [hw * .84, .98], [hw * .68, 1.42], [0, 1.43]] },
      { z: .45,      pts: [[0, .98], [hw * .84, .98], [hw * .68, 1.42], [0, 1.43]] },
      { z: 1.04,     pts: [[0, .94], [hw * .80, .94], [hw * .76, .98], [0, .99]] }
    ])
  ];
  const dark = [
    at(boxG(W * .90, .18, .16), 0, .35, h - .02),
    at(boxG(W * .90, .18, .16), 0, .36, -h + .02),
    at(boxG(W * .52, .22, .08), 0, .58, h + .01), // signature Swift hexagonal grille
    at(boxG(.07, .09, L * .52), hw * .95, .28, 0), at(boxG(.07, .09, L * .52), -hw * .95, .28, 0),
    // Blacked-out A/B/C pillars (Swift's signature floating-roof look!)
    at(rotG(boxG(.06, .52, .09), -.66, 0, .20), hw * .76, 1.18, .76),
    at(rotG(boxG(.06, .52, .09), -.66, 0, -.20), -hw * .76, 1.18, .76),
    at(boxG(.06, .46, .11), hw * .77, 1.20, -.12), at(boxG(.06, .46, .11), -hw * .77, 1.20, -.12),
    at(rotG(boxG(.08, .50, .16), .36, 0, .20), hw * .75, 1.20, -h + .36),
    at(rotG(boxG(.08, .50, .16), .36, 0, -.20), -hw * .75, 1.20, -h + .36),
    ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => at(wheelG(.33, .23), sx * (hw - .10), .33, sz * (h - .78)))
  ];
  const lights = [
    [at(boxG(.38, .14, .08), hw * .62, .68, h - .03), 0xfff4d2],
    [at(boxG(.38, .14, .08), -hw * .62, .68, h - .03), 0xfff4d2],
    [at(boxG(.32, .22, .08), hw * .70, .86, -h + .02), 0xff1a1a],
    [at(boxG(.32, .22, .08), -hw * .70, .86, -h + .02), 0xff1a1a]
  ];
  return { paint, glass, dark, lights };
}

// 2. Maruti Suzuki Wagon R (Iconic Indore tall-boy hatchback: short hood, tall airy cabin, vertical taillights!)
function wagonRParts(L, W){
  const h = L / 2, hw = W / 2;
  const paint = [
    loftSym([
      { z: -h,       pts: [[0, .32], [hw * .88, .34], [hw * .96, .62], [hw * .94, .98], [hw * .88, 1.04], [0, 1.05]] },
      { z: 0.25,     pts: [[0, .30], [hw * .94, .32], [hw * 1.00, .62], [hw * .98, .98], [hw * .90, 1.04], [0, 1.05]] },
      { z: h - .68,  pts: [[0, .30], [hw * .93, .32], [hw * .98, .62], [hw * .95, .94], [hw * .86, 1.00], [0, 1.01]] },
      { z: h - .20,  pts: [[0, .32], [hw * .86, .34], [hw * .92, .60], [hw * .86, .84], [hw * .76, .90], [0, .91]] },
      { z: h,        pts: [[0, .35], [hw * .76, .37], [hw * .82, .58], [hw * .78, .78], [hw * .68, .84], [0, .85]] }
    ]),
    // Signature tall-boy flat roof (1.68m tall!)
    loftSym([
      { z: -h + .12, pts: [[0, 1.60], [hw * .80, 1.60], [hw * .82, 1.66], [0, 1.69]] },
      { z: .62,      pts: [[0, 1.60], [hw * .80, 1.60], [hw * .82, 1.66], [0, 1.69]] }
    ]),
    at(boxG(.14, .10, .12), hw + .05, 1.06, .74),
    at(boxG(.14, .10, .12), -hw - .05, 1.06, .74),
  ];
  const glass = [
    loftSym([
      { z: -h + .06, pts: [[0, 1.02], [hw * .88, 1.02], [hw * .80, 1.62], [0, 1.62]] },
      { z: .60,      pts: [[0, 1.02], [hw * .88, 1.02], [hw * .80, 1.62], [0, 1.62]] },
      { z: 1.08,     pts: [[0, .98], [hw * .84, .98], [hw * .82, 1.03], [0, 1.04]] }
    ])
  ];
  const dark = [
    at(boxG(W * .92, .18, .16), 0, .36, h - .01),
    at(boxG(W * .92, .18, .16), 0, .36, -h + .01),
    at(boxG(W * .54, .20, .06), 0, .64, h + .01),
    at(rotG(boxG(.06, .64, .08), -.50, 0, .12), hw * .83, 1.32, .84),
    at(rotG(boxG(.06, .64, .08), -.50, 0, -.12), -hw * .83, 1.32, .84),
    at(boxG(.06, .60, .10), hw * .84, 1.32, .05), at(boxG(.06, .60, .10), -hw * .84, 1.32, .05),
    at(boxG(.07, .60, .14), hw * .83, 1.32, -h + .16), at(boxG(.07, .60, .14), -hw * .83, 1.32, -h + .16),
    ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => at(wheelG(.31, .21), sx * (hw - .09), .31, sz * (h - .68)))
  ];
  const lights = [
    [at(boxG(.34, .18, .08), hw * .64, .74, h - .02), 0xfff4d2],
    [at(boxG(.34, .18, .08), -hw * .64, .74, h - .02), 0xfff4d2],
    // Signature Wagon R tall vertical pillar-mounted taillights!
    [at(boxG(.14, .58, .08), hw * .84, 1.18, -h + .02), 0xff1a1a],
    [at(boxG(.14, .58, .08), -hw * .84, 1.18, -h + .02), 0xff1a1a]
  ];
  return { paint, glass, dark, lights };
}

// 3. Hyundai Creta (#1 midsize SUV in Indore: bold parametric grille, split LED DRLs, roof rails, connected tailbar!)
function cretaParts(L, W){
  const h = L / 2, hw = W / 2;
  const paint = [
    loftSym([
      { z: -h,       pts: [[0, .40], [hw * .84, .42], [hw * .96, .70], [hw * .94, 1.06], [hw * .84, 1.14], [0, 1.16]] },
      { z: -h + .45, pts: [[0, .36], [hw * .94, .38], [hw * 1.03, .72], [hw * .99, 1.10], [hw * .88, 1.17], [0, 1.19]] },
      { z: .68,      pts: [[0, .36], [hw * .94, .38], [hw * 1.02, .72], [hw * .98, 1.10], [hw * .86, 1.16], [0, 1.18]] },
      { z: h - .42,  pts: [[0, .38], [hw * .90, .40], [hw * .98, .72], [hw * .92, 1.04], [hw * .80, 1.10], [0, 1.12]] },
      { z: h,        pts: [[0, .40], [hw * .78, .42], [hw * .88, .68], [hw * .82, .96], [hw * .70, 1.02], [0, 1.04]] }
    ]),
    loftSym([
      { z: -h + .36, pts: [[0, 1.58], [hw * .74, 1.57], [hw * .76, 1.64], [0, 1.68]] },
      { z: -.20,     pts: [[0, 1.60], [hw * .76, 1.59], [hw * .78, 1.66], [0, 1.70]] },
      { z: .42,      pts: [[0, 1.56], [hw * .74, 1.55], [hw * .76, 1.62], [0, 1.66]] }
    ]),
    at(boxG(.16, .10, .14), hw + .06, 1.18, .66),
    at(boxG(.16, .10, .14), -hw - .06, 1.18, .66),
  ];
  const glass = [
    loftSym([
      { z: -h + .14, pts: [[0, 1.12], [hw * .86, 1.12], [hw * .75, 1.60], [0, 1.60]] },
      { z: .40,      pts: [[0, 1.12], [hw * .86, 1.12], [hw * .75, 1.60], [0, 1.60]] },
      { z: 1.06,     pts: [[0, 1.08], [hw * .84, 1.08], [hw * .80, 1.13], [0, 1.14]] }
    ])
  ];
  const dark = [
    at(boxG(W * .94, .22, .20), 0, .44, h + .01),
    at(boxG(W * .94, .22, .20), 0, .44, -h + .01),
    // Bold wide Hyundai Creta parametric black grille + silver skid plate + side cladding + roof rails
    at(boxG(W * .66, .34, .08), 0, .78, h + .02),
    at(boxG(.12, .14, L * .56), hw * .98, .36, 0), at(boxG(.12, .14, L * .56), -hw * .98, .36, 0),
    at(boxG(.06, .08, 1.95), hw * .68, 1.68, -.68), at(boxG(.06, .08, 1.95), -hw * .68, 1.68, -.68),
    at(rotG(boxG(.07, .56, .10), -.64, 0, .16), hw * .80, 1.36, .74),
    at(rotG(boxG(.07, .56, .10), -.64, 0, -.16), -hw * .80, 1.36, .74),
    at(boxG(.07, .50, .12), hw * .81, 1.36, -.15), at(boxG(.07, .50, .12), -hw * .81, 1.36, -.15),
    at(rotG(boxG(.09, .54, .16), .38, 0, .16), hw * .79, 1.36, -h + .34),
    at(rotG(boxG(.09, .54, .16), .38, 0, -.16), -hw * .79, 1.36, -h + .34),
    ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => at(wheelG(.38, .27), sx * (hw - .10), .38, sz * (h - .94)))
  ];
  const lights = [
    // Signature Creta connected front LED DRL bar + lower split headlamp pods
    [at(boxG(W * .78, .06, .06), 0, .96, h + .02), 0xfff8e6],
    [at(boxG(.24, .14, .08), hw * .68, .72, h + .01), 0xfff4d2],
    [at(boxG(.24, .14, .08), -hw * .68, .72, h + .01), 0xfff4d2],
    // Full-width connected rear LED tailbar
    [at(boxG(W * .82, .10, .07), 0, 1.00, -h), 0xff1818]
  ];
  return { paint, glass, dark, lights };
}

// 4. Tata Nexon (Top-selling Tata coupe-SUV in Indore: sloping coupe hatch, chunky black cladding, razor LED DRLs!)
function nexonParts(L, W){
  const h = L / 2, hw = W / 2;
  const paint = [
    loftSym([
      { z: -h,       pts: [[0, .38], [hw * .80, .40], [hw * .94, .68], [hw * .90, 1.02], [hw * .78, 1.10], [0, 1.12]] },
      { z: -h + .44, pts: [[0, .34], [hw * .93, .36], [hw * 1.03, .68], [hw * .98, 1.06], [hw * .84, 1.14], [0, 1.15]] },
      { z: .50,      pts: [[0, .34], [hw * .93, .36], [hw * 1.02, .68], [hw * .97, 1.04], [hw * .84, 1.12], [0, 1.13]] },
      { z: h - .36,  pts: [[0, .36], [hw * .88, .38], [hw * .96, .66], [hw * .88, .94], [hw * .74, 1.00], [0, 1.02]] },
      { z: h,        pts: [[0, .40], [hw * .74, .42], [hw * .84, .62], [hw * .76, .84], [hw * .62, .90], [0, .92]] }
    ]),
    loftSym([
      { z: -h + .58, pts: [[0, 1.52], [hw * .68, 1.51], [hw * .70, 1.57], [0, 1.60]] },
      { z: -.10,     pts: [[0, 1.56], [hw * .72, 1.55], [hw * .74, 1.61], [0, 1.65]] },
      { z: .46,      pts: [[0, 1.52], [hw * .68, 1.51], [hw * .70, 1.57], [0, 1.60]] }
    ]),
    at(boxG(.16, .09, .13), hw + .06, 1.12, .62),
    at(boxG(.16, .09, .13), -hw - .06, 1.12, .62),
  ];
  const glass = [
    loftSym([
      { z: -h + .14, pts: [[0, 1.08], [hw * .82, 1.08], [hw * .72, 1.16], [0, 1.17]] },
      { z: -h + .56, pts: [[0, 1.08], [hw * .84, 1.08], [hw * .70, 1.54], [0, 1.55]] },
      { z: .44,      pts: [[0, 1.06], [hw * .84, 1.06], [hw * .70, 1.54], [0, 1.55]] },
      { z: 1.04,     pts: [[0, 1.02], [hw * .80, 1.02], [hw * .76, 1.07], [0, 1.08]] }
    ])
  ];
  const dark = [
    at(boxG(W * .94, .22, .18), 0, .42, h + .01),
    at(boxG(W * .94, .22, .18), 0, .42, -h + .01),
    at(boxG(W * .56, .24, .08), 0, .68, h + .02),
    at(boxG(.14, .16, L * .54), hw * .98, .36, 0), at(boxG(.14, .16, L * .54), -hw * .98, .36, 0),
    at(rotG(boxG(.07, .54, .09), -.66, 0, .18), hw * .78, 1.30, .74),
    at(rotG(boxG(.07, .54, .09), -.66, 0, -.18), -hw * .78, 1.30, .74),
    at(rotG(boxG(.09, .58, .16), .56, 0, .18), hw * .76, 1.30, -h + .40),
    at(rotG(boxG(.09, .58, .16), .56, 0, -.18), -hw * .76, 1.30, -h + .40),
    ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => at(wheelG(.37, .26), sx * (hw - .10), .37, sz * (h - .84)))
  ];
  const lights = [
    [at(boxG(.34, .06, .06), hw * .62, .88, h + .01), 0xfff8e6],
    [at(boxG(.34, .06, .06), -hw * .62, .88, h + .01), 0xfff8e6],
    [at(boxG(.20, .14, .07), hw * .66, .66, h + .02), 0xfff2cc],
    [at(boxG(.20, .14, .07), -hw * .66, .66, h + .02), 0xfff2cc],
    [at(boxG(W * .80, .09, .06), 0, .96, -h), 0xff1a1a]
  ];
  return { paint, glass, dark, lights };
}

// Generic traffic 4W mesh builder for any real Indore car silhouette
function traffic4WGeo(partsFn, L, W, wr, wbOff){
  const p = partsFn(L, W), h = L / 2, hw = W / 2;
  const rims = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => ({
    g: at(rotG(cylG(wr * .60, wr * .60, .25, 10), 0, 0, Math.PI / 2), sx * (hw - .10), wr, sz * (h - wbOff)), c: CHROME
  }));
  const isTall = wr > .35 || L < 3.75;
  const extras = [
    { g: at(boxG(W * .48, .035, .04), 0, isTall ? .66 : .58, h + .03), c: CHROME },
    { g: at(rotG(cylG(.05, .05, .03, 10), Math.PI / 2, 0, 0), 0, isTall ? .74 : .64, h + .03), c: CHROME },
    { g: at(boxG(W * .56, .035, .03), 0, isTall ? .88 : .78, -h - .01), c: CHROME },
    { g: at(rotG(cylG(.05, .05, .03, 10), Math.PI / 2, 0, 0), 0, isTall ? .94 : .84, -h - .01), c: CHROME },
    { g: at(rotG(cylG(.04, .04, .14, 8), Math.PI / 2, 0, 0), hw * .54, .30, -h - .03), c: CHROME },
    { g: at(rotG(cylG(.04, .04, .14, 8), Math.PI / 2, 0, 0), -hw * .54, .30, -h - .03), c: CHROME },
    { g: at(boxG(.46, .11, .03), 0, isTall ? .48 : .40, h + .05), c: 0xf0f2f5 }, // front MP09 plate
    { g: at(boxG(.46, .11, .03), 0, isTall ? .56 : .50, -h - .02), c: 0xf0f2f5 }, // rear MP09 plate
    { g: at(boxG(.04, .09, .18), 0, isTall ? 1.66 : 1.50, -h + .58), c: 0x181a1e }, // shark-fin antenna
    ...[-1, 1].map(sx => ({ g: at(boxG(.025, .03, L * .36), sx * (hw * .92), isTall ? 1.06 : .98, -.06), c: CHROME }))
  ];
  const extraLights = [
    [at(boxG(.12, .05, .05), hw * .58, isTall ? .86 : .78, -h - .01), 0xf8fcff],
    [at(boxG(.12, .05, .05), -hw * .58, isTall ? .86 : .78, -h - .01), 0xf8fcff],
    [at(boxG(.10, .05, .05), hw * .76, isTall ? .86 : .78, -h - .01), 0xff9800],
    [at(boxG(.10, .05, .05), -hw * .76, isTall ? .86 : .78, -h - .01), 0xff9800]
  ];
  return {
    body: mergeParts([
      ...p.paint.map(g => ({ g, c: 0xffffff })),
      ...p.glass.map(g => ({ g, c: 0x1a222b })),
      ...p.dark.map(g => ({ g, c: 0x22252a })),
      ...rims,
      ...extras
    ]),
    lights: mergeLights([...p.lights, ...extraLights])
  };
}

// ============================== ADDITIONAL REAL INDORE 2W MODELS ==============================
// 1. Hero Splendor+ (#1 commuter bike in Indore: rectangular headlight cowl, slim flat tank, flat bench seat & luggage rack!)
function splendorGeo(){
  const parts = [], P = 0xffffff, K = 0x181a1d, C = CHROME, J = 0x37474f, H = 0x1e2228;
  // Slim horizontal boxy-sculpted Splendor fuel tank
  parts.push({ g: loftSym([
    { z: -.14, pts: [[0, .74], [.12, .75], [.13, .86], [0, .88]] },
    { z: .20,  pts: [[0, .75], [.14, .76], [.15, .88], [0, .90]] },
    { z: .48,  pts: [[0, .76], [.13, .77], [.13, .88], [0, .90]] }
  ]), c: P });
  // Signature rectangular Splendor headlight fairing cowl + visor
  parts.push({ g: at(boxG(.24, .22, .18), 0, .98, .66), c: P });
  parts.push({ g: at(rotG(boxG(.22, .14, .04), -.32, 0, 0), 0, 1.12, .64), c: K });
  // Slim commuter engine + black exhaust with silver heatshield
  parts.push({ g: at(boxG(.20, .24, .34), 0, .44, .08), c: 0x70767e });
  parts.push({ g: tubeG([[.11, .42, .18], [.16, .30, .14], [.17, .32, -.74]], .036, 10, 6), c: K });
  parts.push({ g: at(rotG(cylG(.042, .042, .42, 8), Math.PI / 2, 0, 0), .18, .32, -.42), c: C });
  // Flat long commuter bench seat + chrome rear carrier/grab-rail + rear MP09 plate
  parts.push({ g: at(boxG(.28, .12, .80), 0, .76, -.44), c: K });
  parts.push({ g: tubeG([[-.14, .78, -.78], [-.14, .82, -.96], [.14, .82, -.96], [.14, .78, -.78]], .018, 8, 6), c: C });
  parts.push({ g: at(boxG(.15, .09, .02), 0, .60, -.92), c: 0xf2f4f7 });
  // Telescopic forks, twin rear shocks, upright commuter bars + mirrors, slim commuter wheels + brake drum
  for (const sx of [-1, 1]){
    parts.push({ g: tubeG([[sx * .09, .29, .72], [sx * .08, .94, .54]], .022, 6, 6), c: C });
    parts.push({ g: tubeG([[sx * .10, .30, -.68], [sx * .11, .68, -.42]], .020, 6, 6), c: C });
    parts.push({ g: tubeG([[sx * .20, 1.05, .54], [sx * .25, 1.20, .52]], .009, 4, 5), c: K });
    parts.push({ g: at(boxG(.09, .055, .02), sx * .26, 1.21, .52), c: K });
  }
  parts.push({ g: tubeG([[-.34, 1.04, .50], [-.14, 1.05, .56], [.14, 1.05, .56], [.34, 1.04, .50]], .020, 8, 6), c: C });
  for (const z of [.72, -.70]){
    parts.push({ g: at(wheelG(.29, .10), 0, .29, z), c: TYRE });
    parts.push({ g: at(rotG(cylG(.18, .18, .11, 10), 0, 0, Math.PI / 2), 0, .29, z), c: C });
  }
  // Upright Indori commuter rider
  parts.push({ g: at(rotG(capG(.165, .36, 4, 10), .12, 0, 0), 0, 1.18, -.22), c: J });
  parts.push({ g: at(sphG(.16, 12, 10), 0, 1.57, -.14), c: H });
  parts.push({ g: at(rotG(cylG(.162, .158, .09, 12, 1, false, -Math.PI * .36, Math.PI * .72), 0, 0, 0), 0, 1.56, -.12), c: 0x16222c });
  for (const sx of [-1, 1]){
    parts.push({ g: tubeG([[sx * .14, .82, -.24], [sx * .18, .66, .08], [sx * .16, .34, .02]], .058, 8, 6), c: 0x1e293b });
    parts.push({ g: tubeG([[sx * .19, 1.32, -.16], [sx * .25, 1.14, .18], [sx * .32, 1.04, .50]], .046, 8, 6), c: J });
  }
  return {
    body: mergeParts(parts),
    lights: mergeLights([
      [at(boxG(.19, .12, .05), 0, .98, .75), 0xfff4cc],
      [at(boxG(.12, .08, .05), 0, .74, -.90), 0xff1a1a],
      [at(boxG(.05, .04, .04), .12, .74, -.90), 0xffa000],
      [at(boxG(.05, .04, .04), -.12, .74, -.90), 0xffa000]
    ])
  };
}

// 2. Bajaj Pulsar 150 / N160 (Indore's sporty street bike: muscular tank shrouds, sharp bikini fairing, split seat!)
function pulsarGeo(){
  const parts = [], P = 0xffffff, K = 0x16181c, C = CHROME, J = 0x212121, H = 0x101216;
  // Muscular sculpted Pulsar fuel tank + aggressive tank shrouds
  parts.push({ g: loftSym([
    { z: -.16, pts: [[0, .74], [.11, .76], [.12, .88], [0, .90]] },
    { z: .18,  pts: [[0, .76], [.22, .82], [.24, .96], [.16, 1.03], [0, 1.05]] },
    { z: .48,  pts: [[0, .72], [.22, .76], [.21, .92], [.13, .98], [0, 1.00]] },
    { z: .58,  pts: [[0, .76], [.10, .80], [.09, .90], [0, .92]] }
  ]), c: P });
  // Sharp wolf-eyed bikini headlight fairing + tinted sports visor
  parts.push({ g: loftSym([
    { z: .54, pts: [[0, .84], [.16, .88], [.14, 1.06], [0, 1.12]] },
    { z: .76, pts: [[0, .86], [.09, .90], [.06, 1.02], [0, 1.04]] }
  ]), c: P });
  parts.push({ g: at(rotG(boxG(.18, .18, .04), -.52, 0, 0), 0, 1.12, .62), c: 0x101820 });
  // Exposed black perimeter frame + matte black engine + sporty upswept exhaust + rear plate
  parts.push({ g: at(boxG(.24, .32, .42), 0, .50, .06), c: 0x2b2f36 });
  parts.push({ g: tubeG([[.12, .44, .18], [.19, .32, .05], [.20, .44, -.76]], .046, 10, 6), c: K });
  parts.push({ g: at(boxG(.15, .09, .02), 0, .68, -.92), c: 0xf2f4f7 });
  // Split stepped sporty seat + sharp tail cowl
  parts.push({ g: at(boxG(.28, .10, .38), 0, .74, -.26), c: K });
  parts.push({ g: at(rotG(boxG(.24, .10, .36), .18, 0, 0), 0, .86, -.62), c: K });
  parts.push({ g: at(rotG(boxG(.24, .12, .42), .22, 0, 0), 0, .82, -.68), c: P });
  for (const sx of [-1, 1]){
    parts.push({ g: tubeG([[sx * .10, .30, .76], [sx * .09, .96, .52]], .026, 6, 6), c: K });
    parts.push({ g: tubeG([[sx * .22, 1.01, .50], [sx * .28, 1.16, .48]], .009, 4, 5), c: K });
    parts.push({ g: at(boxG(.10, .05, .02), sx * .29, 1.17, .48), c: K });
  }
  parts.push({ g: tubeG([[-.36, 1.00, .46], [-.14, 1.02, .54], [.14, 1.02, .54], [.36, 1.00, .46]], .022, 8, 6), c: K });
  parts.push({ g: at(rotG(cylG(.20, .20, .02, 10), 0, 0, Math.PI / 2), -.08, .30, .76), c: 0x9aa4ae }); // front brake disc
  for (const z of [.76, -.74]){
    parts.push({ g: at(wheelG(.30, .14), 0, .30, z), c: TYRE });
    parts.push({ g: at(rotG(cylG(.18, .18, .15, 10), 0, 0, Math.PI / 2), 0, .30, z), c: 0x37474f });
  }
  // Sporty leaned-forward rider
  parts.push({ g: at(rotG(capG(.175, .36, 4, 10), .38, 0, 0), 0, 1.18, -.16), c: J });
  parts.push({ g: at(sphG(.165, 12, 10), 0, 1.54, .02), c: H });
  parts.push({ g: at(rotG(cylG(.167, .163, .09, 12, 1, false, -Math.PI * .36, Math.PI * .72), 0, 0, 0), 0, 1.53, .04), c: 0x10202a });
  for (const sx of [-1, 1]){
    parts.push({ g: tubeG([[sx * .15, .82, -.22], [sx * .22, .68, .10], [sx * .18, .36, -.04]], .062, 8, 6), c: 0x1a2332 });
    parts.push({ g: tubeG([[sx * .21, 1.30, -.04], [sx * .28, 1.12, .22], [sx * .34, 1.00, .46]], .048, 8, 6), c: J });
  }
  return {
    body: mergeParts(parts),
    lights: mergeLights([
      [at(boxG(.18, .12, .05), 0, .94, .78), 0xeef8ff],
      [at(boxG(.14, .08, .05), 0, .86, -.88), 0xff1a1a],
      [at(boxG(.05, .04, .04), .12, .84, -.88), 0xffa000],
      [at(boxG(.05, .04, .04), -.12, .84, -.88), 0xffa000]
    ])
  };
}

// 3. Modern EV Scooter (TVS iQube / Ola S1: sleek minimalist rounded-boxy body + full-width front LED DRL bar!)
function evScooterGeo(){
  const parts = [], P = 0xffffff, K = 0x1c1e22, C = CHROME, J = 0x00695c, H = 0x263238;
  // Clean minimalist boxy-rounded rear EV body
  parts.push({ g: loftSym([
    { z: -.86, pts: [[0, .40], [.18, .42], [.20, .64], [.16, .72], [0, .74]] },
    { z: -.36, pts: [[0, .34], [.23, .36], [.26, .62], [.22, .74], [0, .76]] },
    { z: .10,  pts: [[0, .32], [.22, .34], [.24, .52], [.20, .64], [0, .66]] }
  ]), c: P });
  // Smooth flush minimalist EV front apron + flat floorboard + digital handlebar cowl
  parts.push({ g: loftSym([
    { z: .42, pts: [[0, .32], [.23, .34], [.24, .72], [.21, .98], [0, 1.00]] },
    { z: .68, pts: [[0, .36], [.21, .38], [.22, .74], [.19, .98], [0, 1.00]] },
    { z: .76, pts: [[0, .44], [.14, .46], [.15, .74], [.12, .94], [0, .96]] }
  ]), c: P });
  parts.push({ g: at(boxG(.44, .07, .50), 0, .31, .28), c: K });
  parts.push({ g: at(boxG(.40, .12, .76), 0, .77, -.32), c: 0x2c2e33 });
  parts.push({ g: at(boxG(.46, .10, .16), 0, 1.08, .58), c: P });
  parts.push({ g: tubeG([[-.36, 1.06, .52], [-.18, 1.06, .58], [.18, 1.06, .58], [.36, 1.06, .52]], .022, 8, 6), c: K });
  for (const sx of [-1, 1]){
    parts.push({ g: tubeG([[sx * .22, 1.08, .55], [sx * .27, 1.22, .56]], .009, 4, 5), c: K });
    parts.push({ g: at(boxG(.09, .055, .02), sx * .28, 1.23, .56), c: K });
  }
  parts.push({ g: at(boxG(.15, .09, .02), 0, .50, -.88), c: 0x2e7d32 }); // authentic green Indian EV number plate!
  parts.push({ g: at(rotG(cylG(.16, .16, .02, 10), 0, 0, Math.PI / 2), -.07, .24, .68), c: 0x9aa4ae });
  for (const z of [.68, -.62]){
    parts.push({ g: at(wheelG(.24, .12), 0, .24, z), c: TYRE });
    parts.push({ g: at(rotG(cylG(.15, .15, .14, 10), 0, 0, Math.PI / 2), 0, .24, z), c: C });
  }
  // Rider
  parts.push({ g: at(rotG(capG(.165, .34, 4, 10), .12, 0, 0), 0, 1.16, -.18), c: J });
  parts.push({ g: at(sphG(.16, 12, 10), 0, 1.56, -.10), c: H });
  parts.push({ g: at(rotG(cylG(.162, .158, .09, 12, 1, false, -Math.PI * .36, Math.PI * .72), 0, 0, 0), 0, 1.55, -.08), c: 0x10202a });
  for (const sx of [-1, 1]){
    parts.push({ g: tubeG([[sx * .14, .82, -.16], [sx * .18, .72, .20], [sx * .16, .38, .26]], .060, 8, 6), c: 0x1e293b });
    parts.push({ g: tubeG([[sx * .20, 1.32, -.14], [sx * .26, 1.14, .16], [sx * .32, 1.06, .52]], .048, 8, 6), c: J });
  }
  return {
    body: mergeParts(parts),
    lights: mergeLights([
      // Signature EV horizontal LED DRL lightbar across the front apron!
      [at(boxG(.34, .06, .05), 0, .86, .77), 0xdff8ff],
      [at(boxG(.28, .06, .05), 0, .68, -.88), 0xff1a1a],
      [at(boxG(.05, .04, .04), .18, .68, -.87), 0xffa000],
      [at(boxG(.05, .04, .04), -.18, .68, -.87), 0xffa000]
    ])
  };
}
const VC_MAT = () => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .32, metalness: .35, clearcoat: .75, clearcoatRoughness: .14, envMap: ENV, envMapIntensity: 1.05 });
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

// Grounded underbody contact shadow decal (eliminates any "floating" look like GTA V!)
const carShadowT = new THREE.CanvasTexture(cnv(128, 128, g => {
  g.clearRect(0, 0, 128, 128);
  const gr = g.createRadialGradient(64, 64, 18, 64, 64, 62);
  gr.addColorStop(0, 'rgba(0,0,0,0.68)');
  gr.addColorStop(.62, 'rgba(0,0,0,0.42)');
  gr.addColorStop(.86, 'rgba(0,0,0,0.12)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
}));
const carShadowMat = new THREE.MeshBasicMaterial({ map: carShadowT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
function addContactShadow(root, W, L){
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.24, L * 1.14).rotateX(-Math.PI / 2), carShadowMat);
  sh.position.y = .032; sh.renderOrder = 1; root.add(sh); return sh;
}

// player / hero cars (individual meshes with GTA-style clearcoat paint, chrome trim, wheel arches & contact shadow)
const CAR_COLORS = [0xc81d25, 0x111317, 0xeeeeee, 0x1565c0, 0xf2b705];
function buildHeroCar(color, plate, opts){
  opts = opts || {};
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const L = opts.L || 4.40, W = opts.W || 1.82, h = L / 2, hw = W / 2;
  const style = opts.style || (opts.suv ? 'suv' : opts.sports ? 'sports' : 'sedan');
  const p = style === 'swift' ? swiftParts(L, W)
          : style === 'wagonr' ? wagonRParts(L, W)
          : style === 'creta' ? cretaParts(L, W)
          : style === 'nexon' ? nexonParts(L, W)
          : style === 'suv' ? suvParts(L, W)
          : style === 'sports' ? sportsParts(L, W)
          : sedanParts(L, W);
  addContactShadow(root, W, L);
  const paintM = new THREE.MeshPhysicalMaterial({ color, vertexColors: true, metalness: .60, roughness: .20, clearcoat: 1.0, clearcoatRoughness: .06, envMap: ENV, envMapIntensity: 1.4 });
  const paintParts = p.paint.map(g => ({ g, c: 0xffffff })); if (opts.stripe) paintParts.push(...opts.stripe);
  const paint = new THREE.Mesh(mergeParts(paintParts), paintM);
  const glassM = new THREE.MeshPhysicalMaterial({ color: GLASS, metalness: .92, roughness: .04, clearcoat: 1.0, clearcoatRoughness: .04, envMap: ENV, envMapIntensity: 1.55 });
  const glass = new THREE.Mesh(mergeParts(p.glass.map(g => ({ g, c: 0xffffff }))), glassM);
  const wr = opts.wr || (opts.suv ? .41 : .35), ww = opts.ww || (opts.suv ? .30 : (opts.sports ? .27 : .25));
  const wbOff = opts.wbOff || 1.0;
  // Extra GTA-grade dark trim: sculpted wheel-arch brows, windshield wipers, shark-fin antenna, rear hatch wiper & smoked light housings
  const darkExtras = [];
  if (style !== 'suv'){
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]){
      const brow = new THREE.TorusGeometry(wr + .055, .038, 6, 14, Math.PI);
      brow.rotateY(Math.PI / 2);
      darkExtras.push(at(brow, sx * (hw - .02), wr + .01, sz * (h - wbOff)));
    }
  }
  const roofY = style === 'wagonr' ? 1.69 : style === 'suv' ? 1.84 : style === 'creta' ? 1.70 : style === 'nexon' ? 1.65 : style === 'swift' ? 1.51 : style === 'sports' ? 1.34 : 1.48;
  const cowlY = style === 'suv' ? 1.18 : style === 'creta' ? 1.12 : style === 'nexon' ? 1.06 : style === 'wagonr' ? 1.03 : style === 'sports' ? .90 : .99;
  const cowlZ = style === 'wagonr' ? 1.02 : style === 'swift' ? .98 : style === 'suv' ? .86 : .94;
  // Shark-fin roof antenna + front windshield wipers + rear hatch wiper on hatchbacks/SUVs
  darkExtras.push(at(rotG(boxG(.045, .10, .20), -.35, 0, 0), 0, roofY + .04, -h + .68));
  darkExtras.push(at(rotG(boxG(.42, .025, .025), 0, 0, .14), .24, cowlY + .04, cowlZ));
  darkExtras.push(at(rotG(boxG(.42, .025, .025), 0, 0, .14), -.24, cowlY + .04, cowlZ));
  if (style === 'swift' || style === 'wagonr' || style === 'creta' || style === 'nexon'){
    darkExtras.push(at(rotG(boxG(.34, .025, .025), 0, 0, -.12), .10, cowlY + .10, -h + .14));
  }
  const darkNoWheels = (opts.damageable ? p.dark.slice(2, p.dark.length - 4) : p.dark.slice(0, p.dark.length - 4)).concat(darkExtras);
  const darkM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .48, metalness: .35, envMap: ENV, envMapIntensity: .75 });
  const dark = new THREE.Mesh(mergeParts(darkNoWheels.map(g => ({ g, c: DARKP }))), darkM);
  // High-gloss Chrome Trim: radiator grille slats, front & rear brand emblem, rear chrome garnish bar, window beltline & door handles!
  const chromeParts = [];
  const grY = style === 'suv' ? .86 : style === 'creta' ? .78 : style === 'nexon' ? .68 : style === 'wagonr' ? .64 : style === 'sports' ? .46 : .62;
  const tailY = style === 'wagonr' ? .96 : style === 'creta' ? 1.00 : style === 'nexon' ? .96 : style === 'suv' ? .96 : style === 'swift' ? .86 : style === 'sports' ? .78 : .80;
  // Front chrome grille bars + center emblem badge
  chromeParts.push(at(boxG(W * .44, .026, .04), 0, grY + .05, h + .04));
  chromeParts.push(at(boxG(W * .40, .022, .04), 0, grY - .03, h + .04));
  chromeParts.push(at(rotG(cylG(.065, .065, .04, 12), Math.PI / 2, 0, 0), 0, grY + .01, h + .05));
  // Rear chrome trunk garnish strip + center emblem + chrome twin exhaust rings
  chromeParts.push(at(boxG(W * .56, .035, .04), 0, tailY - .12, -h - .01));
  chromeParts.push(at(rotG(cylG(.055, .055, .04, 12), Math.PI / 2, 0, 0), 0, tailY - .06, -h - .015));
  chromeParts.push(at(rotG(cylG(.048, .048, .12, 10), Math.PI / 2, 0, 0), .44, .32, -h - .04));
  chromeParts.push(at(rotG(cylG(.048, .048, .12, 10), Math.PI / 2, 0, 0), -.44, .32, -h - .04));
  // Side chrome window beltline trim + chrome door handles
  for (const sx of [-1, 1]){
    chromeParts.push(at(boxG(.03, .028, L * .46), sx * (hw * .91), cowlY - .01, -.18));
    chromeParts.push(at(boxG(.045, .036, .16), sx * (hw * .98), cowlY - .15, .04));
    if (style !== 'sports' && style !== 'suv') chromeParts.push(at(boxG(.045, .036, .16), sx * (hw * .98), cowlY - .15, -.74));
  }
  const chromeM = new THREE.MeshStandardMaterial({ color: 0xe6ecf2, metalness: .95, roughness: .12, envMap: ENV, envMapIntensity: 1.65 });
  const chrome = new THREE.Mesh(mergeParts(chromeParts.map(g => ({ g, c: 0xffffff }))), chromeM);
  // Multi-element LED lights: add crisp white reverse-light strips, amber turn corners & high-mount LED stop lamp!
  const extraLights = [
    [at(boxG(.16, .045, .06), hw * .58, tailY - .05, -h - .01), 0xf8fbff],  // white reverse light R
    [at(boxG(.16, .045, .06), -hw * .58, tailY - .05, -h - .01), 0xf8fbff], // white reverse light L
    [at(boxG(.10, .055, .06), hw * .78, tailY + .03, -h - .005), 0xff9100], // amber indicator R
    [at(boxG(.10, .055, .06), -hw * .78, tailY + .03, -h - .005), 0xff9100],// amber indicator L
    [at(boxG(.34, .038, .05), 0, roofY - .08, -h + (style === 'sedan' ? .96 : .22)), 0xff1e1e] // high-mount 3rd brake light
  ];
  const lm = LIGHT_MAT(); VEH_LIGHT_MATS.push(lm);
  const lights = new THREE.Mesh(mergeLights(p.lights.concat(extraLights)), lm);
  [paint, glass, dark, chrome].forEach(m => { m.castShadow = true; m.receiveShadow = true; body.add(m); }); body.add(lights);
  let dmg = null;
  const origCol = new THREE.Color(color);
  // Sculpted radial tires + 5-spoke alloy rims + brake calipers!
  const tyreG = wheelG(wr, ww);
  const rimG = mergeParts(alloyRimParts(wr, ww));
  const tyreM = new THREE.MeshStandardMaterial({ color: TYRE, roughness: .86, metalness: .05 });
  const rimM = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .90, roughness: .16, envMap: ENV, envMapIntensity: 1.4 });
  const discM = new THREE.MeshStandardMaterial({ color: 0xa4acb4, metalness: .85, roughness: .30 });
  const calM = new THREE.MeshStandardMaterial({ color: opts.sports ? 0xd32f2f : 0x455a64, roughness: .38, metalness: .45 });
  const discG = rotG(cylG(wr * .48, wr * .48, .04, 14), 0, 0, Math.PI / 2);
  const calG = boxG(.08, wr * .34, wr * .24);
  const wheels = [];
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]){
    const steer = new THREE.Group(), spin = new THREE.Group();
    steer.position.set(sx * (W / 2 - (opts.suv ? .08 : .10)), wr, sz * (L / 2 - wbOff));
    steer.add(spin); root.add(steer);
    const t = new THREE.Mesh(tyreG, tyreM); t.castShadow = true; spin.add(t);
    spin.add(new THREE.Mesh(rimG, rimM));
    const disc = new THREE.Mesh(discG, discM); disc.position.x = -sx * .03; spin.add(disc);
    const cal = new THREE.Mesh(calG, calM); cal.position.set(-sx * .02, .02, sz > 0 ? -.12 : .12); steer.add(cal);
    wheels.push({ steer, spin, front: sz > 0 });
  }
  if (opts.damageable){
    const bm = new THREE.MeshStandardMaterial({ color: DARKP, roughness: .52, metalness: .35, envMap: ENV });
    const engM = new THREE.MeshStandardMaterial({ color: 0x161618, roughness: .95, metalness: .4 });
    const by = opts.suv ? .48 : (opts.sports ? .27 : .35);
    const bumpGeo = (w, h, d, flip) => loftSym([
      { z: flip ? d * .5 : -d * .5, pts: [[0, -h * .5], [w * .48, -h * .46], [w * .50, 0], [w * .46, h * .5], [0, h * .5]] },
      { z: flip ? -d * .5 : d * .5, pts: [[0, -h * .42], [w * .38, -h * .38], [w * .41, 0], [w * .38, h * .44], [0, h * .46]] }
    ]);
    const bw = opts.suv ? W * 1.02 : W * .88, bh = opts.suv ? .22 : .16;
    const fBump = new THREE.Mesh(bumpGeo(bw, bh, .20, false), bm); fBump.position.set(0, by, L / 2 - .02); fBump.castShadow = true; body.add(fBump);
    const rBump = new THREE.Mesh(bumpGeo(bw, bh, .20, true), bm); rBump.position.set(0, by, -L / 2 + .02); rBump.castShadow = true; body.add(rBump);
    // exposed dark engine bay & trunk cavity (only visible when hood/trunk pop or tear off)
    const eng = new THREE.Mesh(boxG(W * .66, .22, .92), engM); eng.position.set(0, .78, 1.30); eng.visible = false; body.add(eng);
    const cav = new THREE.Mesh(boxG(W * .68, .20, .82), engM); cav.position.set(0, .80, -1.62); cav.visible = false; body.add(cav);
    // hinged damage panels (hidden when pristine so smooth lofted bodywork shows seamlessly!)
    const panelM = new THREE.MeshPhysicalMaterial({ color, metalness: .58, roughness: .22, clearcoat: 1.0, clearcoatRoughness: .07, envMap: ENV, envMapIntensity: 1.35 });
    const hoodP = new THREE.Group(); hoodP.position.set(0, opts.suv ? 1.18 : (opts.sports ? .91 : .98), .82); hoodP.visible = false;
    const hood = new THREE.Mesh(boxG(W * .78, .05, 1.16), panelM); hood.position.set(0, 0, .58); hood.castShadow = true; hoodP.add(hood); body.add(hoodP);
    const trunkP = new THREE.Group(); trunkP.position.set(0, opts.suv ? 1.18 : .98, -1.25); trunkP.visible = false;
    const trunk = new THREE.Mesh(boxG(W * .78, .05, .86), panelM); trunk.position.set(0, 0, -.42); trunk.castShadow = true; trunkP.add(trunk); body.add(trunkP);
    const doorL = new THREE.Group(); doorL.position.set(W / 2 - .01, .66, .55); doorL.visible = false;
    const dLm = new THREE.Mesh(boxG(.06, .50, 1.20), panelM); dLm.position.set(0, 0, -.60); dLm.castShadow = true; doorL.add(dLm); body.add(doorL);
    const doorR = new THREE.Group(); doorR.position.set(-W / 2 + .01, .66, .55); doorR.visible = false;
    const dRm = new THREE.Mesh(boxG(.06, .50, 1.20), panelM); dRm.position.set(0, 0, -.60); dRm.castShadow = true; doorR.add(dRm); body.add(doorR);
    dmg = { fBump, rBump, hoodP, trunkP, doorL, doorR, glass, glassM, origCol,
      lost: { f: 0, r: 0, h: 0, t: 0, dl: 0, dr: 0, g: 0 }, cracked: false,
      setColor(c){ this.origCol.set(c); paintM.color.set(c); panelM.color.set(c); },
      apply(hp, car){
        const k = clamp(1 - hp / 100, 0, 1);
        const pc = this.origCol.getHex();
        paintM.roughness = panelM.roughness = lerp(.22, .92, k);
        paintM.clearcoat = panelM.clearcoat = lerp(1.0, .05, k);
        paintM.color.copy(this.origCol).multiplyScalar(lerp(1, .38, k * k));
        panelM.color.copy(paintM.color);
        body.scale.set(lerp(1, .97, k), lerp(1, .89, k), lerp(1, .92, k));
        const burst = (ox, oz, col, big) => { if (car && typeof debris !== 'undefined') debris.burst(car.x + Math.sin(car.th) * oz + Math.cos(car.th) * ox, car.y + .7, car.z + Math.cos(car.th) * oz - Math.sin(car.th) * ox, big ? 5 : 10, col, big); };
        const cr = hp < 72;
        if (cr !== this.cracked){ this.cracked = cr; glassM.map = cr ? crackedGlassT : null; glassM.color.set(cr ? 0x9aa8b4 : GLASS); glassM.needsUpdate = true; }
        if (hp < 28 && !this.lost.g){ this.lost.g = 1; glass.visible = false; burst(0, .2, 0xcfe8ff, false); }
        if (hp < 52 && !this.lost.f){ this.lost.f = 1; fBump.visible = false; burst(0, 2.2, DARKP, true); }
        else if (!this.lost.f){ fBump.visible = true; fBump.rotation.z = hp < 82 ? .18 * (82 - hp) / 30 : 0; fBump.position.y = hp < 82 ? by - .08 : by; }
        if (hp < 45 && !this.lost.r){ this.lost.r = 1; rBump.visible = false; burst(0, -2.2, DARKP, true); }
        else if (!this.lost.r){ rBump.visible = true; rBump.rotation.z = hp < 75 ? -.18 * (75 - hp) / 30 : 0; rBump.position.y = hp < 75 ? by - .08 : by; }
        eng.visible = hp < 68; cav.visible = hp < 65;
        if (hp < 24 && !this.lost.h){ this.lost.h = 1; hoodP.visible = false; burst(0, 1.4, pc, true); }
        else if (!this.lost.h){ hoodP.visible = hp < 68; hoodP.rotation.x = hp < 68 ? -clamp((68 - hp) / 60, 0, .75) : 0; hoodP.rotation.z = hp < 50 ? .12 : 0; }
        if (hp < 16 && !this.lost.t){ this.lost.t = 1; trunkP.visible = false; burst(0, -1.7, pc, true); }
        else if (!this.lost.t){ trunkP.visible = hp < 65; trunkP.rotation.x = hp < 65 ? clamp((65 - hp) / 55, 0, .92) : 0; trunkP.rotation.z = hp < 45 ? -.14 : 0; }
        if (hp < 32 && !this.lost.dr){ this.lost.dr = 1; doorR.visible = false; burst(-1, 0, pc, true); }
        else if (!this.lost.dr){ doorR.visible = hp < 58; doorR.rotation.y = hp < 58 ? -clamp((58 - hp) / 45, 0, .65) : 0; }
        if (hp < 18 && !this.lost.dl){ this.lost.dl = 1; doorL.visible = false; burst(1, 0, pc, true); }
        else if (!this.lost.dl){ doorL.visible = hp < 50; doorL.rotation.y = hp < 50 ? clamp((50 - hp) / 45, 0, .6) : 0; }
        if (wheels[0]) wheels[0].steer.rotation.z = hp < 35 ? .28 : 0;
        if (wheels[1]) wheels[1].steer.rotation.z = hp < 15 ? -.24 : 0;
      },
      reset(){
        for (const k in this.lost) this.lost[k] = 0;
        fBump.visible = rBump.visible = glass.visible = true;
        hoodP.visible = trunkP.visible = doorL.visible = doorR.visible = eng.visible = cav.visible = false;
        fBump.rotation.z = rBump.rotation.z = hoodP.rotation.x = hoodP.rotation.z = trunkP.rotation.x = trunkP.rotation.z = doorL.rotation.y = doorR.rotation.y = 0;
        fBump.position.y = rBump.position.y = by; body.scale.set(1, 1, 1);
        if (wheels[0]) wheels[0].steer.rotation.z = 0; if (wheels[1]) wheels[1].steer.rotation.z = 0;
        this.apply(100);
      }
    };
  }
  if (plate){
    const pm = new THREE.MeshBasicMaterial({ map: plateTex(plate) }); const pg = new THREE.PlaneGeometry(.52, .13);
    const f = new THREE.Mesh(pg, pm); f.position.set(0, opts.suv ? .52 : .40, L / 2 + .12); body.add(f);
    const b = new THREE.Mesh(pg, pm); b.position.set(0, opts.suv ? .56 : .52, -L / 2 - .10); b.rotation.y = Math.PI; body.add(b);
  }
  let bar = null;
  if (opts.lightbar){
    const barBase = new THREE.Mesh(boxG(1.32, .06, .34), new THREE.MeshStandardMaterial({ color: 0x1a1a1e, roughness: .4, metalness: .6 }));
    barBase.position.set(0, 1.84, -.18); body.add(barBase);
    const red = new THREE.MeshBasicMaterial({ color: 0x330000, toneMapped: false }), blue = new THREE.MeshBasicMaterial({ color: 0x000833, toneMapped: false });
    const r = new THREE.Mesh(boxG(.54, .12, .28), red), b = new THREE.Mesh(boxG(.54, .12, .28), blue);
    r.position.set(.34, 1.91, -.18); b.position.set(-.34, 1.91, -.18); body.add(r); body.add(b);
    bar = { red, blue };
  }
  return { root, body, wheels, paintM, lights: lm, bar, dmg };
}

// ============================== CAR PHYSICS ==============================
class Car {
  constructor(model, o){
    o = o || {};
    this.m = model; this.x = 0; this.z = 0; this.y = 0; this.vy = 0; this.th = 0; this.vx = 0; this.vz = 0; this.vf = 0; this.vl = 0; this.steer = 0; this.spin = 0;
    this.maxV = o.maxV || 38; this.acc = o.acc || 14; this.brk = o.brk || 28; this.grip = o.grip || 9; this.turn = o.turn || 1; this.mass = o.mass || 1.4; this.armor = o.armor || 1;
    this.is2W = typeof IS_2W === 'function' ? IS_2W(o.kind) : false;
    this.ctl = { thr: 0, brk: 0, st: 0, hb: 0, nitro: 0 };
    this.wrot = 0; this.roll = 0; this.pitch = 0; this.impact = 0; this.drift = 0; this.speed = 0; this.r = 1.0; this.off = 1.25; this._waterT = 0;
    this.air = false; this.airT = 0; this.airX = 0; this.airZ = 0; this.lastJump = null; this.justLaunched = false;
  }
  place(x, z, th){ this.x = x; this.z = z; this.th = th; this.vx = this.vz = this.vf = this.vl = this.vy = 0; this.spin = 0; this._waterT = 0; this.air = false; this.airT = 0; this.y = groundAt(x, z); this.sync(0); }
  step(dt){
    const c = this.ctl, fx = Math.sin(this.th), fz = Math.cos(this.th), rx = -fz, rz = fx;
    let vf = this.vx * fx + this.vz * fz, vl = this.vx * rx + this.vz * rz;
    const nit = c.nitro ? 1 : 0, max = this.maxV * (nit ? 1.3 : 1), acc = this.acc * (nit ? 1.7 : 1);
    if (!this.air){
      if (c.thr > 0){ if (vf < -.3) vf = Math.min(0, vf + this.brk * dt); else if (vf < max) vf += acc * c.thr * dt * clamp(1.2 - vf / max, .12, 1); }
      if (c.brk > 0){ if (vf > .3) vf = Math.max(0, vf - this.brk * dt * c.brk); else if (vf > -12) vf -= 12 * dt * c.brk; }
      if (vf > max) vf -= (vf - max) * 1.2 * dt;
      vf -= vf * (.05 + .0018 * Math.abs(vf)) * dt;
      if (!c.thr && !c.brk){ const rl = 2.2 * dt; vf = Math.abs(vf) < rl ? 0 : vf - Math.sign(vf) * rl; }
      let grip = this.grip;
      if (c.hb){ grip = Math.max(1.2, this.grip * .18); const hbB = 5 * dt; vf = Math.abs(vf) < hbB ? 0 : vf - Math.sign(vf) * hbB; }
      vl *= Math.exp(-grip * dt);
    } else {
      vf *= Math.exp(-.18 * dt); vl *= Math.exp(-.5 * dt);
    }
    if (c.hold){ vf = 0; vl = 0; }
    const sp = Math.abs(vf), maxSt = lerp(.62, .22, clamp(sp / 42, 0, 1)) * this.turn;
    this.steer += (c.st * maxSt - this.steer) * Math.min(1, dt * (6.5 + this.turn * 1.2));
    let yaw = this.air ? 0 : -(vf / 2.6) * Math.tan(this.steer) * (c.hb ? 1.4 : 1);
    this.vx = fx * vf + rx * vl; this.vz = fz * vf + rz * vl;
    this.th += (yaw + this.spin) * dt; this.spin *= Math.exp(-4 * dt);
    this.x += this.vx * dt; this.z += this.vz * dt;
    // Kanh River water drag & splash feedback
    if (typeof inWater === 'function' && inWater(this.x, this.z)){
      this._waterT += dt;
      const wd = Math.exp(-3.4 * dt); this.vx *= wd; this.vz *= wd; vf *= wd;
      if (typeof smoke !== 'undefined' && Math.random() < .45) smoke.emit(this.x + (Math.random() - .5) * 1.2, .12, this.z + (Math.random() - .5) * 1.2, (Math.random() - .5) * 1.6, 1.5, (Math.random() - .5) * 1.6, 1.1, .55);
    } else {
      this._waterT = 0;
    }
    this.vf = vf; this.vl = vl; this.speed = Math.hypot(this.vx, this.vz);
    this.drift = !this.air && Math.abs(vl) > 3.5 && sp > 9 ? Math.abs(vl) : 0;
    this.impact = resolveCar(this);
    // Vertical stunt ramp & airtime physics
    const gY = groundAt(this.x, this.z);
    const rm = typeof rampAt === 'function' ? rampAt(this.x, this.z) : null;
    const surfY = rm ? gY + rm.h : gY;
    this.justLaunched = false;
    if (this.air || this.y > surfY + .22 || this.vy > .5){
      if (!this.air){ this.air = true; this.airT = .01; this.airX = this.x; this.airZ = this.z; }
      this.vy -= 17.5 * dt;
      this.y += this.vy * dt;
      this.airT += dt;
      this.pitch = lerp(this.pitch, clamp(-this.vy * .034, -.36, .22), Math.min(1, dt * 6));
      if (this.y <= surfY){
        this.y = surfY;
        if (this.airT > .32){
          const dist = Math.round(Math.hypot(this.x - this.airX, this.z - this.airZ));
          if (dist >= 6) this.lastJump = { dist, airT: this.airT };
        }
        this.vy = 0; this.air = false; this.airT = 0;
      }
    } else if (rm && rm.h > .08){
      this.y = Math.max(this.y, surfY);
      const vRamp = this.vx * rm.fx + this.vz * rm.fz;
      this.pitch = lerp(this.pitch, vRamp >= 0 ? -Math.atan(rm.slope) : Math.atan(rm.slope), Math.min(1, dt * 18));
      if (rm.u > rm.L * .22 && vRamp > 8){
        this.vy = clamp(vRamp * rm.slope * 2.15, 7.5, 19.5);
        this.air = true; this.airT = .01; this.airX = this.x; this.airZ = this.z; this.justLaunched = true;
      }
    } else {
      this.y = lerp(this.y, surfY, Math.min(1, dt * 12));
      const pitchTarget = (c.brk && vf > 1 ? .045 : 0) - (c.thr && vf < max * .6 ? (this.is2W && nit ? .085 : .025) : 0);
      this.pitch = lerp(this.pitch, clamp(pitchTarget, -.09, .05), Math.min(1, dt * 5));
    }
    this.wrot += vf * dt / .35;
    const rollTarget = this.is2W ? clamp(yaw * vf * .036, -.32, .32) : clamp(-yaw * vf * .012, -.09, .09);
    this.roll = lerp(this.roll, rollTarget, Math.min(1, dt * (this.is2W ? 8 : 6)));
    // Pothole suspension jolt & realistic road feedback (O(1) spatial grid query)
    this._phCd = Math.max(0, (this._phCd || 0) - dt);
    if (!this.air && this._phCd <= 0 && this.speed > 4.5 && typeof queryPotholes === 'function'){
      const nearPh = queryPotholes(this.x, this.z);
      if (nearPh){
        for (let i = 0; i < nearPh.length; i++){
          const ph = nearPh[i], dx = this.x - ph.x, dz = this.z - ph.z;
          if (Math.abs(dx) > 2.2 || Math.abs(dz) > 2.2) continue;
          const hitR = ph.r * .85 + this.r * .45;
          if (dx * dx + dz * dz < hitR * hitR){
            this._phCd = .45;
            const jolt = clamp(this.speed / 28, .25, 1.0) / Math.sqrt(Math.max(.45, this.mass));
            this.y -= .10 * jolt;
            this.pitch += .065 * jolt;
            this.roll += (Math.random() < .5 ? 1 : -1) * .085 * jolt;
            const slow = 1 - clamp(.055 * jolt, 0, .09);
            this.vx *= slow; this.vz *= slow;
            if (this.isPlayer && typeof CAM !== 'undefined') CAM.shake = Math.max(CAM.shake, .11 * jolt);
            if (this.isPlayer && typeof sfx !== 'undefined' && sfx.thump) sfx.thump(jolt);
            if (typeof smoke !== 'undefined') smoke.emit(ph.x, .16, ph.z, (Math.random() - .5) * 1.2, .7, (Math.random() - .5) * 1.2, .9, .55);
            break;
          }
        }
      }
    }
  }
  sync(){
    const m = this.m;
    const trot = m.isCow && !this.air && this.speed > .4 ? Math.sin(this.wrot * .85) : 0;
    m.root.position.set(this.x, this.y + Math.abs(trot) * .11, this.z); m.root.rotation.y = this.th;
    m.body.rotation.z = this.roll + trot * .07; m.body.rotation.x = this.pitch + Math.abs(trot) * .04;
    for (const w of m.wheels){ w.spin.rotation.x = this.wrot; if (w.front) w.steer.rotation.y = -this.steer * 1.0; }
  }
}
// circle index for trees / poles
const CGRID = new Map();
function indexCircles(){ CGRID.clear(); for (const c of circles){ const k = Math.floor(c.x / CELL) * 1000 + Math.floor(c.z / CELL); if (!CGRID.has(k)) CGRID.set(k, []); CGRID.get(k).push(c); } }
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
      const pen = r - d + .02; car.x += nx * pen; car.z += nz * pen; cx += nx * pen; cz += nz * pen;
      const im = hitVel(car, nx, nz); car.spin += o * (fx * nz - fz * nx) * im * .05; impact = Math.max(impact, im);
    }
    const kx = Math.floor(cx / CELL), kz = Math.floor(cz / CELL);
    for (let a = kx - 1; a <= kx + 1; a++) for (let b = kz - 1; b <= kz + 1; b++){ const l = CGRID.get(a * 1000 + b); if (!l) continue;
      for (const c of l){ const res = pushCircle(car, cx, cz, r, c.x, c.z, c.r, o); if (res[0] || res[1] !== cx){ impact = Math.max(impact, res[0]); cx = res[1]; cz = res[2]; } } }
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

// ============================== TRAFFIC (REAL INDORE MP-09 FLEET) ==============================
const TRAFFIC = [];
const TCOLS = [0xffffff, 0xf2f2f2, 0xd8dce0, 0x9aa2aa, 0x263238, 0xb71c1c, 0x1565c0, 0x5d4037, 0x37474f, 0xe8edf2, 0x1b5e20, 0xf5f5f5];
const TTYPES = {
  swift:     { L: 3.88, circ: [[1.0, .94], [-1.0, .94]], vmin: 11.5, vmax: 16 },
  wagonr:    { L: 3.68, circ: [[.95, .88], [-.95, .88]], vmin: 10, vmax: 14 },
  creta:     { L: 4.34, circ: [[1.2, 1.0], [-1.2, 1.0]], vmin: 11.5, vmax: 16 },
  nexon:     { L: 4.02, circ: [[1.05, .96], [-1.05, .96]], vmin: 11, vmax: 15.5 },
  car:       { L: 4.30, circ: [[1.2, 1.0], [-1.2, 1.0]], vmin: 11, vmax: 15 },
  auto:      { L: 2.70, circ: [[.6, .85], [-.6, .85]], vmin: 8, vmax: 10.5 },
  scooter:   { L: 2.00, circ: [[.45, .52], [-.45, .52]], vmin: 9.5, vmax: 14 },
  evscooter: { L: 2.00, circ: [[.45, .52], [-.45, .52]], vmin: 10, vmax: 14.5 },
  splendor:  { L: 2.05, circ: [[.48, .50], [-.48, .50]], vmin: 10.5, vmax: 15 },
  bike:      { L: 2.15, circ: [[.5, .52], [-.5, .52]], vmin: 12, vmax: 17 },
  pulsar:    { L: 2.10, circ: [[.5, .52], [-.5, .52]], vmin: 13, vmax: 18 },
  bus:       { L: 12.0, circ: [[4.5, 1.35], [1.5, 1.35], [-1.5, 1.35], [-4.5, 1.35]], vmin: 9, vmax: 12 },
};
const TMESH = {};
function buildTraffic(){
  // Realistic MP-09 Indore road mix: ~58% 2W (Activa, Splendor+, Bullet, Pulsar, EV), ~29% 4W (Swift, Wagon R, Creta, Nexon, Dzire), ~13% Auto & iBus
  const counts = LOWQ
    ? { scooter: 8, splendor: 7, bike: 4, pulsar: 4, evscooter: 3, swift: 4, wagonr: 3, creta: 3, nexon: 2, car: 3, auto: 6, bus: 2 }
    : { scooter: 14, splendor: 12, bike: 7, pulsar: 7, evscooter: 6, swift: 7, wagonr: 5, creta: 5, nexon: 4, car: 5, auto: 10, bus: 3 };
  const geos = {
    swift: traffic4WGeo(swiftParts, 3.88, 1.74, .33, .78),
    wagonr: traffic4WGeo(wagonRParts, 3.68, 1.64, .31, .68),
    creta: traffic4WGeo(cretaParts, 4.34, 1.80, .38, .94),
    nexon: traffic4WGeo(nexonParts, 4.02, 1.81, .37, .84),
    car: trafficSedanGeo(),
    auto: autoGeo(),
    scooter: scooterGeo(),
    evscooter: evScooterGeo(),
    splendor: splendorGeo(),
    bike: bikeGeo(),
    pulsar: pulsarGeo(),
    bus: busGeo()
  };
  const bikeCols = [0x1c1e22, 0xd32f2f, 0x1976d2, 0xf5f5f5, 0x546e7a, 0x263238, 0x757575, 0x00897b];
  const evCols = [0xf5f5f5, 0x80cbc4, 0x90caf9, 0xffd54f, 0xb0bec5, 0xef5350];
  const carTypes = new Set(['swift', 'wagonr', 'creta', 'nexon', 'car']);
  const twoWTypes = new Set(['scooter', 'splendor', 'bike', 'pulsar']);
  for (const k in counts){
    const n = counts[k], body = new THREE.InstancedMesh(geos[k].body, VC_MAT(), n), lm = LIGHT_MAT(); VEH_LIGHT_MATS.push(lm);
    const lights = new THREE.InstancedMesh(geos[k].lights, lm, n);
    body.castShadow = true; body.receiveShadow = true; body.frustumCulled = false; lights.frustumCulled = false;
    const c = new THREE.Color(), cols = [];
    for (let i = 0; i < n; i++){
      const col = carTypes.has(k) ? TCOLS[(i + k.length) % TCOLS.length]
        : k === 'evscooter' ? evCols[i % evCols.length]
        : twoWTypes.has(k) ? bikeCols[(i + k.length) % bikeCols.length]
        : 0xffffff;
      cols.push(col);
      c.set(col);
      body.setColorAt(i, c);
    }
    scene.add(body); scene.add(lights); TMESH[k] = { body, lights };
    const lOff = (twoWTypes.has(k) || k === 'evscooter') ? 1.15 : k === 'auto' ? .55 : 0;
    for (let i = 0; i < n; i++) TRAFFIC.push({ type: k, idx: i, col: cols[i], laneOff: lOff + ((i % 3) - 1) * .28, x: 0, z: 0, th: 0, v: 0, from: 0, to: 1, nxt: 2, s: 0, stop: 0, nm: 0, vmax: rr(TTYPES[k].vmin, TTYPES[k].vmax, Math.random), spawned: false });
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
function lanePt(a, b, s, out, lOff){
  const ax = NODES[a][0], az = NODES[a][1], bx = NODES[b][0], bz = NODES[b][1];
  const L = Math.hypot(bx - ax, bz - az) || 1, dx = (bx - ax) / L, dz = (bz - az) / L, lane = 4 + (lOff || 0);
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
    lanePt(from, to, s, _lp, t.laneOff);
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
    if (cs <= curL) lanePt(t.from, t.to, cs, _lp, t.laneOff); else lanePt(t.to, t.nxt, cs - curL, _lp, t.laneOff);
    const want = Math.atan2(_lp[0] - t.x, _lp[1] - t.z), da = angDiff(t.th, want);
    t.th += clamp(da, -Math.max(.6, t.v / 4.5) * dt, Math.max(.6, t.v / 4.5) * dt);
    // move along heading, but keep close to the rail point
    lanePt(t.from, t.to, Math.min(t.s, curL), _lp, t.laneOff);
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
    if (hit){
      const tm = t.type === 'bus' ? 4.5 : (t.type === 'auto' ? .7 : (IS_2W(t.type) ? .45 : 1.4));
      const shove = clamp((car.mass || 1.4) / (tm + (car.mass || 1.4)) * hit * .16, 0, 2.2);
      const d0 = Math.hypot(dx0, dz0) || 1;
      t.x += (dx0 / d0) * shove; t.z += (dz0 / d0) * shove;
      t.stop = 2.2; t.v *= .25;
      if (t.nm !== 2 && isPlayer && cb) cb('hit', t, hit);
      t.nm = 2; car.impact = Math.max(car.impact, hit);
    }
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
    const isCow = !!(car.m && car.m.isCow);
    const fwdOff = isCow ? .62 : (car.is2W ? .28 : .65), eyeH = isCow ? 2.28 : (car.is2W ? 1.48 : 1.44);
    CAM.pos.set(car.x + cfx * fwdOff, car.y + eyeH, car.z + cfz * fwdOff);
    CAM.look.set(car.x + cfx * 22, car.y + (isCow ? 1.75 : 1.15), car.z + cfz * 22);
    fovT += 6;
  } else {
    const far = CAM.mode === 1;
    let dist = (far ? 10.5 : 6.6) + sp * .05, h = (far ? 4.2 : 2.4) + sp * .012;
    let tx = car.x - fx * dist, tz = car.z - fz * dist, ty = car.y + h;
    for (let k = 1; k <= 10; k++){ const t = k / 10, sx = lerp(car.x, tx, t), sz = lerp(car.z, tz, t), sy = lerp(car.y + 1.4, ty, t); if (camBlocked(sx, sz, sy)){ const tt = Math.max(.15, (k - 1.5) / 10); tx = lerp(car.x, tx, tt); tz = lerp(car.z, tz, tt); ty = lerp(car.y + 1.6, ty, tt) + .6; break; } }
    const k = Math.min(1, dt * 12); CAM.pos.x = lerp(CAM.pos.x, tx, k); CAM.pos.z = lerp(CAM.pos.z, tz, k); CAM.pos.y = lerp(CAM.pos.y, ty, Math.min(1, dt * 6));
    CAM.look.set(car.x + fx * 3.5, car.y + 1.15, car.z + fz * 3.5);
  }
  CAM.fov = lerp(CAM.fov, fovT, Math.min(1, dt * 3));
  if (Math.abs(CAM.fov - camera.fov) > .02){ camera.fov = CAM.fov; camera.updateProjectionMatrix(); }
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
  let head = 0, dirty = false;
  return { mesh,
    burst(x, y, z, n, col, big){
      dirty = true;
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
      if (!dirty) return;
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
      mesh.instanceMatrix.needsUpdate = true;
      dirty = any;
    }
  };
})();

// ============================== PLAYABLE ON-FOOT CHARACTER (BHIYA - SCULPTED 3D) ==============================
function buildPlayerChar(){
  const root = new THREE.Group();
  const m = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 });
  const torsoG = new THREE.CylinderGeometry(.21, .165, .54, 10); torsoG.scale(1.12, 1, .64);
  const hipG = new THREE.CylinderGeometry(.17, .18, .12, 10); hipG.scale(1.08, 1, .66);
  const torso = new THREE.Mesh(mergeParts([
    { g: at(torsoG, 0, .30, 0), c: 0xff6f00 }, // sculpted saffron Indori jacket
    { g: at(hipG, 0, .03, 0), c: 0x1e2228 },   // belt/waist
    { g: at(cylG(.09, .11, .08, 10), 0, .57, 0), c: 0x262626 }, // jacket collar
    { g: at(cylG(.062, .072, .11, 8), 0, .63, 0), c: 0xb07546 }, // neck
    { g: at(sphG(.138, 12, 10).scale(.92, 1.08, .96), 0, .79, 0), c: 0xb07546 }, // sculpted head
    { g: at(sphG(.146, 12, 8, 0, Math.PI * 2, 0, Math.PI * .58).scale(.96, 1.05, 1.0), 0, .81, -.012), c: 0x18120e }, // styled hair
    { g: at(boxG(.19, .048, .04), 0, .80, .128), c: 0x111111 } // cool sunglasses
  ]), m());
  torso.position.y = .84; torso.castShadow = true; root.add(torso);
  const legG = mergeParts([
    { g: at(cylG(.086, .068, .38, 10), 0, -.19, 0), c: 0x1a2639 }, // tapered thigh
    { g: at(cylG(.068, .052, .38, 10), 0, -.56, 0), c: 0x1a2639 }, // tapered calf
    { g: at(rotG(capG(.055, .13, 4, 8), Math.PI / 2, 0, 0), 0, -.79, .045), c: 0xf2f2f2 } // sculpted sneaker
  ]);
  const armG = mergeParts([
    { g: at(sphG(.072, 8, 6), 0, -.01, 0), c: 0xff6f00 },          // shoulder deltoid
    { g: at(cylG(.065, .054, .26, 8), 0, -.14, 0), c: 0xff6f00 },  // upper sleeve
    { g: at(cylG(.050, .040, .26, 8), 0, -.39, 0), c: 0xb07546 },  // tapered forearm
    { g: at(sphG(.046, 8, 6), 0, -.54, .01), c: 0xb07546 }         // hand
  ]);
  const legL = new THREE.Mesh(legG, m()), legR = new THREE.Mesh(legG, m()), armL = new THREE.Mesh(armG, m()), armR = new THREE.Mesh(armG, m());
  legL.position.set(-.11, .84, 0); legR.position.set(.11, .84, 0);
  armL.position.set(-.27, 1.34, 0); armR.position.set(.27, 1.34, 0);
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

// ============================== DRIVABLE VEHICLE FACTORY (REAL INDORE LINEUP) ==============================
const IS_2W = k => k === 'bike' || k === 'scooter' || k === 'splendor' || k === 'pulsar' || k === 'evscooter';
const VEH_SPECS = {
  swift:     { kind: 'swift',     name: 'Maruti Swift 🚗',     trait: '⚡ Peppy City Hatch • Nimble',   maxV: 38, acc: 15.5, brk: 29, grip: 10.2, turn: 1.12, armor: 1.05, mass: 1.1, r: .95, off: 1.05 },
  wagonr:    { kind: 'wagonr',    name: 'Maruti Wagon R 🚐',   trait: '🏙️ Tall-Boy City Classic',      maxV: 33, acc: 13.0, brk: 26, grip: 9.0, turn: 1.15, armor: 1.1, mass: 1.0, r: .90, off: .98 },
  creta:     { kind: 'creta',     name: 'Hyundai Creta 🚙',    trait: '✨ Smooth Midsize SUV',         maxV: 42, acc: 16.0, brk: 30, grip: 9.8, turn: 1.0, armor: .78, mass: 1.7, r: 1.02, off: 1.25 },
  nexon:     { kind: 'nexon',     name: 'Tata Nexon 🚙',       trait: '🛡️ 5-Star Safe Compact SUV',    maxV: 40, acc: 15.2, brk: 29, grip: 9.8, turn: 1.05, armor: .68, mass: 1.55, r: .98, off: 1.15 },
  sedan:     { kind: 'sedan',     name: 'Maruti Dzire 🚗',     trait: '⚖️ Balanced Indori Sedan',      maxV: 39, acc: 14.5, brk: 28, grip: 9.4, turn: 1.02, armor: 1.0, mass: 1.35, r: 1.0, off: 1.25 },
  sports:    { kind: 'sports',    name: 'MP09 Turbo GT 🏎️',    trait: '⚡ Fast & Agile • Fragile',     maxV: 50, acc: 21, brk: 34, grip: 12.2, turn: 1.15, armor: 1.28, mass: 1.1, r: 1.0, off: 1.3 },
  suv:       { kind: 'suv',       name: 'Mahindra Thar 🚙',    trait: '🛡️ Heavy 4x4 • Tough Armor',    maxV: 37, acc: 13.5, brk: 26, grip: 8.8, turn: .92, armor: .52, mass: 2.4, r: 1.05, off: 1.35 },
  police:    { kind: 'police',    name: 'MP Police SUV 🚓',    trait: '🚨 Fast & Armored',             maxV: 44, acc: 17.5, brk: 32, grip: 10.5, turn: 1.05, armor: .55, mass: 2.2, r: 1.05, off: 1.35 },
  scooter:   { kind: 'scooter',   name: 'Honda Activa 6G 🛵',  trait: '🛵 #1 Indori Scooty • Light',   maxV: 31, acc: 16, brk: 26, grip: 11.8, turn: 1.5, armor: 1.6, mass: .45, r: .55, off: .48 },
  evscooter: { kind: 'evscooter', name: 'TVS iQube EV 🛵',     trait: '⚡ Silent Instant Torque',       maxV: 33, acc: 18, brk: 27, grip: 12.0, turn: 1.5, armor: 1.6, mass: .46, r: .55, off: .48 },
  splendor:  { kind: 'splendor',  name: 'Hero Splendor+ 🏍️',   trait: '⛽ Mileage King • Easy Weave',  maxV: 36, acc: 16.5, brk: 28, grip: 12.0, turn: 1.45, armor: 1.55, mass: .48, r: .56, off: .50 },
  bike:      { kind: 'bike',      name: 'RE Bullet 350 🏍️',    trait: '🔥 Thumping MP-09 Classic',     maxV: 43, acc: 19.5, brk: 31, grip: 12.2, turn: 1.38, armor: 1.5, mass: .58, r: .58, off: .52 },
  pulsar:    { kind: 'pulsar',    name: 'Bajaj Pulsar 🏍️',     trait: '⚡ Sporty Street Fighter',      maxV: 46, acc: 21.5, brk: 33, grip: 12.8, turn: 1.42, armor: 1.55, mass: .54, r: .58, off: .52 },
  auto:      { kind: 'auto',      name: 'Indori Auto 🛺',      trait: '🌀 Sharp Turns • Sawari Mode',  maxV: 25, acc: 15, brk: 24, grip: 11, turn: 1.45, armor: 1.45, mass: .65, r: .85, off: .7 },
  bus:       { kind: 'bus',       name: 'Indore iBus 🚌',      trait: '🦏 Unstoppable BRTS Tank',      maxV: 27, acc: 8, brk: 19, grip: 6.8, turn: .62, armor: .3, mass: 4.5, r: 1.35, off: 3.6 },
  cow:       { kind: 'cow',       name: 'Gau Mata Express 🐄', trait: '🐄 Slow • Holy Armor • H=Moo!', maxV: 19, acc: 13, brk: 26, grip: 13, turn: 1.55, armor: .45, mass: 2.2, r: .9, off: .65 },
  tractor:   { kind: 'tractor',   name: 'Swaraj Tractor 🚜',   trait: '💪 Heavy Ramming Beast • Unstoppable', maxV: 30, acc: 14, brk: 24, grip: 10.5, turn: 1.1, armor: .22, mass: 5.0, r: 1.15, off: 1.2 },
  goldcow:   { kind: 'goldcow',   name: 'Golden Gau Mata ✨🐄', trait: '✨ 2x Turbo Cow • Golden Aura!', maxV: 38, acc: 22, brk: 32, grip: 13.5, turn: 1.6, armor: .22, mass: 3.2, r: .95, off: .65 },
  vip:       { kind: 'vip',       name: 'VIP Mantri SUV 🚓',   trait: '👑 VIP Beacon • Cops Respect You!', maxV: 48, acc: 19.5, brk: 33, grip: 11.2, turn: 1.08, armor: .38, mass: 2.7, r: 1.08, off: 1.38 },
};
function cowRideGeo(gold){
  const W = gold ? 0xffd54f : 0xf0eae0, P = gold ? 0xffab00 : 0xd9a296, B = gold ? 0xff6f00 : 0x2a2420, H = gold ? 0xff8f00 : 0x3b3530, parts = [], riderParts = [];
  // Sculpted organic Indian Zebu cow (barrel body, hump, dewlap, curved lyre horns, hooves, tufted tail!)
  const bodyG = new THREE.CapsuleGeometry(.42, 1.02, 6, 12); bodyG.rotateX(Math.PI / 2); bodyG.scale(.92, 1.0, 1.0);
  parts.push({ g: at(bodyG, 0, 1.06, 0), c: W });
  const humpG = new THREE.SphereGeometry(.28, 10, 8); humpG.scale(.85, 1.05, 1.15);
  parts.push({ g: at(humpG, 0, 1.44, .44), c: W });
  const neckG = new THREE.CylinderGeometry(.22, .30, .58, 10); neckG.rotateX(.58);
  parts.push({ g: at(neckG, 0, 1.24, .82), c: W });
  const dewlapG = new THREE.CapsuleGeometry(.09, .38, 4, 8); dewlapG.rotateX(.42);
  parts.push({ g: at(dewlapG, 0, .94, .82), c: W });
  const headG = new THREE.CylinderGeometry(.12, .20, .48, 10); headG.rotateX(1.25);
  parts.push({ g: at(headG, 0, 1.32, 1.16), c: W });
  const muzG = new THREE.SphereGeometry(.125, 10, 8); muzG.scale(1.05, .82, .92);
  parts.push({ g: at(muzG, 0, 1.22, 1.37), c: P });
  for (const sx of [-1, 1]){
    parts.push({ g: at(sphG(.032, 6, 6), sx * .14, 1.37, 1.14), c: 0x111111 });
    const earG = sphG(.12, 8, 6); earG.scale(1.3, .38, .65); earG.rotateZ(-sx * .45);
    parts.push({ g: at(earG, sx * .25, 1.42, 1.02), c: W });
    parts.push({ g: tubeG([[sx * .11, 1.48, 1.02], [sx * .22, 1.62, 1.00], [sx * .20, 1.76, 1.06]], .026, 8, 6), c: H });
  }
  for (const [x, z] of [[.24, .56], [-.24, .56], [.24, -.56], [-.24, -.56]]){
    parts.push({ g: at(cylG(.105, .076, .44, 8), x, .68, z), c: W });
    parts.push({ g: at(cylG(.072, .058, .40, 8), x, .28, z), c: W });
    parts.push({ g: at(cylG(.062, .072, .10, 8), x, .05, z), c: B });
  }
  parts.push({ g: tubeG([[0, 1.24, -.86], [0, 1.02, -.98], [.03, .64, -1.00], [.05, .44, -.98]], .024, 10, 6), c: W });
  parts.push({ g: at(new THREE.ConeGeometry(.052, .18, 6), .05, .36, -.98), c: B });
  const patchG = sphG(.37, 10, 8); patchG.scale(.96, .75, 1.1);
  parts.push({ g: at(patchG, .06, 1.14, -.16), c: gold ? 0xfff59d : 0x9e7a62 });
  // Sculpted Bhiya riding proudly on top (separate mesh so dismount hides him cleanly!)
  const torsoG = cylG(.19, .15, .50, 10); torsoG.scale(1.12, 1, .64);
  riderParts.push({ g: at(torsoG, 0, 1.76, -.12), c: gold ? 0xd50000 : 0xff6f00 });
  riderParts.push({ g: at(sphG(.135, 10, 8), 0, 2.16, -.10), c: 0xb07546 });
  riderParts.push({ g: at(sphG(.144, 10, 6, 0, Math.PI * 2, 0, Math.PI * .58), 0, 2.18, -.11), c: 0x18120e });
  riderParts.push({ g: at(boxG(.18, .046, .04), 0, 2.17, .03), c: 0x111111 });
  for (const sx of [-1, 1]){
    riderParts.push({ g: tubeG([[sx * .18, 1.50, -.12], [sx * .42, 1.34, -.04], [sx * .40, .96, -.08]], .064, 8, 6), c: 0x1a2639 });
    riderParts.push({ g: tubeG([[sx * .22, 1.92, -.10], [sx * .26, 1.76, .16], [sx * .16, 1.58, .38]], .048, 8, 6), c: gold ? 0xd50000 : 0xff6f00 });
  }
  return { body: mergeParts(parts), rider: mergeParts(riderParts), lights: mergeLights([[at(sphG(.03, 6, 6), .05, 1.24, 1.48), gold ? 0xffee58 : 0x222222], [at(sphG(.03, 6, 6), -.05, 1.24, 1.48), gold ? 0xffee58 : 0x222222]]) };
}
function tractorGeo(){
  const G = 0x1565c0, R = 0x222428, Y = 0xffca28, parts = [];
  parts.push({ g: at(boxG(.9, .75, 2.2), 0, 1.12, .55), c: G }, { g: at(boxG(.96, .18, 2.25), 0, 1.52, .55), c: 0xf5f5f5 });
  parts.push({ g: at(boxG(.88, .65, .14), 0, 1.12, 1.66), c: 0x222222 });
  parts.push({ g: at(cylG(.06, .06, 1.35, 8), .32, 2.05, .95), c: 0x333333 });
  parts.push({ g: at(boxG(1.85, .28, .9), 0, 1.35, -.85), c: G }, { g: at(boxG(.55, .15, .5), 0, 1.52, -.85), c: 0x1a1a1a });
  for (const sx of [-.68, .68]) parts.push({ g: at(cylG(.05, .05, 1.35, 6), sx, 2.05, -1.1), c: Y });
  parts.push({ g: at(boxG(1.5, .08, .75), 0, 2.72, -.92), c: Y });
  const rw = rotG(cylG(.76, .76, .42, 14), 0, 0, Math.PI / 2), rr2 = rotG(cylG(.40, .40, .45, 10), 0, 0, Math.PI / 2);
  const fw = rotG(cylG(.44, .44, .26, 12), 0, 0, Math.PI / 2), fr2 = rotG(cylG(.24, .24, .28, 10), 0, 0, Math.PI / 2);
  for (const sx of [-.98, .98]){ parts.push({ g: at(rw.clone(), sx, .76, -.85), c: R }, { g: at(rr2.clone(), sx, .76, -.85), c: Y }); }
  for (const sx of [-.72, .72]){ parts.push({ g: at(fw.clone(), sx, .44, 1.35), c: R }, { g: at(fr2.clone(), sx, .44, 1.35), c: Y }); }
  parts.push({ g: at(boxG(.42, .52, .24), 0, 1.85, -.85), c: 0xff6f00 }, { g: at(new THREE.SphereGeometry(.14, 8, 6), 0, 2.26, -.85), c: 0xb07546 });
  return { body: mergeParts(parts), lights: mergeLights([[at(boxG(.16, .16, .1), .48, 1.25, 1.66), 0xfff3c4], [at(boxG(.16, .16, .1), -.48, 1.25, 1.66), 0xfff3c4], [at(boxG(.18, .12, .08), .65, 1.4, -1.3), 0xff2222], [at(boxG(.18, .12, .08), -.65, 1.4, -1.3), 0xff2222]]) };
}
const NEON_STYLES = [
  { id: 'none',    name: 'Off',       col: 0x000000, cost: 0 },
  { id: 'cyan',    name: '🩵 Cyan',    col: 0x00e5ff, cost: 200 },
  { id: 'gold',    name: '💛 Gold',    col: 0xffd54f, cost: 250 },
  { id: 'magenta', name: '💜 Neon',    col: 0xff17d4, cost: 300 },
  { id: 'green',   name: '💚 Toxic',   col: 0x00ff6a, cost: 300 },
  { id: 'rainbow', name: '🌈 RGB',     col: 0xff0080, cost: 500 },
];
const NEON_OBJ = { mesh: null, mat: null };
function attachNeonTo(model, styleId){
  if (!NEON_OBJ.mesh){
    NEON_OBJ.mat = new THREE.MeshBasicMaterial({ map: glowT, color: 0x00e5ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    NEON_OBJ.mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 6.2).rotateX(-Math.PI / 2), NEON_OBJ.mat);
    NEON_OBJ.mesh.position.set(0, .06, 0); NEON_OBJ.mesh.renderOrder = 2;
  }
  model.root.add(NEON_OBJ.mesh);
  const st = NEON_STYLES.find(s => s.id === styleId);
  if (!st || st.id === 'none'){ NEON_OBJ.mat.opacity = 0; NEON_OBJ.mesh.visible = false; }
  else { NEON_OBJ.mesh.visible = true; NEON_OBJ.mat.color.setHex(st.col); NEON_OBJ.mat.opacity = .85; }
}
function buildDrivable(kind, color, plate){
  const k = kind === 'car' ? 'sedan' : (VEH_SPECS[kind] ? kind : 'swift');
  const spec = Object.assign({}, VEH_SPECS[k]);
  if (k === 'swift'){
    const m = buildHeroCar(color ?? 0xc81d25, plate || 'MP09 SWIFT', { style: 'swift', L: 3.88, W: 1.74, wr: .33, ww: .23, wbOff: .78, damageable: true });
    scene.add(m.root); return { model: m, spec };
  }
  if (k === 'wagonr'){
    const m = buildHeroCar(color ?? 0xf2f2f2, plate || 'MP09 WAGONR', { style: 'wagonr', L: 3.68, W: 1.64, wr: .31, ww: .21, wbOff: .68, damageable: true });
    scene.add(m.root); return { model: m, spec };
  }
  if (k === 'creta'){
    const m = buildHeroCar(color ?? 0xf5f5f5, plate || 'MP09 CRETA', { style: 'creta', L: 4.34, W: 1.80, wr: .38, ww: .27, wbOff: .94, damageable: true });
    scene.add(m.root); return { model: m, spec };
  }
  if (k === 'nexon'){
    const m = buildHeroCar(color ?? 0x1565c0, plate || 'MP09 NEXON', { style: 'nexon', L: 4.02, W: 1.81, wr: .37, ww: .26, wbOff: .84, damageable: true });
    scene.add(m.root); return { model: m, spec };
  }
  if (k === 'sports'){
    const stripe = [
      { g: at(boxG(.14, .03, 1.15), .12, .91, 1.45), c: 0xffffff },
      { g: at(boxG(.14, .03, 1.15), -.12, .91, 1.45), c: 0xffffff },
      { g: at(boxG(.14, .03, 1.25), .12, 1.32, -.38), c: 0xffffff },
      { g: at(boxG(.14, .03, 1.25), -.12, 1.32, -.38), c: 0xffffff },
    ];
    const m = buildHeroCar(color ?? 0xff6d00, plate || 'MP09 TURBO', { sports: true, L: 4.55, W: 1.94, stripe, damageable: true });
    scene.add(m.root); return { model: m, spec };
  }
  if (k === 'sedan'){
    const m = buildHeroCar(color ?? 0xf2f2f2, plate || 'MP09 DZIRE', { damageable: true });
    scene.add(m.root); return { model: m, spec };
  }
  if (k === 'police' || k === 'suv' || k === 'vip'){
    const isCop = k === 'police', isVip = k === 'vip';
    const stripe = isCop ? [{ g: at(boxG(1.96, .16, 4.2), 0, .82, 0), c: 0x1565c0 }] : (isVip ? [{ g: at(boxG(1.96, .09, 4.25), 0, .82, 0), c: 0xffd54f }] : null);
    const m = buildHeroCar(isCop ? 0xf5f5f5 : isVip ? 0x0b0c10 : (color ?? 0x111317), plate || (isCop ? 'MP09 POLICE' : isVip ? 'MP09 VIP01' : 'MP09 THAR'), { suv: true, L: 4.6, W: 1.9, lightbar: isCop || isVip, stripe, damageable: true });
    scene.add(m.root); return { model: m, spec };
  }
  const g = k === 'cow' ? cowRideGeo(false) : k === 'goldcow' ? cowRideGeo(true) : k === 'tractor' ? tractorGeo() : k === 'auto' ? autoGeo() : k === 'scooter' ? scooterGeo() : k === 'evscooter' ? evScooterGeo() : k === 'splendor' ? splendorGeo() : k === 'pulsar' ? pulsarGeo() : k === 'bike' ? bikeGeo() : busGeo();
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  addContactShadow(root, k === 'bus' ? 2.6 : k === 'tractor' ? 2.1 : k === 'auto' ? 1.45 : (k === 'cow' || k === 'goldcow') ? 1.15 : .78, k === 'bus' ? 11.8 : k === 'tractor' ? 3.4 : k === 'auto' ? 2.7 : 2.15);
  const bm = new THREE.Mesh(g.body, k === 'cow' ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88 }) : VC_MAT()); bm.castShadow = bm.receiveShadow = true;
  const baseCol = new THREE.Color(IS_2W(k) ? (color ?? 0xe53935) : 0xffffff);
  bm.material.color.copy(baseCol);
  if (k === 'goldcow'){ bm.material.metalness = .85; bm.material.roughness = .22; }
  body.add(bm);
  let rider = null;
  if (g.rider){ rider = new THREE.Mesh(g.rider, VC_MAT()); rider.castShadow = true; body.add(rider); }
  const lm = LIGHT_MAT(); VEH_LIGHT_MATS.push(lm);
  const lights = new THREE.Mesh(g.lights, lm); body.add(lights);
  scene.add(root);
  const dmg = {
    apply(hp){ const d = clamp(1 - hp / 100, 0, 1); bm.material.color.copy(baseCol).multiplyScalar(lerp(1, .35, d * d)); bm.material.roughness = lerp(.32, .95, d); body.scale.set(lerp(1, .95, d), lerp(1, .86, d), lerp(1, .9, d)); },
    setColor(c){ if (IS_2W(k)) baseCol.set(c); this.apply(typeof G !== 'undefined' ? G.hp : 100); },
    reset(){ this.apply(100); }
  };
  return { model: { root, body, rider, wheels: [], isCow: k === 'cow' || k === 'goldcow', paintM: bm.material, lights: lm, bar: null, dmg }, spec };
}
function disposeVehicleModel(m){
  if (!m || !m.root) return;
  scene.remove(m.root);
  if (m.lights){ const idx = VEH_LIGHT_MATS.indexOf(m.lights); if (idx >= 0) VEH_LIGHT_MATS.splice(idx, 1); }
  m.root.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material){
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const mt of mats){ if (mt === carShadowMat) continue; if (mt.map && mt.map.dispose) mt.map.dispose(); mt.dispose(); }
    }
  });
}
