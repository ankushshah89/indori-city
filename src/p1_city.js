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

const asphaltC = cnv(512, 512, (g, w, h) => {
  g.fillStyle = '#46484c'; g.fillRect(0, 0, w, h);
  noise(g, w, h, 26000, .09);
  // Subtle longitudinal tire-wear polish tracks + dark oil/tar patches + hairline bitumen cracks
  for (const tx of [w * .24, w * .38, w * .62, w * .76]){
    const gr = g.createLinearGradient(tx - 28, 0, tx + 28, 0);
    gr.addColorStop(0, 'rgba(30,32,35,0)'); gr.addColorStop(.5, 'rgba(26,28,32,0.18)'); gr.addColorStop(1, 'rgba(30,32,35,0)');
    g.fillStyle = gr; g.fillRect(tx - 28, 0, 56, h);
  }
  for (let i = 0; i < 24; i++){
    g.fillStyle = `rgba(18,20,22,${Math.random() * .13})`;
    g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 14 + Math.random() * 55, 8 + Math.random() * 28, Math.random() * 3, 0, 7); g.fill();
  }
  g.strokeStyle = 'rgba(20,20,22,0.28)'; g.lineWidth = 1.4;
  for (let i = 0; i < 12; i++){
    let cx = Math.random() * w, cy = Math.random() * h;
    g.beginPath(); g.moveTo(cx, cy);
    for (let s = 0; s < 5; s++){ cx += (Math.random() - .5) * 34; cy += (Math.random() - .5) * 34; g.lineTo(cx, cy); }
    g.stroke();
  }
});
const asphaltT = tex(asphaltC, true);
const paverT = tex(cnv(128, 128, (g, w, h) => { g.fillStyle = '#9b938a'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++){ g.fillStyle = (x + y) % 3 === 0 ? '#a8574a' : (x * 7 + y * 3) % 5 === 0 ? '#8a8680' : '#b2aba1'; g.fillRect(x * 16 + 1, y * 16 + 1 + (x % 2) * 4, 14, 14); } noise(g, w, h, 2500, .08); }), true); paverT.repeat.set(110, 110);
const plazaT = tex(cnv(128, 128, (g, w, h) => { g.fillStyle = '#c9b48f'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,70,40,.35)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++){ g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); } noise(g, w, h, 3000, .07); }), true);
const grassT = tex(cnv(128, 128, (g, w, h) => { g.fillStyle = '#5f8a3a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++){ g.fillStyle = Math.random() < .5 ? 'rgba(40,80,20,.35)' : 'rgba(140,180,70,.3)'; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 3); } }), true);
const roofT = tex(cnv(128, 128, (g, w, h) => { g.fillStyle = '#9c968c'; g.fillRect(0, 0, w, h); noise(g, w, h, 4000, .12); for (let i = 0; i < 6; i++){ g.fillStyle = 'rgba(60,55,50,.18)'; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 20, 12, 0, 0, 7); g.fill(); } }), true);
const woodT = tex(cnv(64, 64, (g, w, h) => { g.fillStyle = '#8a5a2b'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8){ g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y, w, 1); } noise(g, w, h, 600, .1); }), true);
const medianT = tex(cnv(64, 32, (g, w, h) => { for (let i = 0; i < 4; i++){ g.fillStyle = i % 2 ? '#222' : '#f2c200'; g.fillRect(i * 16, 0, 16, h); } }), true);

// facade palettes: Indore pastel houses (high-detail 512x512 with baked AO, weathered plaster, curtains & grilles!)
const PALS = ['#e9c9a0', '#f1d27a', '#e8a9a0', '#a9c8d8', '#d9d4c8', '#c9e0b0', '#f0b878', '#d8b4d8'];
function facade(base, seed){
  const r = rng(seed);
  const lit = cnv(512, 576, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 512, 576); });
  const lg = lit.getContext('2d');
  const c = cnv(512, 576, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); noise(g, w, h, 16000, .055);
    // Subtle plaster weathering streaks
    for (let i = 0; i < 18; i++){
      const sx = r() * w, sy = r() * h;
      g.fillStyle = 'rgba(60,48,36,0.05)'; g.fillRect(sx, sy, 14 + r() * 34, 24 + r() * 60);
    }
    for (let f = 0; f < 3; f++){
      const y0 = f * 192;
      // Baked ambient occlusion shadow under slab cornice
      const ao = g.createLinearGradient(0, y0, 0, y0 + 26);
      ao.addColorStop(0, 'rgba(0,0,0,0.22)'); ao.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = ao; g.fillRect(0, y0, w, 26);
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y0 + 178, w, 14);
      g.fillStyle = 'rgba(255,255,255,.24)'; g.fillRect(0, y0 + 174, w, 4);
      for (let k = 0; k < 2; k++){
        const x0 = 46 + k * 256, ww = 160, wy = y0 + 36, wh = 112;
        const balcony = r() < .32;
        // Recessed window chhajja cast shadow + crisp cream window casing
        g.fillStyle = 'rgba(0,0,0,.32)'; g.fillRect(x0 - 12, wy - 12, ww + 24, 14);
        g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x0 - 8, wy - 6, ww + 16, wh + 14);
        g.fillStyle = '#f6f2ea'; g.fillRect(x0 - 6, wy - 6, ww + 12, wh + 12);
        // Deep reflective glass interior with subtle sheer curtain drape
        const glass = g.createLinearGradient(0, wy, 0, wy + wh); glass.addColorStop(0, '#5a768e'); glass.addColorStop(.55, '#2b3a48'); glass.addColorStop(1, '#1a232c');
        g.fillStyle = glass; g.fillRect(x0, wy, ww, wh);
        if (r() < .6){ g.fillStyle = 'rgba(245,236,220,0.18)'; g.fillRect(x0, wy, ww * .34, wh); g.fillRect(x0 + ww * .72, wy, ww * .28, wh); }
        // Diagonal sky sheen reflection across glass panes
        g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(x0, wy + wh); g.lineTo(x0 + 56, wy); g.lineTo(x0 + 84, wy); g.lineTo(x0 + 28, wy + wh); g.fill();
        // Multi-pane mullions (vertical + horizontal transom bar)
        g.fillStyle = '#e4e0d8'; g.fillRect(x0 + ww / 2 - 3, wy, 6, wh); g.fillRect(x0, wy + wh * .32, ww, 4);
        // Traditional Indian iron security grille
        if (r() < .55){ g.strokeStyle = 'rgba(32,34,38,.58)'; g.lineWidth = 2.5; for (let gx = x0 + 16; gx < x0 + ww; gx += 18){ g.beginPath(); g.moveTo(gx, wy); g.lineTo(gx, wy + wh); g.stroke(); } }
        // Realistic AC outdoor compressor unit with circular fan grille
        if (r() < .38){
          const ax = x0 + ww + 8, ay = wy + 50;
          g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(ax + 3, ay + 4, 44, 34);
          g.fillStyle = '#eceef0'; g.fillRect(ax, ay, 44, 32);
          g.fillStyle = '#3a4046'; g.beginPath(); g.arc(ax + 16, ay + 16, 11, 0, 7); g.fill();
          g.fillStyle = '#9aa0a6'; for (let i = 0; i < 5; i++) g.fillRect(ax + 30, ay + 6 + i * 5, 10, 2);
        }
        if (balcony){
          g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x0 - 20, wy + wh + 4, ww + 40, 18);
          g.fillStyle = shadeHex(base, -.24); g.fillRect(x0 - 20, wy + wh - 10, ww + 40, 18);
          g.strokeStyle = '#26282c'; g.lineWidth = 2.8; for (let bx = x0 - 16; bx < x0 + ww + 20; bx += 14){ g.beginPath(); g.moveTo(bx, wy + wh - 42); g.lineTo(bx, wy + wh - 10); g.stroke(); }
          g.fillStyle = '#26282c'; g.fillRect(x0 - 20, wy + wh - 46, ww + 40, 6);
        }
        if (r() < .52){ lg.fillStyle = r() < .6 ? '#ffd28a' : '#dff4ff'; lg.fillRect(x0, wy, ww, wh); lg.fillStyle = 'rgba(0,0,0,.4)'; lg.fillRect(x0 + ww / 2 - 3, wy, 6, wh); lg.fillRect(x0, wy + wh * .32, ww, 4); }
      }
    }
  });
  const t = tex(c, true), e = tex(lit, true);
  return new THREE.MeshStandardMaterial({ map: t, emissiveMap: e, emissive: 0xffffff, emissiveIntensity: 0, roughness: .90 });
}
function shadeHex(h, a){ const c = new THREE.Color(h); const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, hsl.s, clamp(hsl.l + a * .5, 0, 1)); return '#' + c.getHexString(); }

// shop ground floor (crisper Indian rolling shutters + warm display shopfronts)
const shopLit = cnv(256, 192, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 192); });
const shopC = cnv(256, 192, (g, w, h) => {
  const lg = shopLit.getContext('2d');
  g.fillStyle = '#d6cdc0'; g.fillRect(0, 0, w, h); noise(g, w, h, 2800, .07);
  // Left bay: corrugated steel rolling shutter with bottom lock bar
  g.fillStyle = '#8b9299'; g.fillRect(10, 48, 112, 144);
  for (let y = 50; y < 192; y += 7){ g.fillStyle = 'rgba(0,0,0,.24)'; g.fillRect(10, y, 112, 2); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(10, y + 2, 112, 1); }
  g.fillStyle = '#37474f'; g.fillRect(10, 178, 112, 14);
  // Right bay: warm open Indian dukaan with colorful stock shelves & wooden counter
  g.fillStyle = '#3a281a'; g.fillRect(134, 48, 112, 144);
  const cols = ['#e53935', '#fdd835', '#43a047', '#1e88e5', '#fb8c00', '#8e24aa'];
  for (let s = 0; s < 3; s++) for (let i = 0; i < 9; i++){ g.fillStyle = cols[(i + s * 2) % 6]; g.fillRect(140 + i * 11, 66 + s * 32, 9, 20); }
  g.fillStyle = '#6d4c2f'; g.fillRect(134, 162, 112, 30);
  g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(134, 48, 112, 114); // glass showcase sheen
  lg.fillStyle = '#ffe0a0'; lg.fillRect(134, 48, 112, 114);
  g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, 40, w, 10);
});
const shopMat = new THREE.MeshStandardMaterial({ map: tex(shopC, true), emissiveMap: tex(shopLit, true), emissive: 0xffffff, emissiveIntensity: 0, roughness: .88 });

// glass towers (Vijay Nagar modern architectural curtain wall)
const glassLit = cnv(256, 256, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); });
const glassC = cnv(256, 256, (g, w, h) => {
  const lg = glassLit.getContext('2d');
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#6290b4'); gr.addColorStop(.5, '#3b6282'); gr.addColorStop(1, '#233d56'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(0, h); g.lineTo(w * .45, 0); g.lineTo(w * .68, 0); g.lineTo(w * .23, h); g.fill();
  g.fillStyle = '#cfd8dc'; for (let x = 0; x <= w; x += 64) g.fillRect(x - 2, 0, 4, h); for (let y = 0; y <= h; y += 128) g.fillRect(0, y - 4, w, 10);
  g.fillStyle = 'rgba(0,0,0,.22)'; for (let y = 0; y <= h; y += 128) g.fillRect(0, y + 6, w, 12); // spandrel band
  for (let x = 0; x < 4; x++) for (let y = 0; y < 2; y++) if (Math.random() < .58){ lg.fillStyle = Math.random() < .5 ? '#cfe8ff' : '#ffe6b0'; lg.fillRect(x * 64 + 6, y * 128 + 18, 52, 98); }
});
const glassMat = new THREE.MeshStandardMaterial({ map: tex(glassC, true), emissiveMap: tex(glassLit, true), emissive: 0xffffff, emissiveIntensity: 0, roughness: .20, metalness: .62 });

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
  rwStone: new THREE.MeshStandardMaterial({ map: rwStoneT, roughness: .88 }),
  rwWood: new THREE.MeshStandardMaterial({ map: rwWoodT, roughness: .82 }),
  rwGate: new THREE.MeshStandardMaterial({ map: rwGateT, roughness: .82 }),
  temple: new THREE.MeshStandardMaterial({ map: templeT, roughness: .78 }),
  saffron: new THREE.MeshStandardMaterial({ color: 0xff7a00, roughness: .65, side: THREE.DoubleSide }),
  white: new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: .78 }),
  marble: new THREE.MeshStandardMaterial({ color: 0xf6f1e7, roughness: .35, metalness: .08 }),
  sandstone: new THREE.MeshStandardMaterial({ color: 0xd9b382, roughness: .85 }),
  terracotta: new THREE.MeshStandardMaterial({ color: 0xc96b43, roughness: .82 }),
  darkWood: new THREE.MeshStandardMaterial({ color: 0x4c2e19, roughness: .78 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xf2b729, roughness: .28, metalness: .88 }),
  mallGlass: new THREE.MeshStandardMaterial({ color: 0x5488b0, roughness: .14, metalness: .72 }),
  bronze: new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: .40, metalness: .68 }),
  water: new THREE.MeshStandardMaterial({ color: 0x3a7fa8, roughness: .12, metalness: .25 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x26282c, roughness: .78 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x9aa4ae, roughness: .38, metalness: .72 }),
};
const c21T = tex(cnv(512, 128, g => {
  g.fillStyle = '#0d1b2a'; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = '#ffd54f'; g.lineWidth = 8; g.strokeRect(4, 4, 504, 120);
  txt(g, 'C21  MALL', 256, 56, 68, '#ffca28', 460);
  txt(g, 'CENTURY 21 • MALHAR MEGA MALL • INDORE', 256, 102, 18, '#e0f2fe', 460, '700 ');
}), false);
const arch56T = tex(cnv(512, 128, g => {
  g.fillStyle = '#7f1d1d'; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = '#fbbf24'; g.lineWidth = 8; g.strokeRect(4, 4, 504, 120);
  txt(g, '★ 56 DUKAN ★', 256, 56, 62, '#fde047', 460);
  txt(g, 'CHHAPPAN DUKAN • INDORE SMART FOOD STREET', 256, 102, 17, '#ffffff', 460, '700 ');
}), false);
M.c21Sign = new THREE.MeshStandardMaterial({ map: c21T, emissiveMap: c21T, emissive: 0xffffff, emissiveIntensity: .35, roughness: .45 });
M.arch56Sign = new THREE.MeshStandardMaterial({ map: arch56T, emissiveMap: arch56T, emissive: 0xffffff, emissiveIntensity: .35, roughness: .45 });
PALS.forEach((p, i) => M['f' + i] = facade(p, 100 + i));
M.stripe0 = stripeMats[0]; M.stripe1 = stripeMats[1]; M.stripe2 = stripeMats[2]; M.stripe3 = stripeMats[3];
const NIGHT_MATS = [shopMat, glassMat, signMat, bbMat, M.c21Sign, M.arch56Sign, ...PALS.map((p, i) => M['f' + i])];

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
const _pb = [];
function pointBlocked(x, z){ const l = queryBoxes(x, z, 0.1, _pb); for (let i = 0; i < l.length; i++){ const b = l[i]; if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) return true; } return false; }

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
const GM_N = 400, GM_S = 2, GROUND_MASK = new Uint8Array(GM_N * GM_N);
let GROUND_READY = false;
function buildGroundMask(){
  for (let iz = 0; iz < GM_N; iz++){
    const z = -400 + (iz + .5) * GM_S;
    for (let ix = 0; ix < GM_N; ix++){
      const x = -400 + (ix + .5) * GM_S;
      const rd = minRoadDist(x, z);
      let v = rd <= RH + .8 ? 1 : 0;
      if (!v && minRiverDist(x, z) < 9.2) v |= 2;
      GROUND_MASK[iz * GM_N + ix] = v;
    }
  }
  GROUND_READY = true;
}
function _gmAt(x, z){
  const ix = clamp(((x + 400) / GM_S) | 0, 0, GM_N - 1), iz = clamp(((z + 400) / GM_S) | 0, 0, GM_N - 1);
  return GROUND_MASK[iz * GM_N + ix];
}
const inBlock = (x, z) => GROUND_READY ? !(_gmAt(x, z) & 1) : (minRoadDist(x, z) > RH + .8);
const groundAt = (x, z) => {
  if (!GROUND_READY) return minRoadDist(x, z) > RH + .8 ? 0.15 : 0;
  const v = _gmAt(x, z);
  return (v & 2) ? -0.18 : (v & 1) ? 0 : 0.15;
};
const inWater = (x, z) => GROUND_READY ? !!(_gmAt(x, z) & 2) : (minRoadDist(x, z) > RH + .8 && minRiverDist(x, z) < 9.2);
const PH_GRID = new Map();
function buildPotholeGrid(){
  PH_GRID.clear();
  for (const p of POTHOLES){
    const cx = Math.floor(p.x / CELL), cz = Math.floor(p.z / CELL);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++){
      const k = (cx + dx) * 1000 + (cz + dz);
      if (!PH_GRID.has(k)) PH_GRID.set(k, []);
      PH_GRID.get(k).push(p);
    }
  }
}
function queryPotholes(x, z){ return PH_GRID.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)); }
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
const lampsPos = [], treesPos = [], tanksPos = [], glowSpots = [], stringLights = [], POTHOLES = [];

function building(x0, z0, x1, z1, h, front, style){
  addBoxCol(x0, z0, x1, z1).h = h + 1;
  const uoff = Math.floor(R() * 4) * .5, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const bw = x1 - x0, bd = z1 - z0;
  if (style === 'glass'){
    const podH = Math.min(5.2, h * .2);
    gb('dark').box(x0 - .2, 0, z0 - .2, x1 + .2, podH, z1 + .2, 4, 4, 'nsewt');
    const shaftTop = h > 26 ? h * .82 : h;
    gb('glass').box(x0, podH, z0, x1, shaftTop, z1, 6, 8, 'nsew', uoff);
    const st = gb('steelp');
    for (const [fx, fz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) st.box(fx - .35, 0, fz - .35, fx + .35, shaftTop + .8, fz + .35, 1, 1, 'nsewt');
    st.box(x0 - .25, shaftTop - .35, z0 - .25, x1 + .25, shaftTop + .25, z1 + .25, 1, 1, 'nsewt');
    if (h > 26){
      const ins = Math.min(2.2, Math.min(bw, bd) * .16);
      gb('glass').box(x0 + ins, shaftTop, z0 + ins, x1 - ins, h, z1 - ins, 6, 8, 'nsew', uoff);
      gb('roof').box(x0 + ins, h - .01, z0 + ins, x1 - ins, h + .2, z1 - ins, 10, 10, 't');
      st.box(x0 + ins - .2, h - .25, z0 + ins - .2, x1 - ins + .2, h + .35, z1 - ins + .2, 1, 1, 'nsewt');
      gb('roof').box(cx - 2.2, h, cz - 2.2, cx + 2.2, h + 2.6, cz + 2.2, 8, 8, 'nsewt');
      st.box(cx - .12, h + 2.6, cz - .12, cx + .12, h + 8.5, cz + .12, 1, 1, 'nsewt');
    } else {
      gb('roof').box(x0, h - .01, z0, x1, h + .1, z1, 10, 10, 't');
      gb('roof').box(x0 + 2, h, z0 + 2, x1 - 2, h + 2.0, z1 - 2, 10, 10, 'nsewt');
    }
    return;
  }
  const fk = 'f' + Math.floor(R() * PALS.length);
  if (h < 4.6){ gb('shop').box(x0, 0, z0, x1, h, z1, 6, 3.6, 'nsew', uoff); }
  else {
    gb('shop').box(x0, 0, z0, x1, 3.6, z1, 6, 3.6, 'nsew', uoff);
    gb(fk).box(x0 + .15, 3.6, z0 + .15, x1 - .15, h, z1 - .15, 8, 9, 'nsew', uoff);
    // 3D corner structural pilasters (gives architectural relief instead of flat box edges!)
    for (const [px, pz] of [[x0 + .18, z0 + .18], [x1 - .18, z0 + .18], [x0 + .18, z1 - .18], [x1 - .18, z1 - .18]]){
      gb('roof').box(px - .26, 3.6, pz - .26, px + .26, h + .2, pz + .26, 4, 4, 'nsew');
    }
    // 3D ground-floor shop chhajja / sunshade ledge + colorful striped shop awning on front face
    gb('roof').box(x0 - .35, 3.45, z0 - .35, x1 + .35, 3.72, z1 + .35, 6, 6, 'nsewt');
    if (R() < .68){
      const ak = 'stripe' + Math.floor(R() * 4), aw = Math.min((front === 'n' || front === 's' ? bw : bd) * .72, 8.5);
      if (front === 's') gb(ak).box(cx - aw / 2, 2.38, z1, cx + aw / 2, 2.60, z1 + 1.15, 1.5, 1, 'nsewt');
      if (front === 'n') gb(ak).box(cx - aw / 2, 2.38, z0 - 1.15, cx + aw / 2, 2.60, z0, 1.5, 1, 'nsewt');
      if (front === 'e') gb(ak).box(x1, 2.38, cz - aw / 2, x1 + 1.15, 2.60, cz + aw / 2, 1.5, 1, 'nsewt');
      if (front === 'w') gb(ak).box(x0 - 1.15, 2.38, cz - aw / 2, x0, 2.60, cz + aw / 2, 1.5, 1, 'nsewt');
    }
    // 3D protruding Indori balconies with concrete slab, low parapet, steel top rail & facade AC outdoor units!
    const balW = Math.min((front === 'n' || front === 's' ? bw : bd) * .56, 7.4);
    for (let fy = 6.6; fy < h - 1.5; fy += 3.2){
      if (front === 's'){
        gb('roof').box(cx - balW / 2, fy, z1 - .1, cx + balW / 2, fy + .22, z1 + .92, 4, 4, 'nsewt');
        gb(fk).box(cx - balW / 2, fy + .22, z1 + .78, cx + balW / 2, fy + .82, z1 + .92, 4, 4, 'nsewt');
        gb('dark').box(cx - balW / 2, fy + 1.08, z1 + .82, cx + balW / 2, fy + 1.15, z1 + .90, 2, 2, 'nsewt');
        if (R() < .5) gb('white').box(cx + balW / 2 + .35, fy + .6, z1 - .05, cx + balW / 2 + 1.1, fy + 1.15, z1 + .42, 2, 2, 'nsewt'); // 3D AC unit
      } else if (front === 'n'){
        gb('roof').box(cx - balW / 2, fy, z0 - .92, cx + balW / 2, fy + .22, z0 + .1, 4, 4, 'nsewt');
        gb(fk).box(cx - balW / 2, fy + .22, z0 - .92, cx + balW / 2, fy + .82, z0 - .78, 4, 4, 'nsewt');
        gb('dark').box(cx - balW / 2, fy + 1.08, z0 - .90, cx + balW / 2, fy + 1.15, z0 - .82, 2, 2, 'nsewt');
        if (R() < .5) gb('white').box(cx - balW / 2 - 1.1, fy + .6, z0 - .42, cx - balW / 2 - .35, fy + 1.15, z0 + .05, 2, 2, 'nsewt');
      } else if (front === 'e'){
        gb('roof').box(x1 - .1, fy, cz - balW / 2, x1 + .92, fy + .22, cz + balW / 2, 4, 4, 'nsewt');
        gb(fk).box(x1 + .78, fy + .22, cz - balW / 2, x1 + .92, fy + .82, cz + balW / 2, 4, 4, 'nsewt');
        gb('dark').box(x1 + .82, fy + 1.08, cz - balW / 2, x1 + .90, fy + 1.15, cz + balW / 2, 2, 2, 'nsewt');
      } else {
        gb('roof').box(x0 - .92, fy, cz - balW / 2, x0 + .1, fy + .22, cz + balW / 2, 4, 4, 'nsewt');
        gb(fk).box(x0 - .92, fy + .22, cz - balW / 2, x0 - .78, fy + .82, cz + balW / 2, 4, 4, 'nsewt');
        gb('dark').box(x0 - .90, fy + 1.08, cz - balW / 2, x0 - .82, fy + 1.15, cz + balW / 2, 2, 2, 'nsewt');
      }
    }
  }
  // Roof slab + overhanging cornice + parapet walls
  gb('roof').box(x0 - .28, h - .05, z0 - .28, x1 + .28, h + .24, z1 + .28, 10, 10, 'nsewt');
  gb(fk).box(x0, h + .2, z0, x1, h + 1.05, z0 + .28, 8, 9, 'nsewt'); gb(fk).box(x0, h + .2, z1 - .28, x1, h + 1.05, z1, 8, 9, 'nsewt');
  gb(fk).box(x0, h + .2, z0, x0 + .28, h + 1.05, z1, 8, 9, 'nsewt'); gb(fk).box(x1 - .28, h + .2, z0, x1, h + 1.05, z1, 8, 9, 'nsewt');
  // 3D rooftop stair-headroom (mumty) on most buildings for authentic Indian skyline
  if (h > 6 && R() < .65){
    const mx = cx + rr(-bw * .2, bw * .2), mz = cz + rr(-bd * .2, bd * .2);
    gb(fk).box(mx - 1.6, h + .2, mz - 1.8, mx + 1.6, h + 2.7, mz + 1.8, 6, 6, 'nsewt');
    gb('roof').box(mx - 1.9, h + 2.7, mz - 2.1, mx + 1.9, h + 2.98, mz + 2.1, 6, 6, 'nsewt');
  }
  const si = Math.floor(R() * 24), uv = signUV(si), o = .14;
  const w = (front === 'n' || front === 's') ? bw : bd;
  const sw = Math.min(w - 1, 7), y0 = 2.65, y1 = 3.48;
  if (front === 'n'){ gb('sign').vquad(cx + sw / 2, z0 - o, cx - sw / 2, z0 - o, y0, y1, uv); }
  if (front === 's'){ gb('sign').vquad(cx - sw / 2, z1 + o, cx + sw / 2, z1 + o, y0, y1, uv); }
  if (front === 'e'){ gb('sign').vquad(x1 + o, cz + sw / 2, x1 + o, cz - sw / 2, y0, y1, uv); }
  if (front === 'w'){ gb('sign').vquad(x0 - o, cz - sw / 2, x0 - o, cz + sw / 2, y0, y1, uv); }
  if (R() < .62) tanksPos.push([lerp(x0 + 1.5, x1 - 1.5, R()), h + .4, lerp(z0 + 1.5, z1 - 1.5, R())]);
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
  buildGroundMask();
  // base urban ground (paver) + outer Malwa plateau grass
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(880, 880), M.paver); ground.rotation.x = -Math.PI / 2; ground.position.y = -.04; ground.receiveShadow = true; scene.add(ground);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshStandardMaterial({ color: 0x6f7f45, roughness: 1 })); outer.rotation.x = -Math.PI / 2; outer.position.y = -.35; scene.add(outer);
  // Kanh River water ribbon + stone embankment curbs (bridges cross over it!)
  const rv = gb('water'), emb = gb('sandstone');
  for (let i = 0; i < KANH_RIVER.length - 1; i++){
    const [ax, az] = KANH_RIVER[i], [bx, bz] = KANH_RIVER[i + 1];
    roadQuad(rv, ax, az, bx, bz, 9.5, -.02, 14);
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
    for (let s = 0; s < L - 6; s += 8){
      const px = ax + ux * (s + 4), pz = az + uz * (s + 4);
      if (minRoadDist(px, pz) < RH + 3) continue;
      for (const side of [-1, 1]){
        const ex = px + nx * side * 9.8, ez = pz + nz * side * 9.8;
        emb.box(ex - .55, -.04, ez - .55, ex + .55, .36, ez + .55, 2, 1, 'nsewt');
      }
    }
  }
  // Road ribbons (asphalt) + center markings + Kanh River bridges + lamps + AB Road BRTS median
  const asp = gb('asphalt'), mk = gb('mark'), med = gb('median'), brg = gb('roof');
  for (const [ai, bi, kind] of EDGES){
    const [ax, az] = NODES[ai], [bx, bz] = NODES[bi];
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
    const hw = (kind === 'ab' || kind === 'ring') ? 9.5 : 8;
    roadQuad(asp, ax - ux * 4, az - uz * 4, bx + ux * 4, bz + uz * 4, hw, .02, 10);
    // Bridge parapets & guardrails wherever a road crosses the Kanh River
    for (let s = 6; s < L - 6; s += 4.5){
      const px = ax + ux * s, pz = az + uz * s;
      if (minRiverDist(px, pz) < 12.2){
        for (const side of [-1, 1]){
          const bx1 = px + nx * side * (hw + .45), bz1 = pz + nz * side * (hw + .45);
          brg.box(bx1 - .4, .02, bz1 - .4, bx1 + .4, .95, bz1 + .4, 2, 1, 'nsewt');
          emb.box(bx1 - .52, .95, bz1 - .52, bx1 + .52, 1.18, bz1 + .52, 2, 1, 'nsewt');
          addBoxCol(bx1 - .5, bz1 - .5, bx1 + .5, bz1 + .5).h = 1.2;
        }
      }
    }
    // dashed lane line (or BRTS median on AB Road)
    for (let s = 12; s < L - 12; s += 7){
      const s2 = Math.min(s + 3.4, L - 12);
      if (kind === 'ab'){
        roadQuad(med, ax + ux * s, az + uz * s, ax + ux * s2, az + uz * s2, .45, .07, 2);
      } else {
        roadQuad(mk, ax + ux * s, az + uz * s, ax + ux * s2, az + uz * s2, .14, .05, 4);
      }
    }
    // street lamps & avenue trees along both sides
    for (let s = 18; s < L - 18; s += 30){
      const px = ax + ux * s, pz = az + uz * s;
      for (const side of [-1, 1]){
        const lx = px + nx * side * (hw + 1.1), lz = pz + nz * side * (hw + 1.1);
        if (minRoadDist(lx, lz) > RH + .4 && minRiverDist(lx, lz) > 10.5) lampsPos.push([lx, lz, -nx * side, -nz * side]);
      }
      if (kind === 'ring' || kind === 'ab'){
        const tx = px + nx * (hw + 3.8), tz = pz + nz * (hw + 3.8);
        if (minRoadDist(tx, tz) > RH + 2.5 && minRiverDist(tx, tz) > 11) treesPos.push([tx, tz, rr(.9, 1.25)]);
      }
    }
    // Realistic Indian road potholes scattered along lanes (more on older inner roads, fewer on Super Corridor/BRTS)
    const phStep = kind === 'st' || kind === 'mg' ? 38 : kind === 'food' ? 46 : 72;
    for (let s = 22; s < L - 22; s += phStep){
      if (R() < (kind === 'ab' ? .42 : .68)){
        const lat = rr(-hw * .68, hw * .68), jS = s + rr(-8, 8);
        const px = ax + ux * jS + nx * lat, pz = az + uz * jS + nz * lat;
        if (minRiverDist(px, pz) > 14) POTHOLES.push({ x: px, z: pz, r: rr(.75, 1.45), rot: R() * 6.28 });
      }
    }
  }
  buildPotholeGrid();
  // Roundabout / intersection asphalt caps at all 31 Chaurahas (single InstancedMesh!)
  {
    const capGeo = new THREE.CircleGeometry(10.5, 16); capGeo.rotateX(-Math.PI / 2);
    const caps = new THREE.InstancedMesh(capGeo, M.asphalt, NODES.length);
    const cd = new THREE.Object3D();
    NODES.forEach(([nx, nz], i) => { cd.position.set(nx, .025, nz); cd.updateMatrix(); caps.setMatrixAt(i, cd.matrix); });
    caps.receiveShadow = true; caps.frustumCulled = false; scene.add(caps);
  }
  // Iconic Indore Landmarks at their REAL geographic positions!
  buildRajwada(-105, 14);
  buildPark(188, -285, 42);           // Meghdoot Garden (NE, right beside Vijay Nagar!)
  buildLalBagh(-240, 175, 28);        // Lal Bagh Palace & Gardens (SW!)
  buildKhajranaTemple(335, -20);      // Khajrana Ganesh Mandir (East!)
  buildAnnapurnaTemple(-215, 265);    // Annapurna Mandir with 4 Elephants & Gopuram (SW!)
  buildTowers(278, -295);             // Vijay Nagar Glass Skyline (NE!)
  buildMall(228, -172);               // C21 / Malhar Mega Mall (AB Road!)
  buildAirport(-345, -275);           // Devi Ahilya Bai Holkar Airport (NW!)
  // 56 Dukan food street stalls + iconic welcome arch (New Palasia, between nodes 13 & 14)
  build56Arch(lerp(NODES[13][0], NODES[14][0], .12), lerp(NODES[13][1], NODES[14][1], .12), Math.atan2(NODES[14][0] - NODES[13][0], NODES[14][1] - NODES[13][1]));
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
      if (x0 < -280 && z0 < -200) continue;
      if (Math.hypot(x0 - 188, z0 + 285) < 52 || Math.hypot(x0 + 240, z0 - 175) < 38) continue;
      const isVN = x0 > 180 && z0 < -140;
      const isOld = x0 > -210 && x0 < -40 && z0 > -80 && z0 < 100;
      const h = isVN ? rr(22, 48) : isOld ? rr(5, 13) : rr(8, 20);
      const face = pick(['n', 's', 'e', 'w'], R);
      building(x0, z0, x1, z1, h, face, isVN && R() < .55 ? 'glass' : null);
    }
  }
  // Billboards at major Chaurahas (keep streetlights clear of billboard faces!)
  const bbs = [[-95, -35, 0], [80, -35, 1], [235, -245, 2], [-10, 235, 3], [275, -35, 2]];
  bbs.forEach(([x, z, k]) => {
    const u0 = (k % 2) * .5, v1 = 1 - Math.floor(k / 2) * .5;
    gb('sign2').vquad(x, z - 4.3, x + 10, z - 4.3, 6, 11, [u0, v1 - .5, u0 + .5, v1]);
    gb('steelp').box(x + 2, 0, z - 4.1, x + 2.3, 6, z - 3.8, 1, 1, 'nsew'); gb('steelp').box(x + 7.7, 0, z - 4.1, x + 8, 6, z - 3.8, 1, 1, 'nsew');
  });
  for (let i = lampsPos.length - 1; i >= 0; i--){
    const [lx, lz] = lampsPos[i];
    if (bbs.some(([bx, bz]) => lx > bx - 2.2 && lx < bx + 12.2 && lz > bz - 7.5 && lz < bz - 1.2)) lampsPos.splice(i, 1);
  }
  M.sign2 = M.bb;
  // Boundary trees around the edge of Indore
  for (let s = -400; s <= 400; s += 16){ for (const e of [-404, 404]){ treesPos.push([e + rr(-3, 3), s, rr(1.1, 1.6)]); treesPos.push([s, e + rr(-3, 3), rr(1.1, 1.6)]); } }
  // Build merged city & landmark meshes
  for (const k in GBS){ const mat = M[k]; if (!mat){ console.warn('no mat', k); continue; } const mesh = new THREE.Mesh(GBS[k].build(), mat); mesh.castShadow = !['mark', 'asphalt', 'water', 'sign', 'sign2', 'paver', 'plaza', 'grass'].includes(k); mesh.receiveShadow = true; scene.add(mesh); }
  flushLandmarks();
  buildInstancedProps();
}

// ============================== 3D ARCHITECTURAL LANDMARK HELPERS ==============================
const LM_BATCH = new Map();
function addMesh(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, cast = true){
  if (!cast){
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    m.castShadow = false; m.receiveShadow = true; scene.add(m); return m;
  }
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const mat4 = new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(1, 1, 1));
  g.applyMatrix4(mat4);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!LM_BATCH.has(mat)) LM_BATCH.set(mat, []);
  LM_BATCH.get(mat).push(g);
  geo.dispose();
  return null;
}
function flushLandmarks(){
  for (const [mat, list] of LM_BATCH){
    let total = 0; for (const g of list) total += g.attributes.position.count;
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
    let o = 0;
    for (const g of list){
      const n = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
      o += n; g.dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
  }
  LM_BATCH.clear();
}
// Traditional Indian fluted/onion dome + golden kalasha finial via LatheGeometry
function onionDomeGeo(r, h, segs = 16){
  const pts = [
    new THREE.Vector2(r * .88, 0), new THREE.Vector2(r * 1.02, h * .24),
    new THREE.Vector2(r * .98, h * .48), new THREE.Vector2(r * .74, h * .72),
    new THREE.Vector2(r * .36, h * .88), new THREE.Vector2(r * .10, h * .96),
    new THREE.Vector2(0, h)
  ];
  return new THREE.LatheGeometry(pts, segs);
}
// Ornate 8-pillared Rajasthani/Maratha Chhatri cupola
function addChhatri(x, y, z, r, h, matBase, matDome){
  addMesh(new THREE.CylinderGeometry(r * 1.08, r * 1.15, .45, 8), matBase, x, y + .22, z);
  for (let i = 0; i < 8; i++){
    const a = i * (Math.PI / 4);
    addMesh(new THREE.CylinderGeometry(.11, .14, h * .55, 6), matBase, x + Math.cos(a) * r * .82, y + .45 + h * .275, z + Math.sin(a) * r * .82);
  }
  const ey = y + .45 + h * .55;
  addMesh(new THREE.CylinderGeometry(r * 1.24, r * 1.02, .32, 8), matBase, x, ey + .16, z); // overhanging chhajja eave
  addMesh(onionDomeGeo(r * .96, h * .62, 16), matDome, x, ey + .30, z);
  addMesh(new THREE.SphereGeometry(r * .14, 8, 6), M.gold, x, ey + .30 + h * .62 + r * .08, z);
  addMesh(new THREE.ConeGeometry(r * .08, r * .35, 6), M.gold, x, ey + .30 + h * .62 + r * .30, z);
}
// Curved parabolic Nagara Shikhara spire (authentic Hindu temple curve!)
function shikharaGeo(r, h, segs = 12){
  const pts = [];
  for (let i = 0; i <= 14; i++){
    const t = i / 14;
    const rad = r * Math.pow(1 - t * .86, 0.72) * (1 + Math.sin(t * Math.PI * 10) * .035);
    pts.push(new THREE.Vector2(Math.max(.12, rad), t * h));
  }
  pts.push(new THREE.Vector2(0, h));
  return new THREE.LatheGeometry(pts, segs);
}

const RAJ = { top: 30, cx: -105, cz: 14 };
const FLAGS = [];

// ============================== 1. RAJWADA PALACE (7-STORY HOLKAR MASTERPIECE) ==============================
function buildRajwada(cx, cz){
  RAJ.cx = cx; RAJ.cz = cz;
  gb('plaza').flat(cx - 38, cz - 26, cx + 38, cz + 26, .16, 4);
  addBoxCol(cx - 19, cz + 4, cx + 19, cz + 18).h = 34;
  addBoxCol(cx - 33, cz + 5, cx - 19, cz + 18).h = 16;
  addBoxCol(cx + 19, cz + 5, cx + 33, cz + 18).h = 16;
  addBoxCol(cx - 6.5, cz + 2.2, cx + 6.5, cz + 4.2).h = 14;
  const st = gb('rwStone'), wd = gb('rwWood'), rf = gb('roof'), dk = gb('darkWood');
  // 3 Lower Stone Stories (central block + flanking wings) with horizontal chhajjas & carved pilasters
  st.box(cx - 19, .15, cz + 4, cx + 19, 9.8, cz + 18, 4.3, 9.6, 'nsew');
  st.box(cx - 32, .15, cz + 6, cx - 19, 8.6, cz + 18, 4.3, 9.6, 'nsew');
  st.box(cx + 19, .15, cz + 6, cx + 32, 8.6, cz + 18, 4.3, 9.6, 'nsew');
  rf.box(cx - 32.4, 8.6, cz + 5.6, cx - 19, 9.0, cz + 18.2, 10, 10, 'nsewt');
  rf.box(cx + 19, 8.6, cz + 5.6, cx + 32.4, 9.0, cz + 18.2, 10, 10, 'nsewt');
  // Horizontal carved stone stringcourses & overhanging chhajjas across lower facade
  for (const sy of [3.5, 6.7, 9.6]){
    gb('sandstone').box(cx - 19.4, sy, cz + 3.4, cx + 19.4, sy + .35, cz + 4.2, 4, 1, 'nsewt');
  }
  // 3D Stone pilasters framing the front facade arches
  for (const px of [-17.5, -12.5, -7.2, 7.2, 12.5, 17.5]){
    gb('sandstone').box(cx + px - .42, .15, cz + 3.65, cx + px + .42, 9.8, cz + 4.2, 2, 4, 'nsewt');
  }
  // Grand Central Wooden Darwaza (Entrance Gatehouse) with projecting arch surround & crowning Bangla Chhatri
  gb('rwGate').box(cx - 6.2, .15, cz + 2.4, cx + 6.2, 11.6, cz + 4.1, 12.4, 11.45, 'nsew');
  gb('sandstone').box(cx - 6.6, 11.6, cz + 2.0, cx + 6.6, 12.15, cz + 4.3, 6, 1, 'nsewt');
  // Flanking gate pilasters + twin projecting upper gate jharokhas
  for (const sx of [-1, 1]){
    gb('sandstone').box(cx + sx * 6.0 - .45, .15, cz + 2.0, cx + sx * 6.0 + .45, 12.0, cz + 2.6, 2, 4, 'nsewt');
    dk.box(cx + sx * 4.4 - 1.2, 6.2, cz + 1.5, cx + sx * 4.4 + 1.2, 9.4, cz + 2.5, 2, 2, 'nsewt');
    gb('sandstone').box(cx + sx * 4.4 - 1.4, 9.4, cz + 1.2, cx + sx * 4.4 + 1.4, 9.75, cz + 2.6, 2, 1, 'nsewt');
  }
  // Flanking octagonal corner bastions (Burj) with ornate 8-pillared Chhatris on top!
  for (const sx of [-1, 1]){
    const bx = cx + sx * 32, bz = cz + 7.2;
    addMesh(new THREE.CylinderGeometry(3.2, 3.6, 11.0, 8), M.sandstone, bx, 5.65, bz);
    addMesh(new THREE.CylinderGeometry(3.65, 3.3, .55, 8), M.sandstone, bx, 11.3, bz);
    addChhatri(bx, 11.55, bz, 2.7, 5.2, M.sandstone, M.marble);
    // Wing rooftop chhatris
    addChhatri(cx + sx * 24.5, 9.0, cz + 11.5, 2.2, 4.4, M.sandstone, M.marble);
  }
  // 4 Upper Wooden Stories (Stories 4-7) stepping gracefully inward with 3D Jharokha balconies & overhanging eaves
  let y = 9.8;
  for (let k = 0; k < 4; k++){
    const hw = 18.2 - k * 2.1, zf = cz + 4.4 + k * .65, zb = cz + 17.5 - k * .55, fh = 3.65;
    wd.box(cx - hw, y, zf, cx + hw, y + fh, zb, 4, fh, 'nsew');
    // Sloped overhanging wooden chhajja eave + decorative parapet rail
    dk.box(cx - hw - .75, y + fh - .05, zf - .85, cx + hw + .75, y + fh + .30, zb + .45, 6, 1, 'nsewt');
    // 3D Projecting carved Jharokha bay balconies along each wooden floor!
    const nJ = k < 2 ? 3 : 1;
    for (let j = 0; j < nJ; j++){
      const jx = nJ === 1 ? cx : cx + (j - 1) * (hw * .62);
      dk.box(jx - 1.5, y + .25, zf - 1.05, jx + 1.5, y + 2.65, zf + .05, 2, 2, 'nsewt');
      gb('sandstone').box(jx - 1.75, y + 2.65, zf - 1.25, jx + 1.75, y + 2.95, zf + .1, 2, 1, 'nsewt');
    }
    y += fh + .30;
  }
  // Crowning 7th-story central Holkar pavilion + golden chhatri dome + Maratha saffron flag!
  wd.box(cx - 7.5, y, cz + 7.2, cx + 7.5, y + 3.4, cz + 14.8, 4, 3.4, 'nsew');
  dk.box(cx - 8.2, y + 3.4, cz + 6.6, cx + 8.2, y + 3.8, cz + 15.4, 6, 1, 'nsewt');
  y += 3.8;
  RAJ.top = y;
  addChhatri(cx, y, cz + 11.0, 2.8, 5.4, M.sandstone, M.marble);
  addChhatri(cx - 6.2, y, cz + 11.0, 1.5, 3.2, M.sandstone, M.marble);
  addChhatri(cx + 6.2, y, cz + 11.0, 1.5, 3.2, M.sandstone, M.marble);
  // Saffron flag fluttering above the central Rajwada spire
  addMesh(new THREE.CylinderGeometry(.07, .07, 5.2, 6), M.steel, cx, y + 8.2, cz + 11.0, 0, 0, 0, false);
  const fl = addMesh(new THREE.PlaneGeometry(3.0, 1.8), M.saffron, cx + 1.5, y + 9.9, cz + 11.0, 0, 0, 0, false);
  FLAGS.push(fl);
  // Front Royal Gardens + Circular Tiered Marble Fountain + Devi Ahilya Bai Holkar Statue!
  gb('grass').box(cx - 32, .15, cz - 9, cx - 10, .35, cz + 1, 4, 1, 'nsewt');
  gb('grass').box(cx + 10, .15, cz - 9, cx + 32, .35, cz + 1, 4, 1, 'nsewt');
  // Tiered Royal Fountain in front of gate + sparkling water jet column!
  addMesh(new THREE.CylinderGeometry(4.4, 4.7, .65, 20), M.marble, cx, .48, cz - 3.6);
  addMesh(new THREE.CircleGeometry(4.0, 20), M.water, cx, .82, cz - 3.6, -Math.PI / 2, 0, 0, false);
  addMesh(new THREE.CylinderGeometry(.45, .65, 2.2, 12), M.marble, cx, 1.5, cz - 3.6);
  addMesh(new THREE.CylinderGeometry(1.7, .7, .45, 16), M.marble, cx, 2.4, cz - 3.6);
  addMesh(new THREE.CylinderGeometry(.12, .24, 1.9, 10), M.water, cx, 3.5, cz - 3.6, 0, 0, 0, false);
  addMesh(new THREE.TorusGeometry(.95, .10, 6, 16), M.water, cx, 2.75, cz - 3.6, Math.PI / 2, 0, 0, false);
  // Warm heritage floodlight glow pools along Rajwada facade
  for (const gx of [-22, -10, 0, 10, 22]) glowSpots.push([cx + gx, cz + 1.5, 8.5, 0xffc46b]);
  // Devi Ahilya Bai Holkar Statue on stepped octagonal marble pedestal + decorative perimeter bollards
  addBoxCol(cx - 2.4, cz - 14.8, cx + 2.4, cz - 10.0);
  const sz = cz - 12.4;
  addMesh(new THREE.CylinderGeometry(2.8, 3.2, .55, 8), M.sandstone, cx, .42, sz);
  addMesh(new THREE.CylinderGeometry(2.1, 2.4, .65, 8), M.marble, cx, 1.0, sz);
  addMesh(new THREE.CylinderGeometry(1.4, 1.6, 2.2, 8), M.marble, cx, 2.4, sz);
  addMesh(new THREE.CylinderGeometry(1.65, 1.45, .30, 8), M.sandstone, cx, 3.65, sz);
  for (let i = 0; i < 8; i++){
    const a = i * (Math.PI / 4) + .39;
    addMesh(new THREE.CylinderGeometry(.10, .14, .88, 6), M.sandstone, cx + Math.cos(a) * 3.35, .60, sz + Math.sin(a) * 3.35);
  }
  // Sculpted bronze statue silhouette (draped royal saree base, torso, head, crown/halo)
  addMesh(new THREE.CylinderGeometry(.48, .92, 1.35, 12), M.bronze, cx, 4.45, sz);
  addMesh(new THREE.CapsuleGeometry(.36, .65, 4, 10), M.bronze, cx, 5.45, sz);
  addMesh(new THREE.SphereGeometry(.28, 12, 10), M.bronze, cx, 6.12, sz);
  addMesh(new THREE.TorusGeometry(.38, .05, 6, 16), M.gold, cx, 6.15, sz - .12);
}

function buildPark(cx, cz, r){
  const g = new THREE.Mesh(new THREE.CircleGeometry(r, 24), M.grass); g.rotation.x = -Math.PI / 2; g.position.set(cx, .16, cz); g.receiveShadow = true; scene.add(g);
  const pond = new THREE.Mesh(new THREE.CircleGeometry(r * .3, 24), M.water); pond.rotation.x = -Math.PI / 2; pond.position.set(cx, .2, cz); scene.add(pond);
  for (let k = 0; k < 26; k++){ const a = R() * 6.28, d = rr(r * .38, r * .88); treesPos.push([cx + Math.cos(a) * d, cz + Math.sin(a) * d, rr(.9, 1.4)]); }
  MAPDRAW.areas.push([cx - r, cz - r, cx + r, cz + r, '#3f6a2a', r]);
}

// ============================== 2. LAL BAGH PALACE & GARDENS ==============================
function buildLalBagh(cx, cz, r){
  buildPark(cx, cz, r);
  // Neoclassical European Italianate Holkar Palace set inside Lal Bagh Gardens
  const pz = cz + 6;
  addBoxCol(cx - 17, pz - 7, cx + 17, pz + 7).h = 15;
  gb('sandstone').box(cx - 17, .16, pz - 6.5, cx + 17, 9.6, pz + 6.5, 6, 5, 'nsewt');
  gb('marble').box(cx - 17.4, 9.6, pz - 6.9, cx + 17.4, 10.2, pz + 6.9, 6, 1, 'nsewt');
  // Grand Corinthian-columned front portico + triangular classical pediment!
  gb('marble').box(cx - 7.5, .16, pz - 11.2, cx + 7.5, .9, pz - 6.4, 4, 1, 'nsewt');
  for (let i = -3; i <= 3; i++){
    if (i === 0) continue;
    addMesh(new THREE.CylinderGeometry(.32, .38, 8.6, 10), M.marble, cx + i * 2.1, 5.2, pz - 10.4);
  }
  gb('marble').box(cx - 7.8, 9.4, pz - 11.2, cx + 7.8, 10.3, pz - 6.4, 4, 1, 'nsewt');
  // Triangular classical pediment roof
  const ped = new THREE.Shape(); ped.moveTo(-7.8, 0); ped.lineTo(7.8, 0); ped.lineTo(0, 3.2); ped.closePath();
  const pedG = new THREE.ExtrudeGeometry(ped, { depth: 4.8, bevelEnabled: false });
  addMesh(pedG, M.sandstone, cx, 10.3, pz - 11.2);
  // Central neoclassical dome cupola on drum
  addMesh(new THREE.CylinderGeometry(4.0, 4.2, 2.4, 16), M.marble, cx, 11.4, pz);
  addMesh(new THREE.SphereGeometry(3.9, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.sandstone, cx, 12.6, pz);
  addMesh(new THREE.ConeGeometry(.25, 2.0, 8), M.gold, cx, 17.4, pz);
  // Iconic Buckingham-inspired black-and-gold front entrance gates!
  for (const sx of [-1, 1]){
    addMesh(new THREE.BoxGeometry(1.1, 4.8, 1.1), M.marble, cx + sx * 5.2, 2.5, pz - 17.5);
    addMesh(new THREE.SphereGeometry(.52, 8, 6), M.gold, cx + sx * 5.2, 5.25, pz - 17.5);
  }
  addMesh(new THREE.BoxGeometry(9.4, .22, .16), M.gold, cx, 4.4, pz - 17.5);
}

// ============================== 3. KHAJRANA GANESH MANDIR (NAGARA SHIKHARA) ==============================
function buildKhajranaTemple(cx, cz){
  gb('plaza').flat(cx - 24, cz - 24, cx + 24, cz + 24, .16, 4);
  // Stepped marble Jagati plinth + grand staircase
  gb('marble').box(cx - 13, .15, cz - 13, cx + 13, 2.0, cz + 13, 4, 2, 'nsewt');
  for (let s = 0; s < 5; s++) gb('marble').box(cx - 4.5, .15 + s * .36, cz - 16.5 + s * .7, cx + 4.5, .52 + s * .36, cz - 13, 4, 1, 'nsewt');
  addBoxCol(cx - 13, cz - 13, cx + 13, cz + 13).h = 26;
  // Garbhagriha (main sanctum) with carved sandstone/marble walls
  gb('temple').box(cx - 6.2, 2.0, cz - 2.5, cx + 6.2, 9.6, cz + 9.5, 4, 4, 'nsew');
  gb('marble').box(cx - 6.7, 9.5, cz - 3.0, cx + 6.7, 10.1, cz + 10.0, 4, 1, 'nsewt');
  // Curved parabolic Nagara Shikhara + 8 Urushringa miniature spires + ribbed Amalaka + golden Kalasha!
  const sx = cx, sz = cz + 3.5;
  addMesh(shikharaGeo(5.6, 15.5, 16), M.temple, sx, 10.0, sz);
  // Ribbed Amalaka disc + golden Kalasha
  addMesh(new THREE.TorusGeometry(1.15, .42, 8, 16), M.sandstone, sx, 25.5, sz, Math.PI / 2);
  addMesh(new THREE.SphereGeometry(.72, 10, 8), M.gold, sx, 26.3, sz);
  addMesh(new THREE.ConeGeometry(.32, 1.4, 8), M.gold, sx, 27.4, sz);
  // 8 Clustered Urushringa subsidiary spires around the main Shikhara
  for (let i = 0; i < 8; i++){
    const a = i * (Math.PI / 4), rad = i % 2 === 0 ? 4.8 : 5.4, h = i % 2 === 0 ? 7.5 : 5.5;
    addMesh(shikharaGeo(1.75, h, 10), M.temple, sx + Math.cos(a) * rad, 10.0, sz + Math.sin(a) * rad);
    addMesh(new THREE.SphereGeometry(.32, 8, 6), M.gold, sx + Math.cos(a) * rad, 10.0 + h + .25, sz + Math.sin(a) * rad);
  }
  // Pillared Sabha Mandapa (front pavilion with 12 marble columns & stepped pyramidal Samvarana roof)
  for (const mx of [-5.2, -1.8, 1.8, 5.2]) for (const mz of [-11.2, -7.2, -3.5]){
    addMesh(new THREE.CylinderGeometry(.28, .34, 6.2, 8), M.marble, cx + mx, 5.1, cz + mz);
  }
  for (let t = 0; t < 5; t++){
    const hw = 6.0 - t * 1.05, hd = 4.5 - t * .78;
    gb('marble').box(cx - hw, 8.2 + t * 1.15, cz - 7.3 - hd, cx + hw, 9.35 + t * 1.15, cz - 7.3 + hd, 4, 2, 'nsewt');
  }
  addMesh(new THREE.SphereGeometry(.55, 10, 8), M.gold, cx, 14.3, cz - 7.3);
  // Ornate Entrance Torana Archway
  for (const tx of [-4.2, 4.2]) addMesh(new THREE.BoxGeometry(.9, 6.2, .9), M.terracotta, cx + tx, 3.2, cz - 17.8);
  addMesh(new THREE.BoxGeometry(10.0, 1.1, 1.1), M.saffron, cx, 6.6, cz - 17.8);
  // Fluttering saffron Dhwaja flag
  addMesh(new THREE.CylinderGeometry(.07, .07, 4.8, 6), M.steel, sx, 29.8, sz, 0, 0, 0, false);
  FLAGS.push(addMesh(new THREE.PlaneGeometry(2.6, 1.5), M.saffron, sx + 1.3, 31.3, sz, 0, 0, 0, false));
}

// ============================== 4. ANNAPURNA MANDIR (4 ELEPHANTS + DRAVIDIAN GOPURAM!) ==============================
function addElephant(x, y, z, ry){
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
  const W = M.marble, S = M.saffron, G = M.gold;
  const add = (geo, mat, px, py, pz, rx = 0, ry2 = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); if (rx || ry2 || rz) m.rotation.set(rx, ry2, rz);
    m.castShadow = true; m.receiveShadow = true; g.add(m);
  };
  // Rounded elephant body + saffron ceremonial caparison blanket
  add(new THREE.CapsuleGeometry(.92, 1.55, 6, 12), W, 0, 2.05, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(.97, .97, 1.2, 12, 1, false, -Math.PI * .65, Math.PI * 1.3), S, 0, 2.12, -.05, Math.PI / 2);
  // 4 Pillar legs
  for (const [lx, lz] of [[-.52, .72], [.52, .72], [-.52, -.72], [.52, -.72]]) add(new THREE.CylinderGeometry(.28, .34, 1.65, 8), W, lx, .82, lz);
  // Sculpted head + forehead crown + flared ears
  add(new THREE.SphereGeometry(.78, 12, 10), W, 0, 2.45, 1.32);
  add(new THREE.ConeGeometry(.24, .55, 8), G, 0, 3.22, 1.38);
  for (const sx of [-1, 1]){
    add(new THREE.SphereGeometry(.55, 8, 6), W, sx * .78, 2.48, 1.10, 0, sx * .35, 0);
    // Curved ivory tusks
    add(new THREE.ConeGeometry(.10, 1.05, 8), M.white, sx * .34, 2.02, 2.05, 1.05, sx * .15, 0);
  }
  // Sweeping raised curved trunk (TubeGeometry!)
  const trunk = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new V3(0, 2.25, 1.92), new V3(0, 1.65, 2.38), new V3(0, 1.32, 2.65), new V3(0, 1.72, 2.95)
  ]), 12, .18, 8, false);
  add(trunk, W, 0, 0, 0);
  scene.add(g);
}
function buildAnnapurnaTemple(cx, cz){
  gb('plaza').flat(cx - 25, cz - 25, cx + 25, cz + 25, .16, 4);
  gb('marble').box(cx - 14, .15, cz - 14, cx + 14, 1.8, cz + 14, 4, 2, 'nsewt');
  addBoxCol(cx - 14, cz - 14, cx + 14, cz + 14).h = 28;
  // Iconic South-Indian Dravidian Gopuram Gateway Tower (5 colorful tapering tiers + barrel-vaulted Shala crown!)
  const gx = cx, gz = cz - 11.5;
  const gopMats = [M.sandstone, M.terracotta, M.saffron, M.sandstone, M.terracotta];
  let gy = 1.8;
  for (let t = 0; t < 5; t++){
    const hw = 8.4 - t * 1.15, hd = 3.4 - t * .38, th = 3.4 - t * .25;
    addMesh(new THREE.BoxGeometry(hw * 2, th, hd * 2), gopMats[t], gx, gy + th / 2, gz);
    // Decorative white cornice + miniature kudu roof pavilions along each tier
    addMesh(new THREE.BoxGeometry(hw * 2 + .5, .36, hd * 2 + .5), M.marble, gx, gy + th + .15, gz);
    gy += th + .35;
  }
  // Barrel-vaulted Shala crown on top of Gopuram + row of 5 golden Kalashas!
  addMesh(new THREE.CylinderGeometry(1.75, 1.75, 6.2, 12, 1, false, 0, Math.PI), M.saffron, gx, gy, gz, 0, 0, Math.PI / 2);
  for (let k = -2; k <= 2; k++) addMesh(new THREE.SphereGeometry(.38, 8, 6), M.gold, gx + k * 1.35, gy + 2.05, gz);
  // Four Iconic Life-Size White Elephants flanking the Annapurna Mandir entrance portico!
  addElephant(cx - 6.8, 1.8, cz - 15.8, Math.PI);
  addElephant(cx - 2.6, 1.8, cz - 15.8, Math.PI);
  addElephant(cx + 2.6, 1.8, cz - 15.8, Math.PI);
  addElephant(cx + 6.8, 1.8, cz - 15.8, Math.PI);
  // Main white-and-saffron temple sanctum + Shikhara behind the Gopuram
  gb('marble').box(cx - 7.5, 1.8, cz - 2.0, cx + 7.5, 9.4, cz + 11.0, 4, 4, 'nsewt');
  addMesh(shikharaGeo(5.2, 13.5, 14), M.marble, cx, 9.4, cz + 4.5);
  addMesh(new THREE.SphereGeometry(.7, 10, 8), M.gold, cx, 23.4, cz + 4.5);
  addMesh(new THREE.CylinderGeometry(.07, .07, 4.5, 6), M.steel, cx, 26.2, cz + 4.5, 0, 0, 0, false);
  FLAGS.push(addMesh(new THREE.PlaneGeometry(2.4, 1.4), M.saffron, cx + 1.2, 27.6, cz + 4.5, 0, 0, 0, false));
}

// ============================== 5. VIJAY NAGAR GLASS SKYLINE (SCULPTURAL TOWERS) ==============================
function buildTowers(cx, cz){
  // Tower 1: Flagship tapered finned skyscraper with glowing spire
  building(cx - 24, cz - 24, cx - 2, cz - 2, 64, 's', 'glass');
  // Tower 2: Sleek elliptical/cylindrical curved glass corporate tower!
  const t2x = cx + 15, t2z = cz - 10;
  addBoxCol(t2x - 10, t2z - 10, t2x + 10, t2z + 10).h = 54;
  addMesh(new THREE.CylinderGeometry(9.6, 10.6, 46, 20), M.glass, t2x, 23, t2z);
  for (let y = 8; y <= 44; y += 9) addMesh(new THREE.TorusGeometry(10.2 - y * .02, .24, 6, 24), M.steel, t2x, y, t2z, Math.PI / 2);
  addMesh(new THREE.CylinderGeometry(7.2, 8.8, 7.5, 20), M.mallGlass, t2x, 49.5, t2z);
  addMesh(new THREE.CylinderGeometry(.18, .35, 11, 8), M.steel, t2x, 58.5, t2z);
  // Tower 3: Terraced contemporary IT tower
  building(cx - 22, cz + 4, cx + 2, cz + 26, 44, 'n', 'glass');
}

// ============================== 6. C21 / MALHAR MEGA MALL (CURVED GLASS ROTUNDA) ==============================
function buildMall(cx, cz){
  addBoxCol(cx - 20, cz - 16, cx + 19, cz + 16).h = 26;
  gb('plaza').flat(cx - 26, cz - 20, cx + 24, cz + 20, .16, 4);
  // Twin modern commercial wings
  gb('glass').box(cx - 14, 0, cz - 15, cx + 18, 20, cz + 15, 6, 8, 'nsew');
  gb('roof').box(cx - 14.3, 20, cz - 15.3, cx + 18.3, 20.6, cz + 15.3, 8, 8, 'nsewt');
  gb('steelp').box(cx - 14.4, 19.6, cz - 15.4, cx + 18.4, 21.0, cz + 15.4, 2, 2, 'nsew');
  // Dramatic curved cylindrical Glass Atrium Rotunda facing AB Road (-X)!
  addMesh(new THREE.CylinderGeometry(11.2, 11.6, 22.5, 24), M.mallGlass, cx - 12.5, 11.25, cz);
  for (const ry of [5.5, 11.2, 16.8, 22.4]) addMesh(new THREE.TorusGeometry(11.55, .34, 8, 24), M.steel, cx - 12.5, ry, cz, Math.PI / 2);
  // Glass skylight dome atop the atrium
  addMesh(new THREE.SphereGeometry(9.6, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.mallGlass, cx - 12.5, 22.5, cz);
  // Cantilevered entrance canopy
  addMesh(new THREE.CylinderGeometry(8.5, 8.5, .45, 20), M.steel, cx - 17.5, 4.8, cz);
  // Bold illuminated "C21 MALL" rooftop & entrance signage facing AB Road!
  addMesh(new THREE.BoxGeometry(.4, 4.6, 17.5), M.c21Sign, cx - 23.6, 21.2, cz);
}

// ============================== 7. 56 DUKAN WELCOME ARCHWAY ==============================
function build56Arch(cx, cz, ry){
  const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = ry;
  for (const sx of [-1, 1]){
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.38, .48, 7.6, 10), M.sandstone); p.position.set(sx * 9.2, 3.8, 0); p.castShadow = true; g.add(p);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(.55, 8, 6), M.gold); cap.position.set(sx * 9.2, 7.9, 0); g.add(cap);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(19.2, 2.3, .55), M.arch56Sign); beam.position.set(0, 7.4, 0); beam.castShadow = true; g.add(beam);
  scene.add(g);
}

// ============================== 8. DEVI AHILYA BAI HOLKAR AIRPORT (TERMINAL + ATC + 3D AIRLINER) ==============================
function buildAirport(cx, cz){
  // Runway + threshold piano-key markings + centerline
  gb('asphalt').flat(cx - 46, cz - 95, cx - 20, cz + 38, .17, 10);
  for (let z = cz - 85; z < cz + 28; z += 14){
    gb('mark').flat(cx - 34, z, cx - 32, z + 7, .20);
    glowSpots.push([cx - 46.5, z, 3.8, 0xffe082], [cx - 19.5, z, 3.8, 0xffe082]);
  }
  for (let x = cx - 44; x <= cx - 22; x += 3.2){
    gb('mark').flat(x, cz - 92, x + 1.4, cz - 84, .20);
    gb('mark').flat(x, cz + 28, x + 1.4, cz + 36, .20);
  }
  // Modern Wave-Roof Glass Terminal Building
  addBoxCol(cx - 14, cz - 30, cx + 16, cz + 8).h = 15;
  gb('glass').box(cx - 14, 0, cz - 30, cx + 16, 10.5, cz + 8, 6, 6, 'nsew');
  // Sculpted arched wave-roof canopy spanning the terminal
  for (let rz = cz - 28; rz <= cz + 6; rz += 6.8){
    addMesh(new THREE.CylinderGeometry(16.5, 16.5, 6.4, 16, 1, false, -Math.PI * .35, Math.PI * .7), M.white, cx + 1, 2.8, rz, Math.PI / 2, 0, 0);
  }
  // 2 Boarding Aerobridges reaching toward apron
  for (const az of [cz - 18, cz - 4]) addMesh(new THREE.BoxGeometry(10, 2.2, 2.4), M.steel, cx - 18, 4.5, az);
  // Iconic Airport ATC Control Tower (tapered shaft + 360-degree angled glass cab + radar dome)
  const tx = cx + 18, tz = cz - 34;
  addBoxCol(tx - 4, tz - 4, tx + 4, tz + 4).h = 34;
  addMesh(new THREE.CylinderGeometry(2.3, 3.6, 22, 12), M.white, tx, 11, tz);
  addMesh(new THREE.CylinderGeometry(4.8, 3.4, 3.8, 12), M.mallGlass, tx, 23.8, tz);
  addMesh(new THREE.CylinderGeometry(5.3, 4.8, .7, 12), M.steel, tx, 26.0, tz);
  addMesh(new THREE.SphereGeometry(1.5, 12, 8), M.white, tx, 27.6, tz);
  // Sculpted 3D Commercial Airliner parked on the apron!
  const px = cx - 29, pz = cz - 14;
  const jet = new THREE.Group(); jet.position.set(px, 2.4, pz);
  const addJ = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rx || ry || rz) m.rotation.set(rx, ry, rz); m.castShadow = true; jet.add(m); };
  addJ(new THREE.CylinderGeometry(1.65, 1.65, 22, 16), M.white, 0, 0, 0, Math.PI / 2); // fuselage
  addJ(new THREE.SphereGeometry(1.65, 14, 10), M.white, 0, 0, 11); // nose cone
  addJ(new THREE.ConeGeometry(1.65, 6.2, 14), M.white, 0, .25, -14.1, -Math.PI / 2); // tail cone
  // Cockpit windshield wrap + passenger window strips + saffron livery stripe
  addJ(new THREE.CylinderGeometry(1.45, 1.56, .75, 12, 1, false, -1.1, 2.2), M.dark, 0, .48, 10.6, Math.PI / 2);
  for (const s of [-1, 1]){
    addJ(new THREE.BoxGeometry(.08, .34, 17.5), M.dark, s * 1.64, .32, .5);
    addJ(new THREE.BoxGeometry(.09, .24, 21.0), M.saffron, s * 1.64, -.12, 0);
    // Landing gear struts + tires
    addJ(new THREE.CylinderGeometry(.12, .12, 1.5, 6), M.steel, s * 2.4, -1.55, -1.2);
    addJ(new THREE.CylinderGeometry(.42, .42, .36, 10), M.dark, s * 2.4, -2.1, -1.2, 0, 0, Math.PI / 2);
  }
  addJ(new THREE.CylinderGeometry(.10, .10, 1.5, 6), M.steel, 0, -1.55, 8.8);
  addJ(new THREE.CylinderGeometry(.34, .34, .28, 10), M.dark, 0, -2.1, 8.8, 0, 0, Math.PI / 2);
  // Swept main wings + winglets + twin under-wing turbofan engine pods
  for (const s of [-1, 1]){
    addJ(new THREE.BoxGeometry(11.5, .28, 3.6), M.steel, s * 6.2, -.4, -.5, 0, -s * .34, 0);
    addJ(new THREE.BoxGeometry(.25, 1.4, 1.2), M.saffron, s * 11.4, .2, -2.5, 0, 0, s * .25);
    addJ(new THREE.CylinderGeometry(.72, .65, 3.2, 12), M.steel, s * 4.4, -1.15, .6, Math.PI / 2);
    addJ(new THREE.BoxGeometry(4.2, .18, 1.6), M.steel, s * 2.4, .4, -13.8, 0, -s * .32, 0); // tailplane
  }
  addJ(new THREE.BoxGeometry(.32, 4.6, 3.4), M.saffron, 0, 2.6, -13.5, -.35, 0, 0); // saffron vertical tailfin
  scene.add(jet);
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
  // trees (lush multi-branching Indori neem trees with organic clustered crowns!)
  const tMain = new THREE.CylinderGeometry(.20, .34, 3.4, 7); tMain.translate(0, 1.7, 0);
  const tBr1 = new THREE.CylinderGeometry(.10, .16, 1.8, 6); tBr1.rotateZ(.52); tBr1.translate(.55, 3.2, .2);
  const tBr2 = new THREE.CylinderGeometry(.09, .15, 1.7, 6); tBr2.rotateZ(-.48); tBr2.rotateY(2.1); tBr2.translate(-.48, 3.1, -.3);
  const trunkG = mergeParts([{ g: tMain, c: 0x5c402c }, { g: tBr1, c: 0x523826 }, { g: tBr2, c: 0x523826 }]);
  const trunk = new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .98 }), treesPos.length);
  const f1 = new THREE.IcosahedronGeometry(2.1, 1); f1.scale(1.15, .82, 1.05); f1.translate(0, 4.7, 0);
  const f2 = new THREE.IcosahedronGeometry(1.65, 1); f2.scale(1.1, .78, 1.0); f2.translate(1.25, 4.2, .45);
  const f3 = new THREE.IcosahedronGeometry(1.55, 1); f3.scale(1.0, .82, 1.15); f3.translate(-1.15, 4.3, -.55);
  const f4 = new THREE.IcosahedronGeometry(1.4, 1); f4.scale(1.05, .85, 1.05); f4.translate(-.2, 5.5, .55);
  const folG = mergeParts([{ g: f1, c: 0xffffff }, { g: f2, c: 0xe2f0dc }, { g: f3, c: 0xd2e4ca }, { g: f4, c: 0xf0f8ec }]);
  const fol = new THREE.InstancedMesh(folG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, flatShading: true }), treesPos.length);
  const tc = new THREE.Color();
  treesPos.forEach(([x, z, s], i) => { d.position.set(x, groundAt(x, z), z); d.rotation.set(0, R() * 6, 0); d.scale.set(s, s * rr(.9, 1.15), s); d.updateMatrix(); trunk.setMatrixAt(i, d.matrix); fol.setMatrixAt(i, d.matrix); tc.setHSL(rr(.23, .31), rr(.36, .54), rr(.24, .34)); fol.setColorAt(i, tc); if (Math.abs(x) < 398 && Math.abs(z) < 398) circles.push({ x, z, r: .55 * s }); });
  trunk.frustumCulled = fol.frustumCulled = false; trunk.castShadow = fol.castShadow = true; fol.receiveShadow = true; scene.add(trunk); scene.add(fol);
  // sculpted ribbed Sintex water tanks (LatheGeometry with molded horizontal ribs & lid!)
  const sintexPts = [
    new THREE.Vector2(0, 0), new THREE.Vector2(.76, 0), new THREE.Vector2(.76, .28), new THREE.Vector2(.71, .34),
    new THREE.Vector2(.76, .40), new THREE.Vector2(.76, .72), new THREE.Vector2(.71, .78), new THREE.Vector2(.76, .84),
    new THREE.Vector2(.76, 1.18), new THREE.Vector2(.70, 1.28), new THREE.Vector2(.72, 1.38), new THREE.Vector2(.36, 1.44),
    new THREE.Vector2(.36, 1.54), new THREE.Vector2(0, 1.54)
  ];
  const tank = new THREE.InstancedMesh(new THREE.LatheGeometry(sintexPts, 14), new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: .48, metalness: .12 }), tanksPos.length);
  tanksPos.forEach(([x, y, z], i) => { d.position.set(x, y, z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); d.updateMatrix(); tank.setMatrixAt(i, d.matrix); });
  tank.castShadow = true; tank.frustumCulled = false; scene.add(tank);
  // 3D Road Potholes (cracked-asphalt rim + dark gravel/tar cavity!)
  if (POTHOLES.length){
    const phC = cnv(128, 128, g => {
      g.clearRect(0, 0, 128, 128);
      // radial asphalt cracks around rim
      g.strokeStyle = 'rgba(18,18,20,0.72)'; g.lineWidth = 2;
      for (let i = 0; i < 11; i++){
        const a = i * .58 + (i % 3) * .18;
        g.beginPath(); g.moveTo(64 + Math.cos(a) * 32, 64 + Math.sin(a) * 28);
        g.lineTo(64 + Math.cos(a + .12) * 58, 64 + Math.sin(a + .12) * 54); g.stroke();
      }
      // crumbled light-grey outer tar edge
      const grOut = g.createRadialGradient(64, 64, 18, 64, 64, 52);
      grOut.addColorStop(0, 'rgba(20,18,16,0.96)');
      grOut.addColorStop(.55, 'rgba(42,38,34,0.92)');
      grOut.addColorStop(.78, 'rgba(105,100,94,0.80)');
      grOut.addColorStop(1, 'rgba(74,75,78,0)');
      g.fillStyle = grOut; g.beginPath(); g.ellipse(64, 64, 52, 42, .25, 0, 7); g.fill();
      // dark inner gravel cavity with pebbles
      g.fillStyle = '#1b1815'; g.beginPath(); g.ellipse(64, 64, 34, 26, .25, 0, 7); g.fill();
      for (let k = 0; k < 55; k++){
        const a = Math.random() * 6.28, rr2 = Math.random() * 28;
        g.fillStyle = Math.random() < .5 ? '#3a342e' : '#585048';
        g.fillRect(64 + Math.cos(a) * rr2, 64 + Math.sin(a) * rr2 * .78, 2.6, 2.2);
      }
    });
    const phMat = new THREE.MeshStandardMaterial({ map: tex(phC, false), transparent: true, roughness: .94, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const phMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.2, 2.2).rotateX(-Math.PI / 2), phMat, POTHOLES.length);
    POTHOLES.forEach((p, i) => {
      d.position.set(p.x, .028, p.z); d.rotation.set(0, p.rot, 0); d.scale.set(p.r, 1, p.r * .86); d.updateMatrix();
      phMesh.setMatrixAt(i, d.matrix);
    });
    phMesh.receiveShadow = true; phMesh.frustumCulled = false; scene.add(phMesh);
  }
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
  // 3D Indore Swachh Bharat Twin Dustbins (Green Wet + Blue Dry — iconic in India's #1 cleanest city!)
  const binPositions = [];
  for (let i = 0; i < lampsPos.length; i += 4){
    const [lx, lz, dx, dz] = lampsPos[i];
    binPositions.push([lx - dz * 1.6, lz + dx * 1.6, Math.atan2(dx, dz)]);
  }
  if (binPositions.length){
    const bStand = boxG(1.1, .08, .12); bStand.translate(0, .48, 0);
    const bPost = new THREE.CylinderGeometry(.04, .04, .85, 6); bPost.translate(0, .42, 0);
    const bGreen = new THREE.CylinderGeometry(.22, .19, .62, 10); bGreen.translate(-.32, .52, 0);
    const bBlue = new THREE.CylinderGeometry(.22, .19, .62, 10); bBlue.translate(.32, .52, 0);
    const bLidG = new THREE.SphereGeometry(.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); bLidG.translate(-.32, .83, 0);
    const bLidB = new THREE.SphereGeometry(.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); bLidB.translate(.32, .83, 0);
    const binGeo = mergeParts([
      { g: bStand, c: 0x37474f }, { g: bPost, c: 0x37474f },
      { g: bGreen, c: 0x2e7d32 }, { g: bLidG, c: 0x1b5e20 },
      { g: bBlue, c: 0x1565c0 }, { g: bLidB, c: 0x0d47a1 }
    ]);
    const binMesh = new THREE.InstancedMesh(binGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .2 }), binPositions.length);
    binPositions.forEach(([x, z, ry], i) => { d.position.set(x, .15, z); d.rotation.set(0, ry, 0); d.scale.set(1, 1, 1); d.updateMatrix(); binMesh.setMatrixAt(i, d.matrix); });
    binMesh.castShadow = true; binMesh.frustumCulled = false; scene.add(binMesh);
  }
  // 3D Traffic Signal Gantries at major Indore Chaurahas!
  const sigNodes = [4, 8, 11, 13, 15, 16, 19, 22, 24, 26];
  const sMast = new THREE.CylinderGeometry(.11, .15, 6.4, 8); sMast.translate(0, 3.2, 0);
  const sArm = new THREE.CylinderGeometry(.08, .10, 4.2, 8); sArm.rotateZ(Math.PI / 2); sArm.translate(2.0, 6.2, 0);
  const sBox = boxG(.44, 1.32, .38); sBox.translate(3.6, 5.75, 0);
  const sGeo = mergeParts([
    { g: sMast, c: 0x2e3338 }, { g: sArm, c: 0x2e3338 }, { g: sBox, c: 0x181a1d },
    // Sun visors over the 3 lenses on both faces
    ...[6.24, 5.85, 5.46].flatMap(ly => [
      { g: boxG(.34, .04, .18).translate(3.6, ly, .24), c: 0x121417 },
      { g: boxG(.34, .04, .18).translate(3.6, ly, -.24), c: 0x121417 }
    ])
  ]);
  const sLightGeo = mergeParts([
    ...[+.19, -.19].flatMap(lz => [
      { g: new THREE.SphereGeometry(.12, 8, 6).translate(3.6, 6.14, lz), c: 0xff2222 },
      { g: new THREE.SphereGeometry(.12, 8, 6).translate(3.6, 5.75, lz), c: 0xffab00 },
      { g: new THREE.SphereGeometry(.12, 8, 6).translate(3.6, 5.36, lz), c: 0x00e676 }
    ])
  ]);
  const sigMesh = new THREE.InstancedMesh(sGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .48, metalness: .65 }), sigNodes.length);
  const sigLights = new THREE.InstancedMesh(sLightGeo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), sigNodes.length);
  sigNodes.forEach((ni, i) => {
    const [nx, nz] = NODES[ni];
    d.position.set(nx + 9.4, .15, nz - 9.4); d.rotation.set(0, -Math.PI * .75, 0); d.scale.set(1, 1, 1); d.updateMatrix();
    sigMesh.setMatrixAt(i, d.matrix); sigLights.setMatrixAt(i, d.matrix);
  });
  sigMesh.castShadow = true; sigMesh.frustumCulled = sigLights.frustumCulled = false;
  scene.add(sigMesh); scene.add(sigLights);
}
