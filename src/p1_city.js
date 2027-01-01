(() => {
'use strict';
// ============================== BASICS ==============================
const $ = id => document.getElementById(id);
const errBox = $('err');
function showErr(m){ errBox.classList.remove('hidden'); errBox.textContent = 'Kuch gadbad: ' + m; }
window.addEventListener('error', e => showErr(e.message || String(e)));
const isTouch = (window.matchMedia && matchMedia('(pointer:coarse)').matches) || ('ontouchstart' in window);
if (isTouch) document.body.classList.add('touch');
const LOWQ = isTouch;
const V3 = THREE.Vector3;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function rng(seed){ return function(){ seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = rng(2026);
const rr = (a, b, r) => a + (b - a) * (r || R)();
const pick = (arr, r) => arr[Math.floor((r || Math.random)() * arr.length)];
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

// storage that never throws (sandboxed viewers block localStorage)
const memStore = {};
const store = { get(k){ try { const v = localStorage.getItem(k); return v === null ? (memStore[k] ?? null) : v; } catch(e){ return memStore[k] ?? null; } },
  set(k, v){ memStore[k] = v; try { localStorage.setItem(k, v); } catch(e){} } };
let save = { money: 0, done: {}, bestRace: 0, color: 0, timeMode: 'day' };
try { Object.assign(save, JSON.parse(store.get('indoriCitySave') || '{}')); } catch(e){}
function persist(){ store.set('indoriCitySave', JSON.stringify(save)); }

// ============================== RENDERER ==============================
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: !LOWQ, powerPreference: 'high-performance' });
} catch(e) {
  $('play').textContent = 'WebGL nahi chal raha 😢'; showErr('Is browser mein 3D (WebGL) band hai.'); return;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LOWQ ? 1.35 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
const MAXANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.3, 1000);
scene.fog = new THREE.Fog(0xc4d8e8, 80, 520);
function resize(){
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  $('rot').classList.toggle('hidden', !(isTouch && h > w));
}
addEventListener('resize', resize); resize();

// ============================== TEXTURES ==============================
function cnv(w, h, draw){ const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); return c; }
function tex(c, rep){ const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAXANISO; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } return t; }
function noise(g, w, h, n, a){ for (let i = 0; i < n; i++){ g.fillStyle = Math.random() < .5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * .7})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }
function txt(g, s, x, y, size, col, maxW, font){ g.font = (font || '900 ') + size + 'px "Trebuchet MS",Verdana,sans-serif'; g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; const m = g.measureText(s).width; if (maxW && m > maxW){ g.save(); g.translate(x, y); g.scale(maxW / m, 1); g.fillText(s, 0, 0); g.restore(); } else g.fillText(s, x, y); }

const asphaltC = cnv(256, 256, (g, w, h) => { g.fillStyle = '#4a4b4e'; g.fillRect(0, 0, w, h); noise(g, w, h, 9000, .09); for (let i = 0; i < 14; i++){ g.fillStyle = `rgba(20,20,20,${Math.random() * .12})`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 10 + Math.random() * 40, 6 + Math.random() * 20, Math.random() * 3, 0, 7); g.fill(); } });
const asphaltT = tex(asphaltC, true);
const paverT = tex(cnv(128, 128, (g, w, h) => { g.fillStyle = '#9b938a'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++){ g.fillStyle = (x + y) % 3 === 0 ? '#a8574a' : (x * 7 + y * 3) % 5 === 0 ? '#8a8680' : '#b2aba1'; g.fillRect(x * 16 + 1, y * 16 + 1 + (x % 2) * 4, 14, 14); } noise(g, w, h, 2500, .08); }), true); paverT.repeat.set(110, 110);
const plazaT = tex(cnv(128, 128, (g, w, h) => { g.fillStyle = '#c9b48f'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,70,40,.35)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++){ g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); } noise(g, w, h, 3000, .07); }), true);
const grassT = tex(cnv(128, 128, (g, w, h) => { g.fillStyle = '#5f8a3a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++){ g.fillStyle = Math.random() < .5 ? 'rgba(40,80,20,.35)' : 'rgba(140,180,70,.3)'; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 3); } }), true);
const roofT = tex(cnv(128, 128, (g, w, h) => { g.fillStyle = '#9c968c'; g.fillRect(0, 0, w, h); noise(g, w, h, 4000, .12); for (let i = 0; i < 6; i++){ g.fillStyle = 'rgba(60,55,50,.18)'; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 20, 12, 0, 0, 7); g.fill(); } }), true);
const woodT = tex(cnv(64, 64, (g, w, h) => { g.fillStyle = '#8a5a2b'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8){ g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y, w, 1); } noise(g, w, h, 600, .1); }), true);
const medianT = tex(cnv(64, 32, (g, w, h) => { for (let i = 0; i < 4; i++){ g.fillStyle = i % 2 ? '#222' : '#f2c200'; g.fillRect(i * 16, 0, 16, h); } }), true);

// facade palettes: Indore pastel houses
const PALS = ['#e9c9a0', '#f1d27a', '#e8a9a0', '#a9c8d8', '#d9d4c8', '#c9e0b0', '#f0b878', '#d8b4d8'];
function facade(base, seed){
  const r = rng(seed);
  const lit = cnv(256, 288, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 288); });
  const lg = lit.getContext('2d');
  const c = cnv(256, 288, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); noise(g, w, h, 5000, .06);
    for (let f = 0; f < 3; f++){
      const y0 = f * 96;
      g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, y0 + 88, w, 8);           // slab line
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, y0 + 86, w, 2);
      for (let k = 0; k < 2; k++){
        const x0 = 24 + k * 128, ww = 80, wy = y0 + 18, wh = 56;
        const balcony = r() < .3;
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x0 - 5, wy - 5, ww + 10, wh + 10);
        g.fillStyle = '#f5f0e6'; g.fillRect(x0 - 3, wy - 3, ww + 6, wh + 6);
        const glass = g.createLinearGradient(0, wy, 0, wy + wh); glass.addColorStop(0, '#5d7487'); glass.addColorStop(1, '#2a3540');
        g.fillStyle = glass; g.fillRect(x0, wy, ww, wh);
        g.fillStyle = 'rgba(255,255,255,.15)'; g.beginPath(); g.moveTo(x0, wy + wh); g.lineTo(x0 + 30, wy); g.lineTo(x0 + 44, wy); g.lineTo(x0 + 14, wy + wh); g.fill();
        g.strokeStyle = '#ddd'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0 + ww / 2, wy); g.lineTo(x0 + ww / 2, wy + wh); g.stroke();
        if (r() < .5){ g.strokeStyle = 'rgba(40,40,40,.55)'; g.lineWidth = 1.5; for (let gx = x0 + 8; gx < x0 + ww; gx += 10){ g.beginPath(); g.moveTo(gx, wy); g.lineTo(gx, wy + wh); g.stroke(); } }
        if (r() < .35){ g.fillStyle = '#ececec'; g.fillRect(x0 + ww + 4, wy + 26, 22, 16); g.fillStyle = '#999'; for (let i = 0; i < 4; i++) g.fillRect(x0 + ww + 6, wy + 29 + i * 3, 18, 1); }
        if (balcony){ g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x0 - 10, wy + wh + 2, ww + 20, 10); g.fillStyle = shadeHex(base, -.25); g.fillRect(x0 - 10, wy + wh - 6, ww + 20, 10); g.strokeStyle = '#333'; g.lineWidth = 1.5; for (let bx = x0 - 8; bx < x0 + ww + 10; bx += 7){ g.beginPath(); g.moveTo(bx, wy + wh - 22); g.lineTo(bx, wy + wh - 6); g.stroke(); } g.fillStyle = '#333'; g.fillRect(x0 - 10, wy + wh - 24, ww + 20, 3); }
        if (r() < .5){ lg.fillStyle = r() < .6 ? '#ffd28a' : '#dff4ff'; lg.fillRect(x0, wy, ww, wh); lg.fillStyle = 'rgba(0,0,0,.35)'; lg.fillRect(x0 + ww / 2 - 2, wy, 4, wh); }
      }
    }
  });
  const t = tex(c, true), e = tex(lit, true);
  return new THREE.MeshStandardMaterial({ map: t, emissiveMap: e, emissive: 0xffffff, emissiveIntensity: 0, roughness: .92 });
}
function shadeHex(h, a){ const c = new THREE.Color(h); const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, hsl.s, clamp(hsl.l + a * .5, 0, 1)); return '#' + c.getHexString(); }

// shop ground floor
const shopLit = cnv(192, 128, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 192, 128); });
const shopC = cnv(192, 128, (g, w, h) => {
  const lg = shopLit.getContext('2d');
  g.fillStyle = '#d8cfc0'; g.fillRect(0, 0, w, h); noise(g, w, h, 1500, .08);
  // left: rolling shutter, right: open shop
  g.fillStyle = '#8f9499'; g.fillRect(8, 34, 84, 94); for (let y = 36; y < 128; y += 5){ g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(8, y, 84, 1.5); }
  g.fillStyle = '#3b2a1c'; g.fillRect(100, 34, 84, 94);
  const cols = ['#e53935', '#fdd835', '#43a047', '#1e88e5', '#fb8c00', '#8e24aa'];
  for (let s = 0; s < 3; s++) for (let i = 0; i < 9; i++){ g.fillStyle = cols[(i + s * 2) % 6]; g.fillRect(104 + i * 9, 50 + s * 22, 7, 14); }
  g.fillStyle = '#6d4c2f'; g.fillRect(100, 112, 84, 16);
  lg.fillStyle = '#ffe2a8'; lg.fillRect(100, 34, 84, 78);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 28, w, 6);
});
const shopMat = new THREE.MeshStandardMaterial({ map: tex(shopC, true), emissiveMap: tex(shopLit, true), emissive: 0xffffff, emissiveIntensity: 0, roughness: .9 });

// glass towers (Vijay Nagar)
const glassLit = cnv(128, 128, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); });
const glassC = cnv(128, 128, (g, w, h) => {
  const lg = glassLit.getContext('2d');
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#5e88a8'); gr.addColorStop(1, '#2c4a66'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#cfd8dc'; for (let x = 0; x <= w; x += 32) g.fillRect(x - 1, 0, 3, h); for (let y = 0; y <= h; y += 64) g.fillRect(0, y - 2, w, 5);
  for (let x = 0; x < 4; x++) for (let y = 0; y < 2; y++) if (Math.random() < .55){ lg.fillStyle = Math.random() < .5 ? '#cfe8ff' : '#ffe6b0'; lg.fillRect(x * 32 + 3, y * 64 + 4, 26, 56); }
});
const glassMat = new THREE.MeshStandardMaterial({ map: tex(glassC, true), emissiveMap: tex(glassLit, true), emissive: 0xffffff, emissiveIntensity: 0, roughness: .25, metalness: .5 });

// Rajwada textures
const rwStoneT = tex(cnv(128, 288, (g, w, h) => {
  g.fillStyle = '#c99a5b'; g.fillRect(0, 0, w, h); noise(g, w, h, 3000, .08);
  for (let y = 0; y < h; y += 18){ g.fillStyle = 'rgba(80,50,20,.18)'; g.fillRect(0, y, w, 2); }
  for (const yb of [40, 180]){ g.fillStyle = '#6b4424'; g.beginPath(); g.moveTo(34, yb + 90); g.lineTo(34, yb + 30); g.arc(64, yb + 30, 30, Math.PI, 0); g.lineTo(94, yb + 90); g.fill(); g.strokeStyle = '#f0d9a8'; g.lineWidth = 5; g.stroke(); }
  g.fillStyle = '#e8cf9a'; g.fillRect(0, 140, w, 10);
}), true);
const rwWoodT = tex(cnv(128, 115, (g, w, h) => {
  g.fillStyle = '#e0c393'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#5a3a20'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 12, w, 12);
  g.fillStyle = '#7b4f2a'; g.beginPath(); g.moveTo(20, 96); g.lineTo(20, 46); g.quadraticCurveTo(64, 2, 108, 46); g.lineTo(108, 96); g.fill();
  g.fillStyle = '#2b1d12'; g.beginPath(); g.moveTo(30, 94); g.lineTo(30, 50); g.quadraticCurveTo(64, 16, 98, 50); g.lineTo(98, 94); g.fill();
  g.strokeStyle = '#c8a26a'; g.lineWidth = 2; for (let x = 38; x < 96; x += 10){ g.beginPath(); g.moveTo(x, 40); g.lineTo(x, 94); g.stroke(); }
  g.fillStyle = '#5a3a20'; g.fillRect(14, 96, 100, 8);
}), true);
const rwGateT = tex(cnv(128, 160, (g, w, h) => {
  g.fillStyle = '#c99a5b'; g.fillRect(0, 0, w, h); noise(g, w, h, 1500, .08);
  g.fillStyle = '#4a2c14'; g.beginPath(); g.moveTo(24, h); g.lineTo(24, 70); g.arc(64, 70, 40, Math.PI, 0); g.lineTo(104, h); g.fill();
  g.strokeStyle = '#f0d9a8'; g.lineWidth = 6; g.stroke();
  g.fillStyle = '#7a4a20'; g.fillRect(34, 76, 60, h - 76); g.fillStyle = '#d4a017'; for (let y = 86; y < h; y += 14) for (let x = 40; x < 92; x += 12){ g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill(); }
  g.fillStyle = '#222'; g.fillRect(63, 76, 2, h - 76);
}), false);
const templeT = tex(cnv(64, 64, (g, w, h) => { g.fillStyle = '#f3e6d0'; g.fillRect(0, 0, w, h); g.fillStyle = '#e07a1f'; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 4); noise(g, w, h, 300, .08); }), true);

// sign atlas: 4 x 8 cells
const SIGN_NAMES = ['SHARMA SWEETS', 'MAHAKAL MOBILE', 'APNA KIRANA', 'JAI AMBE MEDICAL', 'INDORI NAMKEEN', 'PATEL HARDWARE', 'GURUKRIPA TEA', 'RAJ TAILORS',
  'SAI JEWELLERS', 'BHIYA PAN CORNER', 'KHANDELWAL STORES', 'HOTEL APNA', 'CHAMUNDA ELECTRIC', 'GUPTA BHOJNALAYA', 'VIJAY GARMENTS', 'SHREE SAI DAIRY',
  'INDORE BOOK DEPOT', 'SEV BHANDAR', 'LAXMI SAREES', 'JOSHI DAHI VADA', 'KRISHNA FOOTWEAR', 'HARE RAM CYCLES', 'MP09 AUTO PARTS', 'BHANNAT CAFE',
  'JOHNY HOT DOG', 'VIJAY CHAAT', 'MADHURAM', 'KHOPRA PATTICE', 'POHA-JALEBI', 'GARADU', 'BHUTTE KA KEES', 'MALPUA RABDI'];
const SIGN_COLS = [['#c62828', '#fff'], ['#1565c0', '#fff'], ['#f9a825', '#3e2723'], ['#2e7d32', '#fff'], ['#6a1b9a', '#ffeb3b'], ['#ef6c00', '#fff'], ['#fff', '#b71c1c'], ['#004d40', '#ffd54f']];
const signC = cnv(1024, 1024, (g) => {
  for (let i = 0; i < 32; i++){
    const cx = (i % 4) * 256, cy = Math.floor(i / 4) * 128, col = SIGN_COLS[i % 8];
    g.fillStyle = col[0]; g.fillRect(cx, cy, 256, 128);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 8; g.strokeRect(cx + 4, cy + 4, 248, 120);
    txt(g, SIGN_NAMES[i], cx + 128, cy + 58, 46, col[1], 230);
    txt(g, i >= 24 ? '★ INDORE KA SWAAD ★' : 'INDORE • MP-09', cx + 128, cy + 102, 16, col[1], 200, '700 ');
  }
});
const signT = tex(signC, false);
const signMat = new THREE.MeshStandardMaterial({ map: signT, emissiveMap: signT, emissive: 0xffffff, emissiveIntensity: 0, roughness: .6 });
function signUV(i){ const u0 = (i % 4) / 4, v1 = 1 - Math.floor(i / 4) / 8; return [u0, v1 - 1 / 8, u0 + .25, v1]; }

// billboards (big)
const BB = [['SWACHH INDORE', 'Desh ka No.1 saaf shahar — kachra dabbe mein!', '#1b5e20'], ['SEV KA SHAHAR', 'Sev ke bina khana adhoora', '#e65100'], ['BHIYA RAM!', 'Apan to Indori hain, apni alag hi baat hai', '#b71c1c'], ['HORN OK PLEASE', 'Lekin zyada nahi bajana', '#0d47a1']];
const bbC = cnv(1024, 512, (g) => { BB.forEach((b, i) => { const x = (i % 2) * 512, y = Math.floor(i / 2) * 256; g.fillStyle = b[2]; g.fillRect(x, y, 512, 256); g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(x + 8, y + 8, 496, 240); txt(g, b[0], x + 256, y + 100, 80, '#fff', 470); txt(g, b[1], x + 256, y + 180, 28, '#ffe082', 460, '700 '); }); });
const bbT = tex(bbC, false);
const bbMat = new THREE.MeshStandardMaterial({ map: bbT, emissiveMap: bbT, emissive: 0xffffff, emissiveIntensity: 0, roughness: .7 });

// stall canopy stripes
const stripeMats = ['#d32f2f', '#1976d2', '#388e3c', '#f57c00'].map(c => new THREE.MeshStandardMaterial({ map: tex(cnv(64, 32, g => { for (let i = 0; i < 4; i++){ g.fillStyle = i % 2 ? '#fafafa' : c; g.fillRect(i * 16, 0, 16, 32); } }), true), roughness: .8 }));

// glow / radial textures
const glowT = new THREE.CanvasTexture(cnv(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }));
const smokeT = new THREE.CanvasTexture(cnv(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(230,230,230,.9)'); gr.addColorStop(1, 'rgba(230,230,230,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }));

// ============================== MATERIALS ==============================
const M = {
  asphalt: new THREE.MeshStandardMaterial({ map: asphaltT, roughness: .95, metalness: 0 }),
  paver: new THREE.MeshStandardMaterial({ map: paverT, roughness: .9 }),
  plaza: new THREE.MeshStandardMaterial({ map: plazaT, roughness: .85 }),
  grass: new THREE.MeshStandardMaterial({ map: grassT, roughness: 1 }),
  roof: new THREE.MeshStandardMaterial({ map: roofT, roughness: .95 }),
  wood: new THREE.MeshStandardMaterial({ map: woodT, roughness: .8 }),
  median: new THREE.MeshStandardMaterial({ map: medianT, roughness: .7 }),
  mark: new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: .7 }),
  shop: shopMat, glass: glassMat, sign: signMat, bb: bbMat,
  rwStone: new THREE.MeshStandardMaterial({ map: rwStoneT, roughness: .9 }),
  rwWood: new THREE.MeshStandardMaterial({ map: rwWoodT, roughness: .85 }),
  rwGate: new THREE.MeshStandardMaterial({ map: rwGateT, roughness: .85 }),
  temple: new THREE.MeshStandardMaterial({ map: templeT, roughness: .8 }),
  saffron: new THREE.MeshStandardMaterial({ color: 0xff7a00, roughness: .7, side: THREE.DoubleSide }),
  white: new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: .8 }),
  bronze: new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: .45, metalness: .6 }),
  water: new THREE.MeshStandardMaterial({ color: 0x3a7fa8, roughness: .15, metalness: .2 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: .8 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x8c949c, roughness: .5, metalness: .6 }),
};
PALS.forEach((p, i) => M['f' + i] = facade(p, 100 + i));
M.stripe0 = stripeMats[0]; M.stripe1 = stripeMats[1]; M.stripe2 = stripeMats[2]; M.stripe3 = stripeMats[3];
const NIGHT_MATS = [shopMat, glassMat, signMat, bbMat, ...PALS.map((p, i) => M['f' + i])];

// ============================== GEOMETRY BUILDER ==============================
class GB {
  constructor(){ this.p = []; this.n = []; this.uv = []; this.ix = []; this.c = 0; }
  quad(v0, v1, v2, v3, nrm, uvs){
    const b = this.c; [v0, v1, v2, v3].forEach((v, i) => { this.p.push(v[0], v[1], v[2]); this.n.push(nrm[0], nrm[1], nrm[2]); this.uv.push(uvs[i * 2], uvs[i * 2 + 1]); });
    this.ix.push(b, b + 1, b + 2, b, b + 2, b + 3); this.c += 4;
  }
  // axis aligned box; su,sv = metres per texture tile; faces string of n s e w t b
  box(x0, y0, z0, x1, y1, z1, su, sv, faces, uoff){
    faces = faces || 'nsewt'; su = su || 1; sv = sv || 1; uoff = uoff || 0;
    const dx = (x1 - x0) / su, dz = (z1 - z0) / su, dy = (y1 - y0) / sv;
    if (faces.includes('s')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [uoff, 0, uoff + dx, 0, uoff + dx, dy, uoff, dy]);
    if (faces.includes('n')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [uoff, 0, uoff + dx, 0, uoff + dx, dy, uoff, dy]);
    if (faces.includes('e')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [uoff, 0, uoff + dz, 0, uoff + dz, dy, uoff, dy]);
    if (faces.includes('w')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [uoff, 0, uoff + dz, 0, uoff + dz, dy, uoff, dy]);
    if (faces.includes('t')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [x0 / su, -z1 / su, x1 / su, -z1 / su, x1 / su, -z0 / su, x0 / su, -z0 / su]);
  }
  flat(x0, z0, x1, z1, y, su){ su = su || 1; this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], [x0 / su, -z1 / su, x1 / su, -z1 / su, x1 / su, -z0 / su, x0 / su, -z0 / su]); }
  // vertical quad from point a to b (left->right as seen from the front)
  vquad(ax, az, bx, bz, y0, y1, uv){ const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L; // n = right x up
    // right=(dx,dz)/L, up=(0,1,0) => cross = (r.y*0 - r.z*1, r.z*0 - r.x*0, r.x*1 - r.y*0) => (-rz, 0, rx)
    this.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], [-dz / L, 0, dx / L], [uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]]); void nx; void nz; }
  build(){ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setIndex(this.ix); g.computeBoundingSphere(); return g; }
}
const GBS = {};
const gb = k => GBS[k] || (GBS[k] = new GB());

// merge arbitrary geometries with vertex colours (for vehicles, cows, props)
function mergeParts(parts){
  let total = 0;
  const gs = parts.map(p => { let g = p.g.index ? p.g.toNonIndexed() : p.g.clone(); if (p.m) g.applyMatrix4(p.m); g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals(); total += g.attributes.position.count; return g; });
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3); let o = 0;
  gs.forEach((g, i) => { const c = new THREE.Color(parts[i].c); const n = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); for (let k = 0; k < n; k++){ col[(o + k) * 3] = c.r; col[(o + k) * 3 + 1] = c.g; col[(o + k) * 3 + 2] = c.b; } o += n; g.dispose(); });
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3)); out.computeBoundingSphere(); return out;
}
const mtx = (x, y, z, ry, sx, sy, sz) => { const m = new THREE.Matrix4(); m.compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry || 0, 0)), new V3(sx || 1, sy || 1, sz || 1)); return m; };
const boxG = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// ============================== COLLISION WORLD ==============================
const CELL = 20, grid = new Map(), circles = [];
function addBoxCol(x0, z0, x1, z1){ const b = { x0, z0, x1, z1 }; for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++){ const k = cx * 1000 + cz; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(b); } return b; }
function queryBoxes(x, z, r, out){ out.length = 0; const seen = queryBoxes.seen || (queryBoxes.seen = new Set()); seen.clear(); for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++) for (let cz = Math.floor((z - r) / CELL); cz <= Math.floor((z + r) / CELL); cz++){ const l = grid.get(cx * 1000 + cz); if (l) for (const b of l) if (!seen.has(b)){ seen.add(b); out.push(b); } } return out; }
function pointBlocked(x, z){ const l = queryBoxes(x, z, 0.1, []); for (const b of l) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) return true; return false; }

// ============================== REAL INDORE ROAD GRAPH ==============================
// World: [-400..400], North = -z, East = +x
const RH = 8, EDGE = 398;
const NODES = [
  [-295, -245, 'AIRPORT'],        // 0: Devi Ahilya Airport / Super Corridor W
  [-155, -295, 'SUPER CORRIDOR'], // 1: Super Corridor (MR-10 W)
  [ -15, -305, 'BAPAT SQ'],       // 2: Bapat Square
  [ 135, -305, 'MR-10 SQ'],       // 3: MR-10 / Meghdoot N
  [ 250, -265, 'VIJAY NAGAR'],    // 4: Vijay Nagar Square (AB Rd x Ring Rd)
  [ 345, -345, 'DEWAS NAKA'],     // 5: Dewas Naka (NE AB Rd)
  [-285,  -95, 'BADA GANPATI'],   // 6: Bada Ganpati / Airport Rd
  [-175,  -95, 'SADAR BAZAAR'],   // 7: Sadar Bazaar / Subhash Marg
  [-105,  -20, 'RAJWADA'],        // 8: Rajwada Square (MG Rd)
  [-185,   55, 'SARAFA W'],       // 9: Cloth Market / Sarafa West
  [-105,   55, 'SARAFA'],         // 10: Sarafa Bazaar / Jawahar Marg
  [ -20,  -20, 'REGAL SQ'],       // 11: Regal Square (Kanh Bridge)
  [ -20,   65, 'INDORE JN'],      // 12: Indore Junction / Chhavni
  [  65,  -20, 'PALASIA'],        // 13: Palasia Square (MG Rd x AB Rd)
  [ 115,  -55, '56 DUKAN'],       // 14: Chhappan Dukan (New Palasia)
  [ 140, -125, 'LIG SQ'],         // 15: LIG Square (AB Rd)
  [ 195, -195, 'C21 MALL'],       // 16: C21 / Malhar Mall (AB Rd)
  [ 175,  -20, 'SAKET NAGAR'],    // 17: Saket / Geeta Bhawan E
  [ 300, -145, 'MAHALAXMI'],      // 18: Bombay Hospital / Mahalaxmi (Ring Rd)
  [ 295,  -20, 'KHAJRANA'],       // 19: Khajrana Square (Ring Rd E)
  [ 280,  115, 'BENGALI SQ'],     // 20: Bengali Square (Ring Rd SE)
  [ 205,  220, 'PIPLIYAHANA'],    // 21: World Cup / Pipliyahana Sq
  [  65,  115, 'NAVLAKHA'],       // 22: Navlakha Square (AB Rd)
  [  85,  235, 'IT PARK'],        // 23: IT Park (Ring Rd S)
  [ -25,  255, 'BHAWARKUAN'],     // 24: Bhawarkuan Square (AB Rd S)
  [-110,  345, 'RAJIV GANDHI'],   // 25: Rajiv Gandhi Square (SW AB Rd)
  [-205,  230, 'ANNAPURNA'],      // 26: Annapurna / Lal Bagh (Ring Rd SW)
  [-305,  125, 'PHOOTI KOTHI'],   // 27: Phooti Kothi / Gopur Sq (Ring Rd W)
  [-315,  -15, 'CHANDAN NGR'],    // 28: Chandan Nagar / Dhar Rd (Ring Rd W)
  [ -15, -155, 'MARIMATA'],       // 29: Marimata / Banganga link
  [-105,  150, 'COLLECTORATE'],   // 30: Collectorate / Lal Bagh link
];
// [a, b, kind, name]: 'ab'=AB Road BRTS, 'ring'=Ring Road/MR10, 'mg'=MG Road/Major, 'food'=56/Sarafa, 'st'=street
const EDGES = [
  // AB Road diagonal spine (SW -> NE)
  [25, 24, 'ab', 'AB Road (BRTS)'], [24, 22, 'ab', 'AB Road (BRTS)'], [22, 13, 'ab', 'AB Road (BRTS)'],
  [13, 15, 'ab', 'AB Road (BRTS)'], [15, 16, 'ab', 'AB Road (BRTS)'], [16, 4, 'ab', 'AB Road (BRTS)'], [4, 5, 'ab', 'AB Road (BRTS)'],
  // Indore Ring Road + Super Corridor (MR-10) full oval loop
  [0, 1, 'ring', 'Super Corridor (MR-10)'], [1, 2, 'ring', 'Super Corridor (MR-10)'], [2, 3, 'ring', 'MR-10 Road'], [3, 4, 'ring', 'MR-10 Road'],
  [4, 18, 'ring', 'Eastern Ring Road'], [18, 19, 'ring', 'Eastern Ring Road'], [19, 20, 'ring', 'Eastern Ring Road'], [20, 21, 'ring', 'Eastern Ring Road'],
  [21, 23, 'ring', 'Ring Road South'], [23, 24, 'ring', 'Ring Road South'], [24, 26, 'ring', 'Western Ring Road'], [26, 27, 'ring', 'Western Ring Road'],
  [27, 28, 'ring', 'Western Ring Road'], [28, 6, 'ring', 'Airport Road'], [6, 0, 'ring', 'Airport Road'],
  // MG Road (West -> East through Rajwada, Regal, Palasia, Saket, Khajrana)
  [28, 8, 'mg', 'MG Road'], [8, 11, 'mg', 'MG Road'], [11, 13, 'mg', 'MG Road'], [13, 17, 'mg', 'MG Road'], [17, 19, 'mg', 'Khajrana Road'],
  // Food streets (Sarafa & 56 Dukan)
  [9, 10, 'food', 'Sarafa Bazaar Rd'], [13, 14, 'food', '56 Dukan Marg'], [14, 15, 'food', '56 Dukan Marg'],
  // Inner city arterials & connectors
  [6, 7, 'st', 'Subhash Marg'], [7, 8, 'st', 'Subhash Marg'], [7, 29, 'st', 'Banganga Road'], [29, 2, 'st', 'MR-10 Link Rd'],
  [29, 11, 'st', 'Race Course Rd'], [29, 15, 'st', 'MR-9 Road'], [8, 10, 'st', 'Rajwada Chowk Rd'], [10, 12, 'st', 'Jawahar Marg'],
  [11, 12, 'st', 'RNT Marg'], [12, 22, 'st', 'Sapna Sangeeta Rd'], [22, 20, 'st', 'Pipliyahana Rd'], [22, 23, 'st', 'Khandwa Road'],
  [15, 18, 'st', 'MR-9 Road'], [16, 3, 'st', 'Meghdoot Link Rd'], [17, 15, 'st', 'Saket Nagar Rd'], [17, 20, 'st', 'Bengali Link Rd'],
  [27, 9, 'st', 'Dhar Road'], [9, 30, 'st', 'Cloth Market Rd'], [10, 30, 'st', 'Collectorate Rd'], [30, 24, 'st', 'Bhawarkuan Link Rd'],
  [30, 26, 'st', 'Annapurna Road'], [12, 30, 'st', 'Chhavni Road'], [1, 7, 'st', 'Aerodrome Link Rd'], [14, 17, 'st', 'New Palasia Rd'],
];
const AB_CHAIN = [25, 24, 22, 13, 15, 16, 4, 5];
const ADJ = NODES.map(() => []);
const EDGE_MAP = new Map();
EDGES.forEach(([a, b, kind, name]) => {
  const L = Math.hypot(NODES[b][0] - NODES[a][0], NODES[b][1] - NODES[a][1]);
  const rname = name || 'Indore Road';
  ADJ[a].push({ to: b, L, kind, name: rname }); ADJ[b].push({ to: a, L, kind, name: rname });
  EDGE_MAP.set(a + ',' + b, { L, kind, name: rname }); EDGE_MAP.set(b + ',' + a, { L, kind, name: rname });
});
function roadNameBetween(ax, az, bx, bz){
  let ia = -1, ib = -1, da = 400, db = 400;
  for (let i = 0; i < NODES.length; i++){
    const d1 = (NODES[i][0] - ax) ** 2 + (NODES[i][1] - az) ** 2; if (d1 < da){ da = d1; ia = i; }
    const d2 = (NODES[i][0] - bx) ** 2 + (NODES[i][1] - bz) ** 2; if (d2 < db){ db = d2; ib = i; }
  }
  const e = ia >= 0 && ib >= 0 ? EDGE_MAP.get(ia + ',' + ib) : null;
  if (e) return e.name;
  // fallback: closest edge to midpoint
  const mx = (ax + bx) * .5, mz = (az + bz) * .5;
  let best = 'Indore Road', bd = 1e18;
  for (let i = 0; i < EDGES.length; i++){
    const ed = EDGES[i], p = NODES[ed[0]], q = NODES[ed[1]];
    const d2 = distSegSq(mx, mz, p[0], p[1], q[0], q[1]);
    if (d2 < bd){ bd = d2; best = ed[3] || 'Indore Road'; }
  }
  return best;
}
const KANH_RIVER = [[-75, 405], [-60, 280], [-48, 155], [-58, 55], [-55, -20], [-42, -135], [-65, -255], [-92, -405]];

function distSegSq(px, pz, ax, az, bx, bz){
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1) : 0;
  const qx = ax + t * dx, qz = az + t * dz;
  return (px - qx) * (px - qx) + (pz - qz) * (pz - qz);
}
function minRoadDist(x, z){
  let m = 1e9;
  for (let i = 0; i < EDGES.length; i++){
    const e = EDGES[i], a = NODES[e[0]], b = NODES[e[1]];
    const d2 = distSegSq(x, z, a[0], a[1], b[0], b[1]);
    if (d2 < m) m = d2;
  }
  return Math.sqrt(m);
}
function minRiverDist(x, z){
  let m = 1e9;
  for (let i = 0; i < KANH_RIVER.length - 1; i++){
    const a = KANH_RIVER[i], b = KANH_RIVER[i + 1];
    const d2 = distSegSq(x, z, a[0], a[1], b[0], b[1]);
    if (d2 < m) m = d2;
  }
  return Math.sqrt(m);
}
const inBlock = (x, z) => minRoadDist(x, z) > RH + .8;
const groundAt = (x, z) => inBlock(x, z) ? 0.15 : 0;
function zoneName(x, z){
  if (Math.hypot(x + 105, z - 5) < 58) return 'RAJWADA';
  if (Math.hypot(x + 145, z - 55) < 48) return 'SARAFA BAZAAR';
  if (Math.hypot(x - 115, z + 55) < 48) return 'CHHAPPAN DUKAN';
  if (Math.hypot(x - 190, z + 295) < 58) return 'MEGHDOOT GARDEN';
  if (Math.hypot(x - 250, z + 265) < 75) return 'VIJAY NAGAR';
  if (Math.hypot(x - 195, z + 195) < 48) return 'C21 MALL';
  if (Math.hypot(x - 310, z + 20) < 68) return 'KHAJRANA';
  if (Math.hypot(x - 65, z + 20) < 58) return 'PALASIA';
  if (Math.hypot(x + 25, z - 255) < 68) return 'BHAWARKUAN';
  if (Math.hypot(x + 215, z - 210) < 75) return 'ANNAPURNA';
  if (Math.hypot(x + 295, z + 245) < 85) return 'AIRPORT / SUPER CORRIDOR';
  if (Math.hypot(x - 280, z - 115) < 65) return 'BENGALI SQUARE';
  if (Math.hypot(x - 65, z - 115) < 55) return 'NAVLAKHA';
  if (Math.hypot(x - 140, z + 125) < 55) return 'LIG SQUARE';
  return 'INDORE';
}
const MAPDRAW = { areas: [], labels: [] };
const lampsPos = [], treesPos = [], tanksPos = [], glowSpots = [], stringLights = [];

function building(x0, z0, x1, z1, h, front, style){
  addBoxCol(x0, z0, x1, z1).h = h + 1;
  const uoff = Math.floor(R() * 4) * .5;
  if (style === 'glass'){ gb('glass').box(x0, 0, z0, x1, h, z1, 6, 8, 'nsew', uoff); gb('roof').box(x0, h - .01, z0, x1, h, z1, 10, 10, 't'); gb('roof').box(x0 + 2, h, z0 + 2, x1 - 2, h + 2.5, z1 - 2, 10, 10, 'nsewt'); return; }
  const fk = 'f' + Math.floor(R() * PALS.length);
  if (h < 4.6){ gb('shop').box(x0, 0, z0, x1, h, z1, 6, 3.6, 'nsew', uoff); }
  else { gb('shop').box(x0, 0, z0, x1, 3.6, z1, 6, 3.6, 'nsew', uoff); gb(fk).box(x0 + .15, 3.6, z0 + .15, x1 - .15, h, z1 - .15, 8, 9, 'nsew', uoff); }
  gb('roof').box(x0, h, z0, x1, h + .5, z1, 10, 10, 't');
  gb(fk).box(x0, h, z0, x1, h + .9, z0 + .25, 8, 9, 'nsewt'); gb(fk).box(x0, h, z1 - .25, x1, h + .9, z1, 8, 9, 'nsewt');
  gb(fk).box(x0, h, z0, x0 + .25, h + .9, z1, 8, 9, 'nsewt'); gb(fk).box(x1 - .25, h, z0, x1, h + .9, z1, 8, 9, 'nsewt');
  const si = Math.floor(R() * 24), uv = signUV(si), o = .12;
  const w = (front === 'n' || front === 's') ? x1 - x0 : z1 - z0;
  const sw = Math.min(w - 1, 7), y0 = 2.55, y1 = 3.45;
  if (front === 'n'){ const cx = (x0 + x1) / 2; gb('sign').vquad(cx + sw / 2, z0 - o, cx - sw / 2, z0 - o, y0, y1, uv); }
  if (front === 's'){ const cx = (x0 + x1) / 2; gb('sign').vquad(cx - sw / 2, z1 + o, cx + sw / 2, z1 + o, y0, y1, uv); }
  if (front === 'e'){ const cz = (z0 + z1) / 2; gb('sign').vquad(x1 + o, cz + sw / 2, x1 + o, cz - sw / 2, y0, y1, uv); }
  if (front === 'w'){ const cz = (z0 + z1) / 2; gb('sign').vquad(x0 - o, cz - sw / 2, x0 - o, cz + sw / 2, y0, y1, uv); }
  if (R() < .6) tanksPos.push([lerp(x0 + 1.5, x1 - 1.5, R()), h + .5, lerp(z0 + 1.5, z1 - 1.5, R())]);
}
function boxClear(x0, z0, x1, z1, pad){
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rad = Math.hypot((x1 - x0) / 2, (z1 - z0) / 2) + (pad || 2);
  if (minRoadDist(cx, cz) < RH + rad) return false;
  if (minRiverDist(cx, cz) < 10 + rad) return false;
  for (const [qx, qz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [cx, cz]]){ if (pointBlocked(qx, qz)) return false; }
  if (queryBoxes(cx, cz, rad, []).length) return false;
  return true;
}
function stall(x, z, face, name, big){
  const w = big ? 3.2 : 2.4, d = big ? 1.5 : 1.2, alongX = face === 'n' || face === 's';
  const hx = alongX ? w / 2 : d / 2, hz = alongX ? d / 2 : w / 2;
  gb('wood').box(x - hx, 0, z - hz, x + hx, 1.05, z + hz, 1, 1);
  const sk = 'stripe' + Math.floor(R() * 4);
  gb(sk).box(x - hx - .2, 2.3, z - hz - .2, x + hx + .2, 2.45, z + hz + .2, 1, 1, 'nsewt');
  for (const [px, pz] of [[x - hx, z - hz], [x + hx, z - hz], [x - hx, z + hz], [x + hx, z + hz]]) gb('steelp').box(px - .04, 1.05, pz - .04, px + .04, 2.3, pz + .04, 1, 1, 'nsew');
  const uv = signUV(name), sw = w * .95, o = (alongX ? hz : hx) + .25;
  if (face === 's') gb('sign').vquad(x - sw / 2, z + o, x + sw / 2, z + o, 2.45, 3.1, uv);
  if (face === 'n') gb('sign').vquad(x + sw / 2, z - o, x - sw / 2, z - o, 2.45, 3.1, uv);
  if (face === 'e') gb('sign').vquad(x + o, z - sw / 2, x + o, z + sw / 2, 2.45, 3.1, uv);
  if (face === 'w') gb('sign').vquad(x - o, z + sw / 2, x - o, z - sw / 2, 2.45, 3.1, uv);
  addBoxCol(x - hx, z - hz, x + hx, z + hz);
  glowSpots.push([x, z, 5, 0xffb060]);
}
M.steelp = M.steel;

// Helper: oriented flat quad ribbon along segment a->b (CCW +Y normal)
function roadQuad(g, ax, az, bx, bz, hw, y, su){
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, nx = -dz / L * hw, nz = dx / L * hw;
  const u = L / (su || 8), v = (hw * 2) / (su || 8);
  g.quad([ax - nx, y, az - nz], [ax + nx, y, az + nz], [bx + nx, y, bz + nz], [bx - nx, y, bz - nz], [0, 1, 0], [0, 0, 0, v, u, v, u, 0]);
}

function buildCity(){
  // base urban ground (paver) + outer Malwa plateau grass
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(880, 880), M.paver); ground.rotation.x = -Math.PI / 2; ground.position.y = -.04; ground.receiveShadow = true; scene.add(ground);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshStandardMaterial({ color: 0x6f7f45, roughness: 1 })); outer.rotation.x = -Math.PI / 2; outer.position.y = -.35; scene.add(outer);
  // Kanh River water ribbon (winding through central Indore, bridges cross over it!)
  const rv = gb('water');
  for (let i = 0; i < KANH_RIVER.length - 1; i++){
    const [ax, az] = KANH_RIVER[i], [bx, bz] = KANH_RIVER[i + 1];
    roadQuad(rv, ax, az, bx, bz, 9.5, -.01, 14);
  }
  // Road ribbons (asphalt) + center markings + lamps + AB Road BRTS median
  const asp = gb('asphalt'), mk = gb('mark'), med = gb('median');
  for (const [ai, bi, kind] of EDGES){
    const [ax, az] = NODES[ai], [bx, bz] = NODES[bi];
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
    const hw = (kind === 'ab' || kind === 'ring') ? 9.5 : 8;
    roadQuad(asp, ax - ux * 4, az - uz * 4, bx + ux * 4, bz + uz * 4, hw, .01, 10);
    // dashed lane line (or BRTS median on AB Road)
    for (let s = 12; s < L - 12; s += 7){
      const s2 = Math.min(s + 3.4, L - 12);
      if (kind === 'ab'){
        roadQuad(med, ax + ux * s, az + uz * s, ax + ux * s2, az + uz * s2, .45, .06, 2);
      } else {
        roadQuad(mk, ax + ux * s, az + uz * s, ax + ux * s2, az + uz * s2, .14, .04, 4);
      }
    }
    // street lamps & avenue trees along both sides
    for (let s = 18; s < L - 18; s += 30){
      const px = ax + ux * s, pz = az + uz * s;
      for (const side of [-1, 1]){
        const lx = px + nx * side * (hw + 1.1), lz = pz + nz * side * (hw + 1.1);
        if (minRoadDist(lx, lz) > RH + .4 && minRiverDist(lx, lz) > 9) lampsPos.push([lx, lz, -nx * side, -nz * side]);
      }
      if (kind === 'ring' || kind === 'ab'){
        const tx = px + nx * (hw + 3.8), tz = pz + nz * (hw + 3.8);
        if (minRoadDist(tx, tz) > RH + 2.5 && minRiverDist(tx, tz) > 10) treesPos.push([tx, tz, rr(.9, 1.25)]);
      }
    }
  }
  // Roundabout / intersection asphalt caps at all 31 Chaurahas
  for (const [nx, nz] of NODES){
    const cap = new THREE.Mesh(new THREE.CircleGeometry(10.5, 16), M.asphalt); cap.rotation.x = -Math.PI / 2; cap.position.set(nx, .015, nz); cap.receiveShadow = true; scene.add(cap);
  }
  // Iconic Indore Landmarks at their REAL geographic positions!
  buildRajwada(-105, 14);
  buildPark(188, -285, 42); // Meghdoot Garden (NE, right beside Vijay Nagar!)
  buildPark(-240, 175, 28); // Lal Bagh Gardens (SW)
  buildTemple(335, -20);    // Khajrana Ganesh Mandir (East!)
  buildTemple(-215, 265);   // Annapurna Mandir (SW!)
  buildTowers(278, -295);   // Vijay Nagar Glass Skyline (NE!)
  buildMall(228, -172);     // C21 / Malhar Mall (AB Road!)
  buildAirport(-345, -275); // Devi Ahilya Airport runway (NW!)
  // 56 Dukan food street stalls (New Palasia, between nodes 13 & 14)
  const n56 = [24, 25, 26, 27, 28, 19, 9, 23];
  let q = 0;
  for (let t = .18; t <= .84; t += .16){
    const sx = lerp(NODES[13][0], NODES[14][0], t), sz = lerp(NODES[13][1], NODES[14][1], t);
    stall(sx - 6.5, sz - 9.2, 's', n56[q++ % 8], true);
    stall(sx + 6.5, sz + 9.2, 'n', n56[q++ % 8], true);
    stringLights.push([sx - 6, sz - 7, sx + 6, sz + 7]);
  }
  // Sarafa Night Market carts (immediately south of Rajwada, between nodes 9 & 10)
  const nSar = [29, 30, 31, 19, 28, 26, 8, 4];
  for (let x = -172; x <= -118; x += 10){
    stall(x, 45.2, 's', nSar[q++ % 8], false);
    stall(x + 4, 64.8, 'n', nSar[q++ % 8], false);
    stringLights.push([x, 47, x, 63]);
  }
  // Fill Indore neighborhoods with pastel buildings (guaranteed clear of all roads, river & landmarks!)
  for (let gx = -360; gx <= 340; gx += 26){
    for (let gz = -360; gz <= 340; gz += 26){
      const w = rr(12, 20), d = rr(12, 20), x0 = gx + rr(-3, 3), z0 = gz + rr(-3, 3), x1 = x0 + w, z1 = z0 + d;
      if (!boxClear(x0, z0, x1, z1, 3.2)) continue;
      // keep airport runway & parks clear
      if (x0 < -280 && z0 < -200) continue;
      if (Math.hypot(x0 - 188, z0 + 285) < 52 || Math.hypot(x0 + 240, z0 - 175) < 38) continue;
      const isVN = x0 > 180 && z0 < -140;
      const isOld = x0 > -210 && x0 < -40 && z0 > -80 && z0 < 100;
      const h = isVN ? rr(22, 48) : isOld ? rr(5, 13) : rr(8, 20);
      const face = pick(['n', 's', 'e', 'w'], R);
      building(x0, z0, x1, z1, h, face, isVN && R() < .55 ? 'glass' : null);
    }
  }
  // Billboards at major Chaurahas
  [[-95, -35, 0], [80, -35, 1], [235, -245, 2], [-10, 235, 3], [275, -35, 2]].forEach(([x, z, k]) => {
    const u0 = (k % 2) * .5, v1 = 1 - Math.floor(k / 2) * .5;
    gb('sign2').vquad(x, z - 4.3, x + 10, z - 4.3, 6, 11, [u0, v1 - .5, u0 + .5, v1]);
    gb('steelp').box(x + 2, 0, z - 4.1, x + 2.3, 6, z - 3.8, 1, 1, 'nsew'); gb('steelp').box(x + 7.7, 0, z - 4.1, x + 8, 6, z - 3.8, 1, 1, 'nsew');
  });
  M.sign2 = M.bb;
  // Boundary trees around the edge of Indore
  for (let s = -400; s <= 400; s += 16){ for (const e of [-404, 404]){ treesPos.push([e + rr(-3, 3), s, rr(1.1, 1.6)]); treesPos.push([s, e + rr(-3, 3), rr(1.1, 1.6)]); } }
  // Build merged meshes
  for (const k in GBS){ const mat = M[k]; if (!mat){ console.warn('no mat', k); continue; } const mesh = new THREE.Mesh(GBS[k].build(), mat); mesh.castShadow = !['mark', 'asphalt', 'water', 'sign', 'sign2', 'paver', 'plaza', 'grass'].includes(k); mesh.receiveShadow = true; scene.add(mesh); }
  buildInstancedProps();
}

const RAJ = { top: 30, cx: -105, cz: 14 };
function buildRajwada(cx, cz){
  RAJ.cx = cx; RAJ.cz = cz;
  gb('plaza').flat(cx - 38, cz - 26, cx + 38, cz + 26, .16, 4);
  addBoxCol(cx - 19, cz + 4, cx + 19, cz + 18).h = 32; addBoxCol(cx - 32, cz + 6, cx - 19, cz + 18).h = 12; addBoxCol(cx + 19, cz + 6, cx + 32, cz + 18).h = 12; addBoxCol(cx - 6, cz + 2.6, cx + 6, cz + 4).h = 12.5;
  const st = gb('rwStone'), wd = gb('rwWood'), rf = gb('roof');
  st.box(cx - 19, .15, cz + 4, cx + 19, 9.4, cz + 18, 4.3, 9.6, 'nsew');
  st.box(cx - 32, .15, cz + 6, cx - 19, 8, cz + 18, 4.3, 9.6, 'nsew'); st.box(cx + 19, .15, cz + 6, cx + 32, 8, cz + 18, 4.3, 9.6, 'nsew');
  rf.box(cx - 32, 8, cz + 6, cx - 19, 8.3, cz + 18, 10, 10, 't'); rf.box(cx + 19, 8, cz + 6, cx + 32, 8.3, cz + 18, 10, 10, 't');
  gb('rwGate').box(cx - 6, .15, cz + 2.6, cx + 6, 12, cz + 4, 12, 11.85, 'nsew'); rf.box(cx - 6, 12, cz + 2.6, cx + 6, 12.3, cz + 4, 10, 10, 't');
  let y = 9.4;
  for (let k = 0; k < 5; k++){ const hw = 18 - k * 1.5, zf = cz + 4.6 + k * .6, zb = cz + 17.4 - k * .5; wd.box(cx - hw, y, zf, cx + hw, y + 3.6, zb, 4, 3.6, 'nsew'); rf.box(cx - hw - .4, y + 3.6, zf - .5, cx + hw + .4, y + 3.85, zb + .3, 10, 10, 'nsewt'); y += 3.85; }
  RAJ.top = y;
  addBoxCol(cx - 1.6, cz - 14, cx + 1.6, cz - 10.8);
  gb('rwStone').box(cx - 1.6, .15, cz - 14, cx + 1.6, 3, cz - 10.8, 4.3, 9.6, 'nsew'); gb('roof').box(cx - 1.8, 3, cz - 14.2, cx + 1.8, 3.25, cz - 10.6, 10, 10, 'nsewt');
  gb('grass').box(cx - 32, .15, cz - 9, cx - 10, .3, cz + 1, 4, 1, 'nsewt'); gb('grass').box(cx + 10, .15, cz - 9, cx + 32, .3, cz + 1, 4, 1, 'nsewt');
}
function buildPark(cx, cz, r){
  const g = new THREE.Mesh(new THREE.CircleGeometry(r, 24), M.grass); g.rotation.x = -Math.PI / 2; g.position.set(cx, .16, cz); g.receiveShadow = true; scene.add(g);
  const pond = new THREE.Mesh(new THREE.CircleGeometry(r * .3, 24), M.water); pond.rotation.x = -Math.PI / 2; pond.position.set(cx, .2, cz); scene.add(pond);
  for (let k = 0; k < 26; k++){ const a = R() * 6.28, d = rr(r * .38, r * .88); treesPos.push([cx + Math.cos(a) * d, cz + Math.sin(a) * d, rr(.9, 1.4)]); }
  MAPDRAW.areas.push([cx - r, cz - r, cx + r, cz + r, '#3f6a2a', r]);
}
function buildTemple(cx, cz){
  gb('plaza').flat(cx - 22, cz - 22, cx + 22, cz + 22, .16, 4);
  gb('rwStone').box(cx - 11, .15, cz - 11, cx + 11, 1.6, cz + 11, 4.3, 9.6, 'nsewt'); addBoxCol(cx - 11, cz - 11, cx + 11, cz + 11).h = 22;
  gb('temple').box(cx - 5, 1.6, cz - 5, cx + 5, 8, cz + 5, 4, 4, 'nsew');
  [[0, 0, 5.2, 13], [-5, -5, 2, 5], [5, -5, 2, 5], [-5, 5, 2, 5], [5, 5, 2, 5]].forEach(([dx, dz, r, h]) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(.2, r, h, 8, 4), M.temple); m.position.set(cx + dx, 8 + h / 2, cz + dz); m.castShadow = true; scene.add(m);
    const kal = new THREE.Mesh(new THREE.SphereGeometry(r * .18 + .2, 8, 6), M.bronze); kal.position.set(cx + dx, 8 + h + .2, cz + dz); scene.add(kal);
  });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 4, 5), M.steel); pole.position.set(cx, 23, cz); scene.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.3), M.saffron); flag.position.set(cx + 1.1, 24.3, cz); scene.add(flag); FLAGS.push(flag);
}
const FLAGS = [];
function buildTowers(cx, cz){
  building(cx - 24, cz - 24, cx - 2, cz - 2, 62, 's', 'glass');
  building(cx + 4, cz - 22, cx + 26, cz + 2, 48, 'w', 'glass');
  building(cx - 22, cz + 4, cx + 2, cz + 26, 42, 'n', 'glass');
}
function buildMall(cx, cz){
  building(cx - 18, cz - 14, cx + 18, cz + 14, 22, 'w', 'glass');
  gb('sign').vquad(cx - 18.2, cz + 10, cx - 18.2, cz - 10, 14, 19, signUV(10));
}
function buildAirport(cx, cz){
  gb('asphalt').flat(cx - 42, cz - 95, cx - 22, cz + 35, .17, 10);
  for (let z = cz - 85; z < cz + 25; z += 14) gb('mark').flat(cx - 33, z, cx - 31, z + 7, .2);
  building(cx - 14, cz - 30, cx + 16, cz + 8, 12, 'e', 'glass');
}

// instanced props: lamps, trees, water tanks, night glow pools, string lights
const LAMP_HEADS = { mesh: null }, GLOWS = { mat: null }, SLIGHTS = { mat: null };
function buildInstancedProps(){
  const d = new THREE.Object3D();
  // lamps
  const poleG = new THREE.CylinderGeometry(.09, .13, 7, 6); poleG.translate(0, 3.5, 0);
  const armG = boxG(.08, .08, 1.6); armG.translate(0, 7, .8);
  const pole = new THREE.InstancedMesh(mergeParts([{ g: poleG, c: 0x5b6168 }, { g: armG, c: 0x5b6168 }]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .5 }), lampsPos.length);
  const headM = new THREE.MeshBasicMaterial({ color: 0x555555 });
  const head = new THREE.InstancedMesh(boxG(.5, .14, .9), headM, lampsPos.length);
  lampsPos.forEach(([x, z, dx, dz], i) => { const ry = Math.atan2(dx, dz); d.position.set(x, .15, z); d.rotation.set(0, ry, 0); d.scale.set(1, 1, 1); d.updateMatrix(); pole.setMatrixAt(i, d.matrix); d.position.set(x + dx * 1.5, 6.95, z + dz * 1.5); d.updateMatrix(); head.setMatrixAt(i, d.matrix); glowSpots.push([x + dx * 2.2, z + dz * 2.2, 9, 0xffd28a]); });
  pole.castShadow = true; pole.frustumCulled = head.frustumCulled = false; scene.add(pole); scene.add(head); LAMP_HEADS.mesh = head;
  // trees (neem)
  const trunkG = new THREE.CylinderGeometry(.22, .32, 3.2, 6); trunkG.translate(0, 1.6, 0);
  const trunk = new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 1 }), treesPos.length);
  const folG = new THREE.IcosahedronGeometry(2.6, 1); folG.translate(0, 4.4, 0); folG.scale(1, .85, 1);
  const fol = new THREE.InstancedMesh(folG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95, flatShading: true }), treesPos.length);
  const tc = new THREE.Color();
  treesPos.forEach(([x, z, s], i) => { d.position.set(x, groundAt(x, z), z); d.rotation.set(0, R() * 6, 0); d.scale.set(s, s * rr(.9, 1.15), s); d.updateMatrix(); trunk.setMatrixAt(i, d.matrix); fol.setMatrixAt(i, d.matrix); tc.setHSL(rr(.22, .3), rr(.35, .55), rr(.22, .32)); fol.setColorAt(i, tc); if (Math.abs(x) < 398 && Math.abs(z) < 398) circles.push({ x, z, r: .55 * s }); });
  trunk.frustumCulled = fol.frustumCulled = false; trunk.castShadow = fol.castShadow = true; fol.receiveShadow = true; scene.add(trunk); scene.add(fol);
  // water tanks (Sintex!)
  const tank = new THREE.InstancedMesh(new THREE.CylinderGeometry(.75, .75, 1.5, 10), new THREE.MeshStandardMaterial({ color: 0x1d1d1d, roughness: .6 }), tanksPos.length);
  tanksPos.forEach(([x, y, z], i) => { d.position.set(x, y + .75, z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); d.updateMatrix(); tank.setMatrixAt(i, d.matrix); });
  tank.castShadow = true; tank.frustumCulled = false; scene.add(tank);
  // night light pools on the ground
  const gm = new THREE.MeshBasicMaterial({ map: glowT, color: 0xffd8a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const gl = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), gm, glowSpots.length);
  glowSpots.forEach(([x, z, s], i) => { d.position.set(x, groundAt(x, z) + .04, z); d.rotation.set(0, 0, 0); d.scale.set(s * 2, 1, s * 2); d.updateMatrix(); gl.setMatrixAt(i, d.matrix); });
  gl.renderOrder = 2; gl.frustumCulled = false; scene.add(gl); GLOWS.mat = gm;
  // string lights over food streets
  const bulbs = []; stringLights.forEach(([ax, az, bx, bz]) => { for (let k = 0; k <= 10; k++){ const t = k / 10; bulbs.push([lerp(ax, bx, t), 6.2 - Math.sin(t * Math.PI) * 1.4, lerp(az, bz, t), k]); } });
  const sm = new THREE.MeshBasicMaterial({ color: 0x444444 });
  const sl = new THREE.InstancedMesh(new THREE.SphereGeometry(.13, 6, 4), sm, bulbs.length);
  const cols = [0xff5252, 0xffd740, 0x69f0ae, 0x40c4ff, 0xff80ab];
  bulbs.forEach(([x, y, z, k], i) => { d.position.set(x, y, z); d.scale.set(1, 1, 1); d.updateMatrix(); sl.setMatrixAt(i, d.matrix); sl.setColorAt(i, tc.set(cols[k % 5])); });
  sl.frustumCulled = false; scene.add(sl); SLIGHTS.mat = sm;
  // flag on Rajwada
  const rcx = RAJ.cx, rcz = RAJ.cz;
  const fp = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 5, 5), M.steel); fp.position.set(rcx, RAJ.top + 2.5, rcz + 11); scene.add(fp);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), M.saffron); fl.position.set(rcx + 1.3, RAJ.top + 4.1, rcz + 11); scene.add(fl); FLAGS.push(fl);
  // chhatris on Rajwada wings
  for (const dx of [-26, 26]){ const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 3, 8), M.rwStone); base.position.set(rcx + dx, 9.8, rcz + 12); const dome = new THREE.Mesh(new THREE.SphereGeometry(2.3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.rwStone); dome.position.set(base.position.x, 11.3, rcz + 12); base.castShadow = dome.castShadow = true; scene.add(base); scene.add(dome); }
  // statue (Devi Ahilya)
  const st = new THREE.Mesh(new THREE.CapsuleGeometry(.55, 1.5, 4, 8), M.bronze); st.position.set(rcx, 4.3, rcz - 12.4); st.castShadow = true; scene.add(st);
  const sh = new THREE.Mesh(new THREE.SphereGeometry(.38, 10, 8), M.bronze); sh.position.set(rcx, 5.6, rcz - 12.4); scene.add(sh);
}
