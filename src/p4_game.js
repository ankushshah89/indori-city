
// ============================== SOUND & INDORI FM RADIO ==============================
const RADIO_STATIONS = [
  { name: '📻 Desi Beats FM', bpm: 116 },
  { name: '🌙 Rajwada Lo-Fi', bpm: 84 },
  { name: '⚡ AB Road Bass',  bpm: 130 },
  { name: '🔇 Radio Off',     bpm: 0 },
];
const sfx = (() => {
  let ac = null, master, musicG, eng1, eng2, engF, engG, scrG, sirO, sirG, rainG, muted = false;
  let noiseBuf = null, rIdx = 0, rAcc = 0, rStep = 0;
  function init(){
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch(e){ ac = null; return; }
    master = ac.createGain(); master.gain.value = .55; master.connect(ac.destination);
    musicG = ac.createGain(); musicG.gain.value = .32; musicG.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    eng1 = ac.createOscillator(); eng1.type = 'sawtooth'; eng2 = ac.createOscillator(); eng2.type = 'square';
    engF = ac.createBiquadFilter(); engF.type = 'lowpass'; engF.frequency.value = 600; engG = ac.createGain(); engG.gain.value = 0;
    const g2 = ac.createGain(); g2.gain.value = .35; eng1.connect(engF); eng2.connect(g2); g2.connect(engF); engF.connect(engG); engG.connect(master); eng1.start(); eng2.start();
    const sc = ac.createBufferSource(); sc.buffer = noiseBuf; sc.loop = true; const sf = ac.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 1450; sf.Q.value = 4.5; scrG = ac.createGain(); scrG.gain.value = 0; sc.connect(sf); sf.connect(scrG); scrG.connect(master); sc.start();
    sirO = ac.createOscillator(); sirO.type = 'triangle'; sirG = ac.createGain(); sirG.gain.value = 0; sirO.connect(sirG); sirG.connect(master); sirO.start();
    const rn = ac.createBufferSource(); rn.buffer = noiseBuf; rn.loop = true; const rf = ac.createBiquadFilter(); rf.type = 'bandpass'; rf.frequency.value = 1800; rf.Q.value = .4; rainG = ac.createGain(); rainG.gain.value = 0; rn.connect(rf); rf.connect(rainG); rainG.connect(master); rn.start();
  }
  function tone(f, t0, dur, type, vol, f2, dest){ if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, ac.currentTime + t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, ac.currentTime + t0 + dur);
    g.gain.setValueAtTime(0, ac.currentTime + t0); g.gain.linearRampToValueAtTime(vol, ac.currentTime + t0 + .01); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + t0 + dur); o.connect(g); g.connect(dest || master); o.start(ac.currentTime + t0); o.stop(ac.currentTime + t0 + dur + .05); }
  function noise(dur, freq, vol, t0, dest, hp){ if (!ac) return; const s = ac.createBufferSource(); s.buffer = noiseBuf; const f = ac.createBiquadFilter(); f.type = hp ? 'highpass' : 'lowpass'; f.frequency.value = freq; const g = ac.createGain(); const t = ac.currentTime + (t0 || 0);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(dest || master); s.start(t, Math.random()); s.stop(t + dur + .05); }
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  // Musical patterns (16th-note steps, 32-step = 2-bar loops)
  const DESI_MEL = [62,0,65,67, 69,0,67,65, 62,0,60,62, 65,0,0,0, 69,0,72,74, 72,0,69,67, 65,0,67,65, 62,0,0,0];
  const DESI_BAS = [38,0,0,38, 45,0,38,0, 41,0,0,41, 45,0,43,0, 38,0,0,38, 45,0,38,0, 43,0,41,0, 38,0,0,0];
  const LOFI_CHD = [[50,57,60,64], [55,58,62,65], [48,55,58,64], [53,57,60,64]];
  const LOFI_MEL = [74,0,0,72, 69,0,0,0, 70,0,72,0, 69,0,0,0, 72,0,0,69, 67,0,0,0, 69,0,65,0, 62,0,0,0];
  const EDM_ARP  = [57,64,69,64, 57,64,72,69, 53,60,65,60, 55,62,67,62, 57,64,69,72, 76,72,69,64, 53,60,65,69, 55,62,67,71];
  const EDM_BAS  = [33,33,45,33, 33,33,45,33, 29,29,41,29, 31,31,43,31];
  function playRadioBeat(st, step){
    const s = step % 32, s16 = step % 16;
    if (st === 0){ // Desi Beats FM (Dhol + Tumbi groove)
      if (s16 === 0 || s16 === 6 || s16 === 8 || s16 === 14) tone(115, 0, .16, 'sine', .34, 48, musicG); // dhol bass
      if (s16 === 3 || s16 === 11) tone(235, 0, .09, 'triangle', .18, 155, musicG);                       // dhol slap
      if (s16 % 2 === 1) noise(.035, 5500, .055, 0, musicG, true);                                       // ghungroo/hat
      const b = DESI_BAS[s]; if (b) tone(mtof(b), 0, .2, 'triangle', .19, null, musicG);
      const m = DESI_MEL[s]; if (m) tone(mtof(m), 0, .18, 'sawtooth', .085, mtof(m) * 1.003, musicG);
    } else if (st === 1){ // Rajwada Lo-Fi (Chill Rhodes + soft beat)
      if (s16 === 0 || s16 === 10) tone(95, 0, .18, 'sine', .26, 44, musicG);
      if (s16 === 4 || s16 === 12) noise(.11, 1400, .11, 0, musicG);
      if (s16 % 2 === 0) noise(.03, 6000, .035, 0, musicG, true);
      if (s % 8 === 0){ const ch = LOFI_CHD[(s / 8) | 0]; ch.forEach(n => tone(mtof(n), 0, 1.25, 'triangle', .06, null, musicG)); }
      const m = LOFI_MEL[s]; if (m) tone(mtof(m), 0, .42, 'sine', .09, null, musicG);
    } else if (st === 2){ // AB Road Bass (Racing Synthwave)
      if (s16 % 4 === 0) tone(135, 0, .15, 'sine', .36, 42, musicG);
      if (s16 === 4 || s16 === 12) noise(.1, 2200, .14, 0, musicG);
      if (s16 % 2 === 1) noise(.03, 7000, .06, 0, musicG, true);
      tone(mtof(EDM_BAS[s16]), 0, .11, 'sawtooth', .11, null, musicG);
      tone(mtof(EDM_ARP[s]), 0, .12, 'square', .065, null, musicG);
    }
  }
  return {
    init,
    engine(speed, thr, on, kind){
      if (!ac) return;
      const k = kind || 'sedan';
      const isEV = k === 'evscooter', isBullet = k === 'bike', isAuto = k === 'auto', isBus = k === 'bus', isSport = k === 'sports' || k === 'pulsar';
      const gear = Math.min(5, Math.floor(speed / 9)), fr = (speed - gear * 9) / 9;
      let f = isEV ? (170 + speed * 14 + thr * 45)
        : isBullet ? (32 + fr * 34 + gear * 5 + thr * 6)
        : isBus ? (34 + fr * 38 + gear * 5 + thr * 5)
        : isAuto ? (76 + fr * 88 + gear * 10 + thr * 14)
        : isSport ? (62 + fr * 92 + gear * 12 + thr * 14)
        : (48 + fr * 70 + gear * 9 + thr * 8);
      const t1 = isEV ? 'sine' : isBullet ? 'triangle' : 'sawtooth';
      if (eng1.type !== t1) eng1.type = t1;
      eng1.frequency.setTargetAtTime(f, ac.currentTime, .05);
      eng2.frequency.setTargetAtTime(isEV ? f * 2 : f * .5, ac.currentTime, .05);
      engF.frequency.setTargetAtTime(isEV ? 1400 : (isBus || isBullet ? 260 + thr * 460 : 380 + thr * 900 + speed * 12), ac.currentTime, .08);
      const vol = isEV ? (.025 + thr * .035) : isBullet ? (.09 + thr * .08) : (.07 + thr * .07);
      engG.gain.setTargetAtTime(on ? vol : 0, ac.currentTime, .1);
    },
    screech(k){ if (ac && scrG) scrG.gain.setTargetAtTime(clamp(k, 0, 1) * .09, ac.currentTime, .05); },
    thump(j){ tone(78, 0, .14, 'sine', clamp(.12 + j * .14, .1, .28), 34); noise(.08, 320, .12 * j); },
    siren(k, t){ if (!ac) return; sirG.gain.setTargetAtTime(k * .07, ac.currentTime, .1); sirO.frequency.setTargetAtTime(700 + 260 * Math.sin(t * 5.5), ac.currentTime, .02); },
    rain(k){ if (ac) rainG.gain.setTargetAtTime(k * .22, ac.currentTime, .3); },
    setRadio(idx){ rIdx = ((idx % RADIO_STATIONS.length) + RADIO_STATIONS.length) % RADIO_STATIONS.length; rAcc = 0; return rIdx; },
    radioStep(dt, active){
      if (!ac || !musicG) return;
      const st = RADIO_STATIONS[rIdx];
      if (!active || !st || !st.bpm){ musicG.gain.setTargetAtTime(0, ac.currentTime, .1); return; }
      musicG.gain.setTargetAtTime(.32, ac.currentTime, .15);
      const stepDur = 60 / st.bpm / 4;
      rAcc += dt;
      if (rAcc >= stepDur){ rAcc %= stepDur; playRadioBeat(rIdx, rStep++); }
    },
    horn(){ tone(415, 0, .38, 'square', .09); tone(520, 0, .38, 'square', .07); },
    crash(v){ noise(.35, 900, Math.min(.5, .1 + v * .03)); tone(90, 0, .25, 'sine', Math.min(.3, v * .02)); },
    coin(){ tone(988, 0, .08, 'square', .06); tone(1318, .07, .18, 'square', .06); },
    jalebi(){ tone(523, 0, .1, 'triangle', .1); tone(659, .08, .1, 'triangle', .1); tone(784, .16, .2, 'triangle', .1); },
    cash(){ [0, .07, .14].forEach((t, i) => tone(1200 + i * 200, t, .1, 'square', .05)); },
    pass(){ [523, 659, 784, 1046].forEach((f, i) => tone(f, i * .12, .35, 'triangle', .12)); },
    fail(){ [392, 330, 262].forEach((f, i) => tone(f, i * .18, .4, 'sawtooth', .07)); },
    beep(hi){ tone(hi ? 880 : 440, 0, .25, 'square', .08); },
    thunder(){ noise(2.2, 160, .5); noise(.6, 600, .2); },
    moo(){ tone(160, 0, .9, 'sawtooth', .06, 95); },
    yell(){ tone(600, 0, .12, 'triangle', .04, 900); },
    punch(){ noise(.09, 1400, .24); tone(135, 0, .1, 'sine', .2, 55); },
    kick(){ noise(.13, 950, .32); tone(95, 0, .14, 'triangle', .24, 42); },
    nitro(){ noise(.5, 2500, .12); },
    toggleMute(){ muted = !muted; if (master) master.gain.value = muted ? 0 : .55; return muted; },
  };
})();

// ============================== HUD HELPERS ==============================
const hud = { toastT: 0, bannerT: 0, bigT: 0, zoneT: 0, cache: {} };
function setTxt(id, v){ if (hud.cache[id] !== v){ hud.cache[id] = v; $(id).textContent = v; } }
function setHTML(id, v){ if (hud.cache[id] !== v){ hud.cache[id] = v; $(id).innerHTML = v; } }
function toast(m, d){ $('toast').textContent = m; $('toast').style.opacity = 1; hud.toastT = d || 2.6; }
function banner(t, s, d){ $('bannerT').textContent = t; $('bannerS').textContent = s || ''; $('banner').style.opacity = 1; hud.bannerT = d || 4; }
function big(t, d){ $('big').textContent = t; $('big').style.opacity = 1; hud.bigT = d || .9; }
function hudTimers(dt){
  if (hud.toastT > 0 && (hud.toastT -= dt) <= 0) $('toast').style.opacity = 0;
  if (hud.bannerT > 0 && (hud.bannerT -= dt) <= 0) $('banner').style.opacity = 0;
  if (hud.bigT > 0 && (hud.bigT -= dt) <= 0) $('big').style.opacity = 0;
  if (hud.zoneT > 0 && (hud.zoneT -= dt) <= 0) $('zone').style.opacity = 0;
}

// ============================== GAME STATE ==============================
if (!save.upg) save.upg = { turbo: 0, armor: 0, nitro: 0 };
if (!save.owned) save.owned = {};
if (!save.neon) save.neon = 'none';
if (!save.neonOwned) save.neonOwned = { none: true };
if (!save.xp) save.xp = 0;
if (!save.ach) save.ach = {};
if (!save.traps) save.traps = {};
if (!save.bestJump) save.bestJump = 0;
const G = { state: 'loading', money: (save.money || (Object.keys(save.done || {}).length ? 0 : 250)), nitro: 1, hp: 100, wrecked: false, wanted: 0, heat: 0, evade: 0, bust: 0, onFoot: false, mapOpen: false, garOpen: false, wp: null, mission: null, freeze: 0, zone: '', zoneCand: '', zoneHold: 0, crashCd: 0, hitCd: 0, vehCd: 0, driftScore: 0, driftIdle: 0, combo: 0, comboT: 0, skPts: 0, skMult: 0, skT: 0, buff: null, buffT: 0, evt: null, evtCd: 32, saveT: 0, dirty: false, t: 0, hintT: 18, fps: 60, gps: null, gpsT: 0, markerCd: 0 };
let PM, P, P_SPEC = { kind: 'sedan', name: 'MP09 Sedan', maxV: 38, acc: 14 }, RIVAL, COPS = [], PARKED = [], nearVeh = null, nearFood = null;
const FOOT = { x: 0, y: 0, z: 0, th: 0, vx: 0, vz: 0, speed: 0, hp: 100, hurtCd: 0, atk: { type: 'punch', t: 0, dur: .28, side: 1 }, model: null };
const curPos = () => G.onFoot ? FOOT : P;

// ============================== RANKS, ACHIEVEMENTS, GARAGE & COMBOS ==============================
const RANKS = [
  [0, 'Naya Bhiya'], [150, 'Poha Premi'], [400, '56 Dukan Regular'],
  [850, 'AB Road Drifter'], [1500, 'Sarafa King'], [2600, 'Rajwada Don'], [4200, 'MP-09 Legend'],
];
const ACHS = [
  { id: 'drift', icon: '🔥', name: 'Pehla Drift',      desc: 'Score a Jhakkas Drift',            rw: 100 },
  { id: 'near5', icon: '⚡', name: 'Bal-Bal Bache x5', desc: 'Hit a 5x Near-Miss streak',        rw: 150 },
  { id: 'jump',  icon: '🚀', name: 'Udta Indore',      desc: 'Land a 18m+ Stunt Ramp jump',      rw: 150 },
  { id: 'trap',  icon: '📷', name: 'Speed Demon',      desc: 'Clock 125+ km/h at a Speed Trap',  rw: 200 },
  { id: 'cow',   icon: '🐄', name: 'Gau Mata Sawari',  desc: 'Ride an Indori Cow',               rw: 100 },
  { id: 'food',  icon: '🍲', name: 'Poha Power',       desc: 'Eat at an Indori Street Food Stall', rw: 100 },
  { id: 'gar',   icon: '🔧', name: 'MP-09 Mechanic',   desc: 'Buy any Garage upgrade or ride',   rw: 150 },
  { id: 'bribe', icon: '💸', name: 'Chai-Paani Expert',desc: 'Bribe MP Police',                  rw: 100 },
  { id: 'ko',    icon: '🥊', name: 'Street Fighter',   desc: 'Knockout a pedestrian on foot',    rw: 100 },
  { id: 'rich',  icon: '💰', name: 'Indore Seth',      desc: 'Have ₹2,500+ in your pocket',      rw: 300 },
];
const DREAM_RIDES = [
  { kind: 'sports',  cost: 1500, col: 0xff6d00, label: '🏎️ MP09 Turbo GT',    desc: '185+ km/h Indori Supercar' },
  { kind: 'tractor', cost: 1200, col: 0x1565c0, label: '🚜 Swaraj Tractor',   desc: 'Heavy Unstoppable Ramming Beast' },
  { kind: 'goldcow', cost: 2500, col: 0xffd54f, label: '✨🐄 Golden Gau Mata', desc: '2x Turbo Cow with Golden Aura!' },
  { kind: 'vip',     cost: 3500, col: 0x0b0c10, label: '🚓 VIP Mantri SUV',   desc: 'Black VIP Beacon • Cops Respect You!' },
];
const UPG_DEFS = [
  { id: 'turbo', name: '⚡ Turbo Engine',   desc: '+6% Top Speed & +8% Accel per level', costs: [250, 450, 700, 1000, 1400] },
  { id: 'armor', name: '🛡️ Loha Body Armor', desc: '-12% Crash Damage per level',         costs: [200, 350, 550, 800, 1100] },
  { id: 'nitro', name: '🍥 Jalebi Nitro',   desc: '+25% Faster Regen & Longer Burn',     costs: [200, 350, 550, 800, 1100] },
];
function getRank(xp){
  let idx = 0;
  for (let i = 0; i < RANKS.length; i++) if (xp >= RANKS[i][0]) idx = i;
  return { lv: idx + 1, name: RANKS[idx][1], cur: RANKS[idx][0], next: RANKS[idx + 1] ? RANKS[idx + 1][0] : null };
}
function addXP(n){
  if (!n || n <= 0) return;
  const before = getRank(save.xp).lv;
  save.xp += Math.round(n); G.dirty = true;
  const after = getRank(save.xp);
  if (after.lv > before){
    G.money += 200; save.money = G.money; sfx.pass();
    banner(`🏆 RANK UP! Lv.${after.lv}`, `${after.name} ban gaye bhiya! +₹200 bonus`, 4);
  }
}
function unlockAch(id){
  if (save.ach[id]) return;
  const a = ACHS.find(x => x.id === id); if (!a) return;
  save.ach[id] = true; G.money += a.rw; save.money = G.money; G.dirty = true;
  sfx.pass(); addXP(50);
  banner(`${a.icon} ACHIEVEMENT!`, `${a.name} (+₹${a.rw})`, 3.6);
}
function addMoney(n, why){
  if (n > 0 && G.buff === 'poha') n = Math.round(n * 2);
  G.money = Math.max(0, G.money + n); save.money = G.money; G.dirty = true;
  if (n > 0){ sfx.cash(); addXP(Math.max(2, Math.round(n * .12))); if (G.money >= 2500) unlockAch('rich'); }
  if (why) toast(why);
}
function applyUpgradesToPlayer(){
  if (!P || !P_SPEC) return;
  const tLv = save.upg.turbo || 0, aLv = save.upg.armor || 0;
  const pBoost = G.buff === 'poha' ? 1.2 : 1.0;
  const hpMul = G.wrecked ? 0 : (G.hp < 35 ? .76 : 1.0);
  P.maxV = P_SPEC.maxV * (1 + tLv * .06) * pBoost * hpMul;
  P.acc = P_SPEC.acc * (1 + tLv * .08) * pBoost;
  P.armor = (P_SPEC.armor ?? 1) * Math.max(.35, 1 - aLv * .12);
  if (PM) attachNeonTo(PM, save.neon || 'none');
}
function addSkill(pts, label){
  if (pts <= 0) return;
  G.skMult = Math.min(10, (G.skT > 0 ? G.skMult : 0) + 1);
  G.skPts += Math.round(pts);
  G.skT = 4.6;
  const el = $('comboHud');
  if (el){ el.style.transform = 'scale(1.12)'; setTimeout(() => { el.style.transform = 'scale(1)'; }, 110); }
  if (label) toast(`${label} • 🔥 x${G.skMult}`, 1.7);
}
function stepCombo(dt){
  if (G.skT <= 0) return;
  G.skT -= dt;
  if (G.skT <= 0){
    const bonus = Math.round(G.skPts * G.skMult * (G.buff === 'swag' ? 2 : 1));
    if (bonus >= 15 && G.skMult >= 2){
      addMoney(bonus, `🔥 x${G.skMult} BHIYA COMBO BANKED! +₹${bonus}`);
      addXP(G.skMult * 8);
    }
    G.skPts = 0; G.skMult = 0; G.skT = 0;
  }
}
function breakCombo(){
  if (G.skT > 0 && G.skMult >= 2) toast(`💥 x${G.skMult} Combo toot gaya!`, 1.8);
  G.skPts = 0; G.skMult = 0; G.skT = 0;
}
function buyFood(f){
  if (!f) return;
  if (G.money < f.cost){ toast(`😅 ₹${f.cost} chahiye ${f.name} ke liye!`, 2.2); sfx.fail(); return; }
  G.money -= f.cost; save.money = G.money; G.dirty = true; sfx.jalebi();
  G.buff = f.buff; G.buffT = f.dur;
  if (f.buff === 'poha'){ repairCar(true); G.nitro = 1; }
  else if (f.buff === 'garadu'){ G.nitro = 1; }
  else if (f.buff === 'swag'){ clearWanted(); }
  applyUpgradesToPlayer();
  unlockAch('food');
  banner(`${f.emoji} ${f.name.toUpperCase()}!`, f.desc, 3.2);
}
const FLASH_EVENTS = [
  { id: 'speed', title: '⚡ SPEED BLITZ',   desc: 'Hit 125+ km/h anywhere!',       dur: 38, rw: 250 },
  { id: 'air',   title: '🚀 STUNT MANIA',   desc: 'Land a 14m+ Stunt Ramp jump!',  dur: 45, rw: 300 },
  { id: 'drift', title: '🔥 DRIFT KING',    desc: 'Score ₹50 in drifts!',          dur: 40, rw: 250 },
  { id: 'near',  title: '😎 BAL-BAL RUSH',  desc: 'Get 4 Near-Misses in traffic!', dur: 40, rw: 250 },
];
function stepLiveEvents(dt){
  if (G.mission){ if (G.evt){ G.evt = null; $('eventHud').classList.add('hidden'); } return; }
  if (!G.evt){
    G.evtCd -= dt;
    if (G.evtCd <= 0){
      const e = pick(FLASH_EVENTS);
      G.evt = { ...e, t: e.dur, prog: 0 };
      toast(`${e.title}: ${e.desc} (+₹${e.rw})`, 3.4); sfx.beep(true);
    }
    return;
  }
  G.evt.t -= dt;
  const kmh = G.onFoot ? 0 : Math.round(P.speed * 3.6);
  if (G.evt.id === 'speed' && kmh >= 125) finishLiveEvent(true);
  else if (G.evt.t <= 0) finishLiveEvent(false);
}
function progressLiveEvent(id, amt){
  if (!G.evt || G.evt.id !== id) return;
  G.evt.prog += amt;
  if ((id === 'air' && amt >= 14) || (id === 'drift' && G.evt.prog >= 50) || (id === 'near' && G.evt.prog >= 4)) finishLiveEvent(true);
}
function finishLiveEvent(won){
  if (!G.evt) return;
  const e = G.evt; G.evt = null; G.evtCd = 55;
  $('eventHud').classList.add('hidden');
  if (won){ addMoney(e.rw); addXP(45); sfx.pass(); banner(`${e.title} JEET GAYE!`, `Bhiya ek number! +₹${e.rw}`, 3.2); }
  else toast(`⏱️ ${e.title} khatam! Agli baar bhiya`, 2.2);
}
let garTab = 'upg';
function openGarage(){
  if (G.state !== 'drive' || G.mapOpen) return;
  G.garOpen = true; $('garOv').classList.remove('hidden');
  for (const k in keys) keys[k] = false; sfx.engine(0, 0, false);
  renderGarage();
}
function closeGarage(){
  if (!G.garOpen) return;
  G.garOpen = false; $('garOv').classList.add('hidden'); last = performance.now();
}
function renderGarage(){
  $('garCash').textContent = `💰 ₹${Math.floor(G.money).toLocaleString('en-IN')}  •  🏆 Lv.${getRank(save.xp).lv} ${getRank(save.xp).name}`;
  document.querySelectorAll('#garTabs .tbtn').forEach(b => b.classList.toggle('sel', b.dataset.gt === garTab));
  const box = $('garBody'); box.innerHTML = '';
  if (garTab === 'upg'){
    UPG_DEFS.forEach(u => {
      const lv = save.upg[u.id] || 0, max = lv >= u.costs.length, cost = max ? 0 : u.costs[lv];
      const row = document.createElement('div'); row.className = 'gitem';
      row.innerHTML = `<div><b>${u.name} (Lv ${lv}/${u.costs.length})</b><small>${u.desc}</small></div>`;
      const btn = document.createElement('button'); btn.className = 'gbtn' + (max ? ' max' : '');
      btn.textContent = max ? 'MAX ✓' : `₹${cost}`;
      if (!max) btn.onclick = () => {
        if (G.money < cost){ toast(`😅 ₹${cost} chahiye bhiya!`, 2); sfx.fail(); return; }
        G.money -= cost; save.money = G.money; save.upg[u.id] = lv + 1; persist();
        applyUpgradesToPlayer(); sfx.pass(); unlockAch('gar'); toast(`🔧 ${u.name} Lv.${lv + 1}!`, 2); renderGarage();
      };
      row.appendChild(btn); box.appendChild(row);
    });
    // Neon Underglow row
    const nrow = document.createElement('div'); nrow.className = 'gitem'; nrow.style.flexDirection = 'column'; nrow.style.alignItems = 'stretch';
    nrow.innerHTML = '<div><b>🌈 Neon Underglow</b><small>Raat mein Indore chamka do!</small></div>';
    const trow = document.createElement('div'); trow.className = 'trow'; trow.style.marginTop = '6px';
    NEON_STYLES.forEach(ns => {
      const owned = !!save.neonOwned[ns.id], eq = save.neon === ns.id;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tbtn' + (eq ? ' sel' : '');
      b.style.fontSize = '11px'; b.style.padding = '.3em .75em';
      b.textContent = owned ? ns.name : `${ns.name} ₹${ns.cost}`;
      b.onclick = () => {
        if (!owned){
          if (G.money < ns.cost){ toast(`😅 ₹${ns.cost} chahiye neon ke liye!`, 2); sfx.fail(); return; }
          G.money -= ns.cost; save.money = G.money; save.neonOwned[ns.id] = true; unlockAch('gar');
        }
        save.neon = ns.id; persist(); applyUpgradesToPlayer(); sfx.coin(); renderGarage();
      };
      trow.appendChild(b);
    });
    nrow.appendChild(trow); box.appendChild(nrow);
  } else if (garTab === 'rides'){
    DREAM_RIDES.forEach(dr => {
      const owned = !!save.owned[dr.kind];
      const row = document.createElement('div'); row.className = 'gitem';
      row.innerHTML = `<div><b>${dr.label}</b><small>${dr.desc}</small></div>`;
      const btn = document.createElement('button'); btn.className = 'gbtn' + (owned ? ' owned' : '');
      btn.textContent = owned ? 'SPAWN ▶' : `BUY ₹${dr.cost}`;
      btn.onclick = () => {
        if (!owned){
          if (G.money < dr.cost){ toast(`😅 ₹${dr.cost} chahiye ${dr.label} ke liye!`, 2.2); sfx.fail(); return; }
          G.money -= dr.cost; save.money = G.money; save.owned[dr.kind] = true; persist(); unlockAch('gar'); sfx.pass();
        }
        const pos = curPos(), { model, spec } = buildDrivable(dr.kind, dr.col);
        const car = new Car(model, spec); car.r = spec.r; car.off = spec.off;
        car.place(pos.x, pos.z, pos.th);
        if (P && !G.onFoot && !PARKED.some(v => v.car === P)){ P.isPlayer = false; PARKED.push({ car: P, spec: P_SPEC, hp: G.hp }); if (PARKED.length > 8){ const old = PARKED.shift(); scene.remove(old.car.m.root); } }
        switchIntoCar(car, spec, 100); closeGarage();
      };
      row.appendChild(btn); box.appendChild(row);
    });
  } else {
    const rk = getRank(save.xp);
    const pct = rk.next ? Math.round(((save.xp - rk.cur) / (rk.next - rk.cur)) * 100) : 100;
    const topTrap = Math.max(0, ...Object.values(save.traps || {}));
    const head = document.createElement('div'); head.className = 'gitem'; head.style.flexDirection = 'column'; head.style.alignItems = 'stretch';
    head.innerHTML = `<div><b>🏆 Lv.${rk.lv} ${rk.name}</b><small>XP: ${save.xp}${rk.next ? ' / ' + rk.next : ' (MAX)'} • 🚀 Best Jump: ${save.bestJump || 0}m • 📷 Top Trap: ${topTrap} km/h</small></div>`
      + `<div class="strack" style="margin-top:6px"><div class="sfill" style="width:${pct}%"></div></div>`;
    box.appendChild(head);
    ACHS.forEach(a => {
      const done = !!save.ach[a.id];
      const row = document.createElement('div'); row.className = 'ach' + (done ? ' done' : '');
      row.innerHTML = `<span>${a.icon} <b>${a.name}</b> — <span style="color:#d6c09e">${a.desc}</span></span><span style="font-weight:900;color:${done ? '#7dff8a' : '#ffd54f'}">${done ? '✓ DONE' : '+₹' + a.rw}</span>`;
      box.appendChild(row);
    });
  }
}

// ============================== INPUT ==============================
const keys = {};
const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'hb', ShiftLeft: 'nitro', ShiftRight: 'nitro', KeyN: 'nitro' };
addEventListener('keydown', e => {
  const k = KEYMAP[e.code]; if (k){ keys[k] = true; e.preventDefault(); }
  if (e.repeat) return;
  if (e.code === 'KeyM'){ action('map'); return; }
  if (e.code === 'KeyU'){ if (G.garOpen) closeGarage(); else openGarage(); return; }
  if (e.code === 'Escape'){
    if (G.garOpen){ closeGarage(); return; }
    if (!$('optOv').classList.contains('hidden')){ $('optOv').classList.add('hidden'); return; }
    if (!$('ctrlOv').classList.contains('hidden')){ $('ctrlOv').classList.add('hidden'); return; }
    if (G.mapOpen){ closeMap(); return; }
  }
  if (G.garOpen) return;
  if (e.code === 'Space' && G.onFoot){ action('punch'); return; }
  if (e.code === 'KeyJ') action('punch'); if (e.code === 'KeyK' || e.code === 'KeyQ') action('kick');
  if (e.code === 'KeyH') action('horn'); if (e.code === 'KeyC') action('cam'); if (e.code === 'KeyE' || e.code === 'Enter') action('act');
  if (e.code === 'KeyF') action('exit'); if (e.code === 'KeyB') action('bribe');
  if (e.code === 'KeyP' || e.code === 'Escape') action('pause'); if (e.code === 'KeyR') action('reset'); if (e.code === 'KeyT') action('time'); if (e.code === 'KeyG') action('radio');
  if (e.code === 'KeyV') { const m = sfx.toggleMute(); toast(m ? '🔇 Awaaz band' : '🔊 Awaaz chalu'); }
});
addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k){ keys[k] = false; e.preventDefault(); } });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
document.querySelectorAll('#touch .tb').forEach(el => {
  const k = el.dataset.k, a = el.dataset.a;
  const down = e => { e.preventDefault(); el.classList.add('on'); if (k) keys[k] = true; if (a) action(a); try { el.setPointerCapture && el.setPointerCapture(e.pointerId); } catch(_){} };
  const up = e => { e.preventDefault(); el.classList.remove('on'); if (k) keys[k] = false; };
  el.addEventListener('pointerdown', down); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
  el.addEventListener('contextmenu', e => e.preventDefault());
});
const TIME_MODES = [['day', '☀️ Din'], ['night', '🌙 Raat'], ['auto', '🔄 Auto']];
function applyTimeMode(mode, silent){
  if (!TIME_MODES.some(t => t[0] === mode)) mode = 'day';
  WORLD.mode = mode; save.timeMode = mode; persist();
  if (mode === 'day'){ WORLD.hour = 11.5; WORLD.frozen = true; }
  else if (mode === 'night'){ WORLD.hour = 21.5; WORLD.frozen = true; }
  else { WORLD.frozen = false; if (WORLD.hour < 6 || WORLD.hour > 20) WORLD.hour = 11.0; }
  document.querySelectorAll('.tbtn[data-tm]').forEach(b => b.classList.toggle('sel', b.dataset.tm === mode));
  if (P){ updateWorld(0, curPos()); updateHeadlights(); }
  if (!silent) toast(mode === 'day' ? '☀️ Din ka samay' : mode === 'night' ? '🌙 Raat ka mahaul' : '🔄 Din-Raat Auto', 1.5);
}
function cycleTimeMode(){
  const i = TIME_MODES.findIndex(t => t[0] === WORLD.mode);
  applyTimeMode(TIME_MODES[(i + 1) % TIME_MODES.length][0]);
}
const WEATHER_MODES = [['clear', '☀️ Clear'], ['rain', '🌧️ Rain']];
function applyWeatherMode(mode, silent){
  if (mode !== 'rain') mode = 'clear';
  WORLD.weatherMode = mode; save.weatherMode = mode; persist();
  WORLD.rainTarget = mode === 'rain' ? .85 : 0;
  if (mode === 'clear'){ WORLD.rainK = 0; WORLD.wet = 0; }
  document.querySelectorAll('.wbtn').forEach(b => b.classList.toggle('sel', b.dataset.wm === mode));
  if (P) updateWorld(0, curPos());
  if (!silent) toast(mode === 'rain' ? '🌧️ Barish chalu! Gaadi dhire chalao' : '☀️ Mausam saaf hai bhiya', 1.6);
}
function bribePolice(){
  if (G.wanted <= 0 || (G.mission && G.mission.id === 'cops')) return;
  const cost = G.wanted * 200;
  if (G.money < cost){ toast(`😅 Paisa kam hai bhiya! ₹${cost} chahiye chai-paani ke liye`, 2.8); sfx.fail(); return; }
  G.money -= cost; save.money = G.money; persist(); sfx.cash();
  unlockAch('bribe');
  clearWanted(`💸 "Chai-paani ho gaya bhiya (-₹${cost}), jao ab!" — Police chali gayi 😎`);
}
function findNearVehicle(){
  let best = null, bd = 5.4;
  for (const v of PARKED){ const d = Math.hypot(v.car.x - FOOT.x, v.car.z - FOOT.z); if (d < bd){ bd = d; best = { src: 'parked', v, name: v.spec.name }; } }
  for (const c of COPS){ if (!c.active) continue; const d = Math.hypot(c.x - FOOT.x, c.z - FOOT.z); if (d < bd){ bd = d; best = { src: 'cop', c, name: 'Police SUV 🚓' }; } }
  for (const t of TRAFFIC){ if (!t.spawned) continue; const d = Math.hypot(t.x - FOOT.x, t.z - FOOT.z); if (d < bd + (t.type === 'bus' ? 2.5 : 0)){ bd = d; const sp = VEH_SPECS[t.type === 'car' ? 'sedan' : t.type]; best = { src: 'traffic', t, name: sp ? sp.name : 'Car 🚗' }; } }
  for (const cw of COWS){ if (!cw.ok || cw.hit > 0) continue; const d = Math.hypot(cw.x - FOOT.x, cw.z - FOOT.z); if (d < bd){ bd = d; best = { src: 'cow', c: cw, name: 'Gau Mata Express 🐄' }; } }
  return best;
}
function attachHeadlightsTo(model){
  if (!HEAD.spot) return;
  model.root.add(HEAD.spot); model.root.add(HEAD.spot.target);
  if (HEAD.glowMesh) model.root.add(HEAD.glowMesh);
}
function switchIntoCar(car, spec, hp){
  P = car; PM = car.m; P_SPEC = spec; P.isPlayer = true;
  if (PM.rider) PM.rider.visible = true;
  G.hp = hp ?? 100; G.wrecked = G.hp <= 0;
  applyUpgradesToPlayer();
  attachHeadlightsTo(PM);
  FOOT.model.root.visible = false; G.onFoot = false; CAM.init = false;
  toast(`${spec.name} — ${spec.trait || ''}`, 2.4);
}
function toggleVehicle(){
  if (G.vehCd > 0) return;
  if (G.mission && G.mission.id === 'race'){ toast('Race ke beech mein mat utro bhiya! 🏁'); return; }
  G.vehCd = .35;
  if (!G.onFoot){
    if (G.mission && G.mission.id === 'auto'){
      const earned = G.mission.earned || 0;
      endMission(earned > 0, '🛺 AUTO SHIFT KHATAM', earned > 0 ? `Badiya kamai bhiya! Total: ₹${earned}` : 'Phir kabhi sawari uthana bhiya!');
    }
    // Exit current car
    P.vx *= .15; P.vz *= .15; P.vf = P.vl = P.speed = 0; P.isPlayer = false;
    if (P.m && P.m.rider) P.m.rider.visible = false;
    if (!PARKED.some(v => v.car === P)) PARKED.push({ car: P, spec: P_SPEC, hp: G.hp });
    if (PARKED.length > 8){ const old = PARKED.shift(); disposeVehicleModel(old.car.m); }
    const fx = Math.sin(P.th), fz = Math.cos(P.th), lx = fz, lz = -fx;
    let ex = P.x + lx * 2.2, ez = P.z + lz * 2.2;
    if (pointBlocked(ex, ez)){ ex = P.x - lx * 2.2; ez = P.z - lz * 2.2; }
    FOOT.x = ex; FOOT.z = ez; FOOT.y = groundAt(ex, ez); FOOT.th = P.th; FOOT.vx = FOOT.vz = FOOT.speed = 0;
    FOOT.model.root.visible = true; FOOT.model.sync(FOOT.x, FOOT.y, FOOT.z, FOOT.th, 0, G.t);
    G.onFoot = true; CAM.init = false; sfx.engine(0, 0, false); sfx.screech(0);
    toast('🚶 Gaadi se utar gaye! Dusri gaadi ya cow ke paas jaake F dabao', 2.8);
  } else {
    const nv = findNearVehicle();
    if (!nv){ toast('Paas mein koi gaadi ya cow nahi hai bhiya! 🚶', 1.8); return; }
    if (nv.src === 'parked'){
      PARKED = PARKED.filter(v => v !== nv.v);
      switchIntoCar(nv.v.car, nv.v.spec, nv.v.hp);
    } else if (nv.src === 'cow'){
      const cw = nv.c, { model, spec } = buildDrivable('cow');
      const car = new Car(model, spec); car.r = spec.r; car.off = spec.off;
      car.place(cw.x, cw.z, cw.th); cw.ok = false; cw.x = 9999; cw.z = 9999;
      switchIntoCar(car, spec, 100); sfx.moo(); unlockAch('cow');
      toast('🐄 Mooo! Gau Mata Express pe sawari shuru bhiya! (H = Moo)', 3.0);
    } else if (nv.src === 'traffic'){
      const t = nv.t, col = t.col ?? (t.type === 'car' ? TCOLS[t.idx % TCOLS.length] : 0xffffff);
      const { model, spec } = buildDrivable(t.type, col);
      const car = new Car(model, spec); car.r = spec.r; car.off = spec.off;
      car.place(t.x, t.z, t.th); t.spawned = false;
      switchIntoCar(car, spec, 100);
      addHeat(45, `😎 ${spec.name} le li! ${spec.trait}`);
    } else if (nv.src === 'cop'){
      const c = nv.c, { model, spec } = buildDrivable('police', 0xf5f5f5);
      const car = new Car(model, spec); car.r = spec.r; car.off = spec.off;
      car.place(c.x, c.z, c.th); c.active = false; c.m.root.visible = false;
      switchIntoCar(car, spec, 100);
      addHeat(100, `🚨 ${spec.name} le bhage! ${spec.trait}`);
    }
  }
}
function doMelee(type){
  if (!G.onFoot || FOOT.atk.t > .08) return;
  FOOT.atk.type = type; FOOT.atk.dur = type === 'kick' ? .36 : .28; FOOT.atk.t = FOOT.atk.dur; FOOT.atk.side = -FOOT.atk.side;
  if (type === 'kick') sfx.kick(); else sfx.punch();
  // small forward lunge
  const lx = FOOT.x + Math.sin(FOOT.th) * .32, lz = FOOT.z + Math.cos(FOOT.th) * .32;
  if (!pointBlocked(lx, lz)){ FOOT.x = lx; FOOT.z = lz; }
  meleeHitPeds(FOOT.x, FOOT.z, FOOT.th, type, (evt, p) => {
    CAM.shake = Math.max(CAM.shake, type === 'kick' ? .28 : .16);
    debris.burst(p.x, 1.15, p.z, 5, 0xffd54f, false);
    if (evt === 'ko'){ addMoney(20, '🥊 Knockout bhiya! +₹20'); addSkill(20); unlockAch('ko'); sfx.yell(); addHeat(55); }
    else if (evt === 'fall'){ sfx.yell(); toast(pick(['🤕 Gir gaya bhiya!', '💥 Ek hi laat mein dher!'])); addHeat(35); }
    else if (evt === 'fight'){ sfx.yell(); toast(pick(['🥊 "Haath kaise lagaya be?! Aaja!" 😡', '🥊 "Indori se panga?! Ab tu dekh!"', '🥊 "Ruk saale, abhi batata hoon!"'])); addHeat(30); }
    else { sfx.yell(); toast(pick(['🏃 "Bhago re! Pagal ho gaya bhiya!"', '🏃 "Bachao! Maar raha hai!"'])); addHeat(25); }
  });
}
function onPedPunch(p){
  if (!G.onFoot) return;
  sfx.punch(); CAM.shake = Math.max(CAM.shake, .22);
  FOOT.hp = Math.max(0, FOOT.hp - 12); FOOT.hurtCd = 4;
  toast(pick(['👊 "Le bhiya! Aur panga lega?"', '👊 Ouch! Mukka pad gaya!']), 1.6);
  if (FOOT.hp <= 0){
    FOOT.hp = 100;
    for (const q of PEDS) if (q.phase === 'fight') q.phase = 'walk';
    banner('🤕 BHIYA PIT GAYE!', 'Thoda chai piyo, phir wapas lado!', 3.2); sfx.fail();
  }
}
function stepOnFoot(dt){
  FOOT.atk.t = Math.max(0, FOOT.atk.t - dt);
  if (FOOT.hurtCd > 0) FOOT.hurtCd -= dt;
  else if (FOOT.hp < 100) FOOT.hp = Math.min(100, FOOT.hp + dt * 4);
  const turn = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  FOOT.th -= turn * 2.8 * dt;
  const fwd = (keys.up ? 1 : 0) - (keys.down ? .65 : 0);
  const maxS = keys.nitro ? 9.5 : 5.2;
  const fx = Math.sin(FOOT.th), fz = Math.cos(FOOT.th);
  const sp = fwd * maxS;
  FOOT.vx = fx * sp; FOOT.vz = fz * sp; FOOT.speed = Math.abs(sp);
  const nx = clamp(FOOT.x + FOOT.vx * dt, -EDGE, EDGE), nz = clamp(FOOT.z + FOOT.vz * dt, -EDGE, EDGE);
  if (!pointBlocked(nx, FOOT.z) && !inWater(nx, FOOT.z)) FOOT.x = nx;
  if (!pointBlocked(FOOT.x, nz) && !inWater(FOOT.x, nz)) FOOT.z = nz;
  FOOT.y = lerp(FOOT.y, groundAt(FOOT.x, FOOT.z), Math.min(1, dt * 14));
  FOOT.model.sync(FOOT.x, FOOT.y, FOOT.z, FOOT.th, FOOT.speed, G.t, FOOT.atk);
  nearVeh = findNearVehicle();
}
function openMap(){
  if (G.state !== 'drive') return;
  G.mapOpen = true; $('mapOv').classList.remove('hidden');
  for (const k in keys) keys[k] = false; sfx.engine(0, 0, false); sfx.screech(0);
  drawBigMap();
}
function closeMap(){
  if (!G.mapOpen) return;
  G.mapOpen = false; $('mapOv').classList.add('hidden'); last = performance.now();
}
function drawBigMap(){
  const cv = $('bigMap'), g = cv.getContext('2d');
  g.clearRect(0, 0, 800, 800);
  g.drawImage(MMS, 0, 0);
  if (WORLD.nightK > .3){ g.fillStyle = `rgba(0,10,40,${WORLD.nightK * .25})`; g.fillRect(0, 0, 800, 800); }
  // Upright Kanh River label
  g.save(); g.translate(-56 + 400, 130 + 400); g.rotate(-1.48);
  g.font = 'italic bold 14px Trebuchet MS, sans-serif'; g.fillStyle = '#7ec8ff'; g.textAlign = 'center';
  g.fillText('KANH RIVER', 0, 0); g.restore();
  // GPS route
  const pos = curPos();
  if (G.gps && G.gps.length){ g.strokeStyle = '#d500f9'; g.lineWidth = 8; g.lineJoin = 'round'; g.beginPath(); g.moveTo(pos.x + 400, pos.z + 400); for (const [x, z] of G.gps) g.lineTo(x + 400, z + 400); g.stroke(); }
  // Stunt ramps, Speed traps & Street food stalls
  g.font = '18px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const r of STUNT_RAMPS){ g.fillText('🚀', r.x + 400, r.z + 400); }
  for (const s of SPEED_TRAPS){ g.fillText('📷', s.x + 400, s.z + 400); }
  for (const f of FOOD_STALLS){ const fx2 = f.x + 400, fz2 = f.z + 400; g.fillStyle = 'rgba(20,90,40,.8)'; g.beginPath(); g.arc(fx2, fz2, 13, 0, 7); g.fill(); g.fillText(f.emoji, fx2, fz2 + 1); }
  // Parked cars
  g.font = '20px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const v of PARKED){ const px = v.car.x + 400, pz = v.car.z + 400; g.fillStyle = 'rgba(0,180,255,.75)'; g.beginPath(); g.arc(px, pz, 12, 0, 7); g.fill(); g.fillText(v.spec.kind === 'cow' ? '🐄' : v.spec.kind === 'auto' ? '🛺' : v.spec.kind === 'bus' ? '🚌' : '🚗', px, pz + 1); }
  // Missions
  g.font = '24px sans-serif';
  for (const m of MISSIONS){ const mx = m.x + 400, mz = m.z + 400; g.fillStyle = 'rgba(0,0,0,.72)'; g.beginPath(); g.arc(mx, mz, 18, 0, 7); g.fill(); g.fillText(m.emoji, mx, mz + 1); }
  // Area labels (drawn above icons & offset when close to a mission pin so they never collide)
  g.font = 'bold 15px Trebuchet MS, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 4; g.strokeStyle = 'rgba(10,16,24,.92)'; g.fillStyle = '#f8fafc';
  for (const [t, x, z] of MMLABELS){
    const nearM = MISSIONS.some(m => Math.hypot(m.x - x, m.z - z) < 34);
    const ly = z + 400 + (nearM ? 26 : 0);
    g.strokeText(t, x + 400, ly); g.fillText(t, x + 400, ly);
  }
  // Cops
  for (const c of COPS) if (c.active){ g.fillStyle = '#ff1744'; g.beginPath(); g.arc(c.x + 400, c.z + 400, 10, 0, 7); g.fill(); }
  // Custom waypoint or mission dest
  const tx = DEST.on ? DEST.x : (G.wp ? G.wp[0] : null), tz = DEST.on ? DEST.z : (G.wp ? G.wp[1] : null);
  if (tx !== null){ g.fillStyle = '#ffeb3b'; g.strokeStyle = '#000'; g.lineWidth = 3; g.beginPath(); g.arc(tx + 400, tz + 400, 12, 0, 7); g.fill(); g.stroke(); g.font = '24px sans-serif'; g.fillText('📍', tx + 400, tz + 382); }
  // Player arrow
  g.save(); g.translate(pos.x + 400, pos.z + 400); g.rotate(Math.atan2(Math.sin(pos.th), -Math.cos(pos.th)));
  g.fillStyle = '#7dff8a'; g.strokeStyle = '#000'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -16); g.lineTo(11, 12); g.lineTo(0, 6); g.lineTo(-11, 12); g.closePath(); g.fill(); g.stroke(); g.restore();
}
function action(a){
  if (a === 'map'){ if (G.mapOpen) closeMap(); else openMap(); return; }
  if (G.mapOpen || G.garOpen) return;
  if (G.state === 'pause' && a === 'pause'){ resume(); return; }
  if (G.state !== 'drive') return;
  if (a === 'punch') doMelee('punch');
  else if (a === 'kick') doMelee('kick');
  else if (a === 'horn' && !G.onFoot){ if (P_SPEC.kind === 'cow' || P_SPEC.kind === 'goldcow'){ sfx.moo(); toast(P_SPEC.kind === 'goldcow' ? '✨🐄 GOLDEN MOOOOO!!' : '🐄 MOOOOO!!', 1.2); } else { sfx.horn(); hornScare(); } }
  else if (a === 'cam'){ CAM.mode = (CAM.mode + 1) % 3; toast(['🎥 Peeche se', '🎥 Door se', '🎥 Driver ki seat'][CAM.mode], 1.2); }
  else if (a === 'act'){ if (nearFood) buyFood(nearFood); else tryStartMission(); }
  else if (a === 'exit') toggleVehicle();
  else if (a === 'bribe') bribePolice();
  else if (a === 'pause') pauseGame();
  else if (a === 'reset' && !G.onFoot) resetCar();
  else if (a === 'time') cycleTimeMode();
  else if (a === 'radio') cycleRadio();
}
function applyRadio(idx, silent){
  const i = sfx.setRadio(idx);
  save.radio = i; persist();
  const st = RADIO_STATIONS[i], el = $('radio');
  if (el){ el.textContent = st.name; el.classList.toggle('off', !st.bpm); }
  if (!silent) toast(st.bpm ? `${st.name} 🎶 (G se badlo)` : '🔇 Radio band kar diya', 1.8);
}
function cycleRadio(){ applyRadio((save.radio ?? 0) + 1); }
function hornScare(){
  if (typeof hornScatter === 'function' && hornScatter(P.x, P.z)){ sfx.moo(); toast('🐄 "Hatt re!" — Gau mata side ho gayi', 1.6); }
  for (const t of TRAFFIC){
    if (!t.spawned) continue;
    const dx = t.x - P.x, dz = t.z - P.z;
    if (dx * dx + dz * dz < 480){ if (Math.random() < .55) setTimeout(() => sfx.horn(), 260 + Math.random() * 480); break; }
  }
}
function resetCar(silent){
  let bestD = 1e18, bx = P.x, bz = P.z, bdx = 1, bdz = 0;
  for (let i = 0; i < EDGES.length; i++){
    const e = EDGES[i], a = NODES[e[0]], b = NODES[e[1]];
    const vx = b[0] - a[0], vz = b[1] - a[1], l2 = vx * vx + vz * vz;
    const t = l2 > 0 ? clamp(((P.x - a[0]) * vx + (P.z - a[1]) * vz) / l2, .08, .92) : .5;
    const qx = a[0] + t * vx, qz = a[1] + t * vz, d2 = (P.x - qx) ** 2 + (P.z - qz) ** 2;
    if (d2 < bestD){ bestD = d2; const L = Math.sqrt(l2) || 1; bx = qx; bz = qz; bdx = vx / L; bdz = vz / L; }
  }
  const fx = Math.sin(P.th), fz = Math.cos(P.th);
  if (fx * bdx + fz * bdz < 0){ bdx = -bdx; bdz = -bdz; }
  P.place(clamp(bx + bdz * 4, -394, 394), clamp(bz - bdx * 4, -394, 394), Math.atan2(bdx, bdz));
  CAM.init = false;
  if (G.wrecked || G.hp < 50) repairCar(false);
  else if (!silent) toast('🔧 Gaadi seedhi kar di bhiya');
}
function damageCar(amt, x, z){
  if (amt <= 0 || G.wrecked) return;
  G.hp = Math.max(0, G.hp - amt * (P.armor ?? P_SPEC.armor ?? 1));
  if (PM && PM.dmg) PM.dmg.apply(G.hp, P);
  applyUpgradesToPlayer();
  if (G.hp <= 0 && !G.wrecked){
    G.wrecked = true; P.maxV = 0; sfx.crash(24); CAM.shake = .9;
    debris.burst(x ?? P.x, P.y + .7, z ?? P.z, 22, CAR_COLORS[save.color] || 0xc81d25, false);
    banner('💥 GAADI TOOT GAYI!', isTouch ? 'Repair button tap karo!' : 'R dabao ya Repair click karo', 4);
  }
}
function repairCar(free){
  const cost = (!free && G.money >= 100) ? 100 : 0;
  if (cost){ G.money -= cost; save.money = G.money; G.dirty = true; }
  G.hp = 100; G.wrecked = false; applyUpgradesToPlayer();
  if (PM && PM.dmg) PM.dmg.reset();
  if (!free) toast(cost ? `🔧 Gaadi repair ho gayi! (-₹${cost})` : '🔧 Mechanic ne free mein theek kar di!');
}
function addHeat(amount, msg){
  if (G.mission && (G.mission.id === 'race' || G.mission.id === 'cops')) return;
  if (G.buff === 'swag'){ if (msg) toast('🥣 Indori Swag! Police ne ignore kar diya 😎', 1.8); return; }
  if (!G.onFoot && P_SPEC.kind === 'vip' && G.wanted === 0 && amount < 110){ toast('👑 VIP Gaadi! Police ne salute mara 🫡', 1.8); return; }
  const prev = G.wanted;
  G.heat += amount; G.evade = 0;
  const target = Math.min(3, Math.floor(G.heat / 100));
  if (target > G.wanted){
    G.wanted = target;
    const need = Math.min(LOWQ ? 2 : 3, G.wanted);
    for (let i = 0; i < COPS.length; i++){
      if (i < need && !COPS[i].active){ COPS[i].active = true; COPS[i].m.root.visible = true; COPS[i].route = null; COPS[i].rt = 0; spawnCop(COPS[i], 75 + i * 25); }
    }
    toast(msg || `🚨 POLICE PEECHE PAD GAYI! ${'★'.repeat(G.wanted)}`, 3);
    if (prev === 0) sfx.beep(true);
  } else if (msg) toast(msg, 2.5);
}
function clearWanted(msg){
  G.wanted = 0; G.heat = 0; G.evade = 0; G.bust = 0;
  if (!G.mission || G.mission.id !== 'cops'){
    COPS.forEach(c => { c.active = false; c.m.root.visible = false; });
    setTxt('stars', '');
  }
  if (msg) toast(msg, 3);
}
function updateWanted(dt){
  if (G.wanted <= 0 || (G.mission && G.mission.id === 'cops')) return;
  const pos = curPos();
  let minD = 1e9;
  for (const c of COPS) if (c.active) minD = Math.min(minD, Math.hypot(c.x - pos.x, c.z - pos.z));
  if (minD < 8.5 && (pos.speed < 6 || G.wrecked || G.onFoot)) G.bust += dt / 2.5; else G.bust = Math.max(0, G.bust - dt * .45);
  if (minD > 155) G.evade += dt; else G.evade = 0;
  const blink = G.evade > 2 && ((G.t * 4 | 0) % 2);
  setTxt('stars', blink ? '' : '★'.repeat(G.wanted));
  if (G.bust >= 1){
    const fine = Math.min(300, G.money); G.money -= fine; save.money = G.money; persist();
    clearWanted();
    if (G.onFoot){
      PARKED = PARKED.filter(v => v.car !== P);
      FOOT.model.root.visible = false; G.onFoot = false; P.isPlayer = true;
    }
    repairCar(true); resetCar(true);
    banner('BUSTED! 👮', `Police ne pakad liya! Challan: -₹${fine}`, 4); sfx.fail();
  } else if (G.evade >= 10){
    clearWanted('😎 Police ko chakma de diya! Wanted khatam!'); sfx.pass();
  }
}
function onPedHit(p, spd, sev){
  sfx.yell(); sfx.crash(Math.min(18, 4 + spd * .7)); CAM.shake = Math.min(.6, .12 + spd * .028);
  debris.burst(p.x, .7, p.z, 4 + sev * 4, 0xd8c8b0, false);
  // kinetic energy scaling: low bump = minor scuff, high speed hood-wrap = windshield/hood dent
  damageCar(sev === 2 ? 15 : sev === 1 ? 7 : 2.5, p.x, p.z);
  const heat = sev === 2 ? 200 : sev === 1 ? 100 : 65;
  const msg = sev === 2 ? '🚨 BADA ACCIDENT! Ambulance aur Police dono aa rahi hain!'
    : sev === 1 ? pick(['🚑 Arre bhiya, aadmi ko thok diya! Police aa rahi hai!', '🤕 Bhiya dhyan se! Chot lag gayi, police bula li!'])
    : '🤕 Arre bhiya! Takkar lag gayi, gir gaya bechara!';
  addHeat(heat, msg);
}
function onCowHit(c, spd){
  sfx.moo(); sfx.crash(Math.min(22, 8 + spd * .9)); CAM.shake = Math.min(.85, .25 + spd * .035);
  debris.burst(c.x, .8, c.z, 12, CAR_COLORS[save.color] || 0xc81d25, false);
  // 450kg cow deals heavy front-end damage!
  damageCar(clamp(10 + spd * 1.1, 12, 32), c.x, c.z);
  addHeat(spd > 12 ? 160 : 100, pick(['🐄 Gau mata ko thok diya bhiya! Gaadi ka aage ka bura haal ho gaya!', '🐄 Mooo! Police aa rahi hai bhiya!']));
}

// ============================== MISSIONS ==============================
const DESTS = [
  ['Sarafa — Joshi ji ki dukaan', -145, 55],
  ['Palasia Square', 65, -20],
  ['Vijay Nagar — Sharma ji ka office', 250, -265],
  ['Annapurna Mandir', -205, 230],
  ['Meghdoot Garden', 185, -295],
  ['Khajrana Ganesh Mandir', 295, -20],
  ['Bhawarkuan Square', -25, 255],
  ['C21 / Malhar Mall', 195, -195],
  ['Bengali Square', 280, 115],
  ['Airport Road / Super Corridor', -295, -245],
];
const MISSIONS = [
  { id: 'poha', name: 'Zomata / Swiggy', emoji: '🛵', x: 112, z: -52, color: 0xff5252, desc: 'Zomata / Swiggy order deliver karo! (2W pe +₹100 bonus)' },
  { id: 'blinkit', name: 'Blinkit 8-Min', emoji: '⚡', x: 165, z: -10, color: 0xf8cb46, desc: '8 min mein Blinkit order pahuchao — late hue toh ₹0!' },
  { id: 'race', name: 'Pappu se Race', emoji: '🏁', x: -105, z: -20, color: 0x40c4ff, desc: '2 lap Indore circuit — Pappu ko harao!' },
  { id: 'cops', name: 'Challan se Bhaago', emoji: '🚨', x: 248, z: -262, color: 0xff1744, desc: 'Vijay Nagar police se bach ke dikhao!' },
];
const FOOD_ITEMS = ['Poha-Jalebi 🍛', 'Garadu Chaat 🌶️', 'Bhutte ka Kees 🌽', 'Indori Kachori 🥟', 'Sabudana Khichdi 🥣', 'Dal Bafla Thali 🍽️', 'Shikanji & Rabdi 🥛'];
const BLINKIT_ITEMS = ['Amul Milk & Bread 🥛', 'Ratlami Sev & Chips 🥨', 'Ice Cream & Cold Drink 🍦', 'Maggi & Masala Pack 🍜', 'Phone Charger & Cells 🔋', 'Fresh Sabzi & Dhaniya 🥬', 'Chai Patti & Adrak ☕'];
const AUTO_PAX = (() => {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 });
  const body = new THREE.Mesh(mergeParts([
    { g: at(boxG(.42, .48, .24), 0, .24, 0), c: 0x00897b },
    { g: at(new THREE.SphereGeometry(.14, 8, 6), 0, .62, 0), c: 0xb07546 },
    { g: at(new THREE.SphereGeometry(.15, 8, 5, 0, Math.PI * 2, 0, Math.PI * .55), 0, .64, -.01), c: 0x1a1410 },
  ]), m);
  g.add(body); g.position.set(0, .96, -.66); g.visible = false;
  return g;
})();
function setAutoPax(on){
  if (AUTO_PAX.parent) AUTO_PAX.parent.remove(AUTO_PAX);
  AUTO_PAX.visible = !!on;
  if (on && PM && PM.body) PM.body.add(AUTO_PAX);
}
function curbsidePt(x, z){
  // Find nearest road edge to (x,z) and offset to sidewalk / building corner (clear of center road & buildings)
  let bestE = EDGES[0], bestD = 1e18, bestT = .5;
  for (let i = 0; i < EDGES.length; i++){
    const e = EDGES[i], a = NODES[e[0]], b = NODES[e[1]];
    const vx = b[0] - a[0], vz = b[1] - a[1], l2 = vx * vx + vz * vz || 1;
    const t = clamp(((x - a[0]) * vx + (z - a[1]) * vz) / l2, 0, 1);
    const qx = a[0] + t * vx, qz = a[1] + t * vz, d2 = (x - qx) ** 2 + (z - qz) ** 2;
    if (d2 < bestD){ bestD = d2; bestE = e; bestT = t; }
  }
  const a = NODES[bestE[0]], b = NODES[bestE[1]];
  const vx = b[0] - a[0], vz = b[1] - a[1], L = Math.hypot(vx, vz) || 1, ux = vx / L, uz = vz / L, nx = -uz, nz = ux;
  const hw = (bestE[2] === 'ab' || bestE[2] === 'ring') ? 9.5 : 8;
  // Step ~18m along the road away from intersection center so drop-off is right at the corner sidewalk!
  const s = clamp(bestT * L, Math.min(18, L * .3), Math.max(L - 18, L * .7));
  const bx = a[0] + ux * s, bz = a[1] + uz * s;
  for (const off of [hw + 1.8, -(hw + 1.8), hw + .4, -(hw + .4)]){
    const cx = clamp(bx + nx * off, -390, 390), cz = clamp(bz + nz * off, -390, 390);
    if (!pointBlocked(cx, cz) && minRiverDist(cx, cz) > 9.5) return [cx, cz];
  }
  return [bx + nx * (hw - 1), bz + nz * (hw - 1)];
}
function pickAutoPickup(){
  let best = null;
  for (let k = 0; k < 35; k++){
    const n = NODES[Math.floor(Math.random() * NODES.length)];
    const d = Math.hypot(n[0] - P.x, n[1] - P.z);
    if (d > 55 && d < 210){ const [cx, cz] = curbsidePt(n[0], n[1]); best = [n[2] + ' Corner', cx, cz]; break; }
  }
  if (!best){ const d = pick(DESTS); best = [d[0], d[1], d[2]]; }
  return best;
}
function markerMesh(color, r, h){
  const g = new THREE.CylinderGeometry(r, r, h, 28, 1, true); g.translate(0, h / 2, 0);
  const t = tex(cnv(4, 64, (c) => { const gr = c.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); c.fillStyle = gr; c.fillRect(0, 0, 4, 64); }), false);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, map: t, transparent: true, opacity: .42, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.renderOrder = 4; return m;
}
const EMOJI_TEX = new Map();
function emojiTex(e){
  if (!EMOJI_TEX.has(e)) EMOJI_TEX.set(e, new THREE.CanvasTexture(cnv(128, 128, g => { g.font = '96px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 64, 72); })));
  return EMOJI_TEX.get(e);
}
function emojiSprite(e, s){ const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(e), depthTest: false, fog: false })); sp.scale.setScalar(s || 2.6); sp.renderOrder = 5; return sp; }
const DEST = { mesh: null, x: 0, z: 0, on: false, sprite: null };
function setupMarkers(){
  // Snap all delivery & drop-off destinations to curbside / building corners (never middle of the road!)
  for (const d of DESTS){ const [cx, cz] = curbsidePt(d[1], d[2]); d[1] = cx; d[2] = cz; }
  for (const m of MISSIONS){ const g = new THREE.Group(); g.add(markerMesh(m.color, 2.4, 2.6)); const sp = emojiSprite(m.emoji); sp.position.y = 4.2; g.add(sp); g.position.set(m.x, 0, m.z); scene.add(g); m.obj = g; m.sp = sp; }
  DEST.mesh = markerMesh(0xffeb3b, 3.2, 9); scene.add(DEST.mesh); DEST.mesh.visible = false;
  DEST.sprite = emojiSprite('📍', 3); scene.add(DEST.sprite); DEST.sprite.visible = false;
}
function setDest(x, z, emoji){ DEST.x = x; DEST.z = z; DEST.on = true; DEST.mesh.visible = true; DEST.mesh.position.set(x, 0, z); DEST.sprite.visible = true; DEST.sprite.position.set(x, 10, z); if (emoji){ DEST.sprite.material.map = emojiTex(emoji); DEST.sprite.material.needsUpdate = true; } }
function clearDest(){ DEST.on = false; DEST.mesh.visible = false; DEST.sprite.visible = false; }
let nearMission = null;
function missionProximity(){
  nearMission = null;
  if (G.mission || G.markerCd > 0) return;
  for (const m of MISSIONS){ const d = Math.hypot(P.x - m.x, P.z - m.z); if (d < 7) nearMission = m; }
}
function tryStartMission(){
  if (G.mission || G.onFoot) return;
  if (nearMission){
    if (P.speed > 9){ toast('Pehle gaadi roko bhiya! 🛑'); return; }
    startMission(nearMission.id); return;
  }
  // Instant Auto Sawari when driving an Auto Rickshaw!
  if (P_SPEC.kind === 'auto'){ startMission('auto'); return; }
  // Instant Zomata / Swiggy / Blinkit order ping when riding a 2-wheeler!
  if (IS_2W(P_SPEC.kind)){ startMission(Math.random() < .4 ? 'blinkit' : 'poha'); return; }
}
function startMission(id){
  if (id !== 'auto' && !MISSIONS.find(q => q.id === id)) return;
  if (id === 'race' || id === 'cops'){ clearWanted(); if (G.wrecked) repairCar(true); }
  MISSIONS.forEach(q => q.obj.visible = false);
  if (id === 'auto'){
    const pu = pickAutoPickup();
    G.mission = { id: 'auto', stage: 'pickup', pickup: pu, dest: null, fare: 0, time: 45, t: 0, streak: 0, earned: 0 };
    setAutoPax(false);
    setDest(pu[1], pu[2], '🙋');
    banner('🛺 AUTO SAWARI', `Sawari bula rahi hai: ${pu[0]}! Paas jaake roko`, 2.2); sfx.beep(true);
  } else if (id === 'blinkit'){
    const item = pick(BLINKIT_ITEMS);
    const is2W = IS_2W(P_SPEC.kind);
    let dsel, dist = 0; for (let k = 0; k < 30; k++){ const d = pick(DESTS); const dd = Math.hypot(d[1] - P.x, d[2] - P.z); if (dd > 180 && dd < 420){ dsel = d; dist = dd; break; } } if (!dsel){ dsel = DESTS[1]; dist = 260; }
    // Tight 8-minute Blinkit Express window (scaled to ~22-36 real seconds; 0 rupees if late!)
    const realTime = Math.round(clamp(dist / 13.5 + 10, 22, 38));
    G.mission = { id: 'blinkit', item, is2W, dest: dsel, time: realTime, t: 0 };
    setDest(dsel[1], dsel[2], '⚡');
    banner('⚡ BLINKIT 8-MIN EXPRESS', `${item} → ${dsel[0]} (8 min ke andar warna ₹0!)`, 2.1); sfx.beep(true);
  } else if (id === 'poha'){
    const app = Math.random() < .5 ? 'ZOMATA' : 'SWIGGY';
    const item = pick(FOOD_ITEMS);
    const is2W = IS_2W(P_SPEC.kind);
    let dsel, dist = 0; for (let k = 0; k < 30; k++){ const d = pick(DESTS); const dd = Math.hypot(d[1] - P.x, d[2] - P.z); if (dd > 220){ dsel = d; dist = dd; break; } } if (!dsel){ dsel = DESTS[2]; dist = 320; }
    G.mission = { id, app, item, is2W, dest: dsel, time: Math.round(dist / 13 + 26), quality: 100, t: 0 };
    setDest(dsel[1], dsel[2], '🛵');
    banner(`🛵 ${app} DELIVERY`, `${item} pahuchao: ${dsel[0]}${is2W ? ' (2W +₹100 bonus!)' : ''}`, 2.1); sfx.beep(true);
  } else if (id === 'race'){
    const loopIds = [11, 13, 15, 16, 4, 18, 19, 20, 22, 24, 30, 10, 8];
    const loop = loopIds.map(i => [NODES[i][0], NODES[i][1]]);
    const cps = [...loop, ...loop];
    P.place(-85, -16.5, Math.PI / 2); RIVAL.place(-85, -23.5, Math.PI / 2); RIVAL.m.root.visible = true; CAM.init = false;
    G.mission = { id, cps, lapLen: loop.length, pcp: 0, rcp: 0, t: 0, count: 3.5, start: [-85, -20], done: false };
    G.freeze = 3.5; banner('🏁 PAPPU SE RACE', '2 lap — Rajwada → AB Road → Vijay Nagar → Ring Road! "Tere bas ki nahi bhiya!"', 2.8);
    setDest(cps[0][0], cps[0][1], '🏁');
  } else if (id === 'cops'){
    const n = LOWQ ? 2 : 3;
    G.mission = { id, t: 0, dur: 60, bust: 0, far: 0, stars: n };
    COPS.forEach((c, i) => { c.active = i < n; c.m.root.visible = c.active; if (c.active) spawnCop(c, 70 + i * 25); c.route = null; c.rt = 0; });
    banner('🚨 CHALLAN SE BHAAGO', 'Bina helmet ke pakde gaye! 60 second bach ke dikhao', 2.4); sfx.beep(true);
  }
  setTxt('stars', id === 'cops' ? '★'.repeat(G.mission.stars) : '');
}
function endMission(ok, title, sub, reward){
  const m = G.mission; if (!m) return;
  if (m.id === 'race'){ RIVAL.m.root.visible = false; }
  if (m.id === 'auto'){ setAutoPax(false); }
  if (m.id === 'cops'){ COPS.forEach(c => { c.active = false; c.m.root.visible = false; }); setTxt('stars', ''); }
  clearDest(); G.mission = null; G.gps = null; G.freeze = 0; MISSIONS.forEach(q => q.obj.visible = true); G.markerCd = 4;
  banner(title, sub, 4.0); if (ok){ sfx.pass(); if (reward) addMoney(reward); save.done[m.id] = (save.done[m.id] || 0) + 1; } else sfx.fail();
  $('obj').classList.add('hidden'); persist(); G.dirty = false;
}
function fmtT(s){ s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1); }
function cornerPt(cps, i, start){
  const c = cps[i], p = cps[i - 1] || start, n = cps[i + 1];
  let ix = c[0] - p[0], iz = c[1] - p[1]; const il = Math.hypot(ix, iz) || 1; ix /= il; iz /= il;
  let ox = ix, oz = iz; if (n){ ox = n[0] - c[0]; oz = n[1] - c[1]; const ol = Math.hypot(ox, oz) || 1; ox /= ol; oz /= ol; }
  const same = Math.abs(ix * ox + iz * oz) > .9;
  let dx = iz * 3.6, dz = -ix * 3.6; if (!same){ dx += oz * 3.6; dz += -ox * 3.6; }
  return [c[0] + dx, c[1] + dz, !same];
}
function updateMission(dt){
  const m = G.mission; if (!m) return;
  const pos = curPos();
  m.t += dt;
  if (m.id === 'auto'){
    const left = m.time - m.t;
    if (m.stage === 'pickup'){
      setHTML('obj', `🛺 Sawari uthao: <b>${m.pickup[0]}</b> &nbsp;•&nbsp; ⏱ ${fmtT(left)}${m.streak ? ` &nbsp;•&nbsp; 🔥 Streak ${m.streak}` : ''}`);
      if (Math.hypot(P.x - DEST.x, P.z - DEST.z) < 12.5 && P.speed < 9){
        let dsel, dist = 0;
        for (let k = 0; k < 30; k++){ const d = pick(DESTS); const dd = Math.hypot(d[1] - P.x, d[2] - P.z); if (dd > 170){ dsel = d; dist = dd; break; } }
        if (!dsel){ dsel = DESTS[2]; dist = 260; }
        m.stage = 'drop'; m.dest = dsel; m.fare = Math.round(70 + dist * .35); m.time = Math.round(dist / 10 + 30); m.t = 0;
        setAutoPax(true); setDest(dsel[1], dsel[2], '📍'); sfx.coin();
        toast(`🙋 "Chalo bhiya, ${dsel[0]} chhod do!" (Kiraya ₹${m.fare})`, 3.2);
      } else if (left <= 0) endMission(m.earned > 0, '🛺 SAWARI CHALI GAYI', m.earned > 0 ? `Total auto kamai: ₹${m.earned}` : 'Dusra auto le liya bhiya!');
    } else {
      setHTML('obj', `🛺 Drop: <b>${m.dest[0]}</b> &nbsp;•&nbsp; ⏱ ${fmtT(left)} &nbsp;•&nbsp; Kiraya: <b>₹${m.fare}</b>`);
      if (Math.hypot(P.x - DEST.x, P.z - DEST.z) < 12.5 && P.speed < 11){
        const tip = Math.round(Math.max(0, left * 2) + m.streak * 25);
        const pay = m.fare + tip;
        m.streak++; m.earned += pay;
        addMoney(pay, `🛺 Sawari utar gayi! +₹${pay}${tip ? ` (Tip +₹${tip})` : ''}`);
        setAutoPax(false); sfx.pass();
        // Queue next passenger for continuous Auto Sawari streak!
        const pu = pickAutoPickup();
        m.stage = 'pickup'; m.pickup = pu; m.dest = null; m.time = 45; m.t = 0;
        setDest(pu[1], pu[2], '🙋');
        setTimeout(() => { if (G.mission && G.mission.id === 'auto') toast(`🙋 Agli sawari: ${pu[0]}!`, 2.5); }, 1600);
      } else if (left <= 0) endMission(m.earned > 0, '🛺 LATE HO GAYE!', m.earned > 0 ? `Total auto kamai: ₹${m.earned}` : 'Sawari naraz hoke utar gayi 😤');
      else if (left < 10 && Math.floor(left) !== Math.floor(left + dt)) sfx.beep(false);
    }
  } else if (m.id === 'blinkit'){
    const left = m.time - m.t;
    // Display as simulated 8:00 min Blinkit countdown alongside real seconds!
    const bSec = Math.max(0, (left / m.time) * 480);
    const bm = Math.floor(bSec / 60), bs = Math.floor(bSec % 60);
    const bStr = `${bm}:${bs < 10 ? '0' : ''}${bs} min`;
    setHTML('obj', `⚡ <b style="color:#f8cb46">BLINKIT</b>: ${m.item} → <b>${m.dest[0]}</b><br>⏱ <b>${bStr}</b> left (${Math.ceil(Math.max(0, left))}s) — Late = ₹0!`);
    if (Math.hypot(pos.x - DEST.x, pos.z - DEST.z) < 12.5){
      const b2w = IS_2W(P_SPEC.kind) ? 100 : 0;
      const usedMin = ((m.t / m.time) * 8).toFixed(1);
      const rw = Math.round(320 + left * 6 + b2w);
      endMission(true, '⚡ BLINKIT DELIVERED!', `${m.item} ${usedMin} min mein pahucha!${b2w ? ' +₹100 2W Bonus' : ''}  +₹${rw}`, rw);
    } else if (left <= 0) endMission(false, '⏰ BLINKIT LATE — ₹0!', '8 minute nikal gaye bhiya! Customer ne cancel kar diya 😅');
    else if (left < 8 && Math.floor(left) !== Math.floor(left + dt)) sfx.beep(false);
  } else if (m.id === 'poha'){
    const left = m.time - m.t;
    setHTML('obj', `🛵 <b>${m.app}</b>: ${m.item} → <b>${m.dest[0]}</b><br>⏱ ${fmtT(left)} &nbsp; Garmi: <b>${Math.round(m.quality)}%</b>`);
    if (Math.hypot(pos.x - DEST.x, pos.z - DEST.z) < 12.5){
      const b2w = IS_2W(P_SPEC.kind) ? 100 : 0;
      const rw = Math.round(280 + left * 5 + m.quality * 2 + b2w);
      endMission(true, `🛵 ${m.app} DELIVERED!`, `${m.item} garam pahucha! 5★ Rating${b2w ? ' +₹100 2W Bonus' : ''}  +₹${rw}`, rw);
    } else if (left <= 0) endMission(false, `${m.app} CANCELLED`, 'Order late ho gaya bhiya... 1★ Rating 😤');
    else if (left < 10 && Math.floor(left) !== Math.floor(left + dt)) sfx.beep(false);
  } else if (m.id === 'race'){
    if (G.freeze > 0){ const c = Math.ceil(G.freeze); if (c !== m.lastC){ m.lastC = c; big(c <= 3 ? String(c) : ''); sfx.beep(false); } m.t = 0; if (G.freeze - dt <= 0){ big('CHALO! 🏁', 1); sfx.beep(true); } return; }
    const cps = m.cps;
    // player checkpoints
    const pc = cps[m.pcp]; if (Math.hypot(P.x - pc[0], P.z - pc[1]) < 19){ m.pcp++; sfx.coin(); if (m.pcp < cps.length) setDest(cps[m.pcp][0], cps[m.pcp][1]); }
    // rival
    if (m.rcp < cps.length){ const cp = cornerPt(cps, m.rcp, m.start); if (Math.hypot(RIVAL.x - cp[0], RIVAL.z - cp[1]) < 12) m.rcp++; }
    const prog = (i, c) => i * 1000 - (i < cps.length ? Math.hypot(c.x - cps[i][0], c.z - cps[i][1]) : 0);
    const pp = prog(m.pcp, P), rp = prog(m.rcp, RIVAL); m.lead = pp - rp;
    const rank = pp >= rp ? 1 : 2, lap = Math.min(2, Math.floor(m.pcp / (m.lapLen || 13)) + 1);
    setHTML('obj', `🏁 Lap <b>${lap}/2</b> &nbsp; Position: <b>${rank === 1 ? '1st 🥇' : '2nd 😬'}</b> &nbsp; ⏱ ${fmtT(m.t)}`);
    if (m.pcp >= cps.length){ const best = save.bestRace && save.bestRace < m.t ? save.bestRace : m.t; save.bestRace = best; endMission(true, 'MISSION PASSED', `Pappu ko hara diya! Jhakkas! ⏱ ${fmtT(m.t)} (best ${fmtT(best)})  +₹1000`, 1000); }
    else if (m.rcp >= cps.length) endMission(false, 'MISSION FAILED', 'Pappu jeet gaya... "Bola tha na bhiya!" 😂');
    if (m.lead < -300 && Math.random() < dt * .2) toast(pick(['Pappu: "Peeche reh gaye bhiya!" 😜', 'Pappu: "Sev khao, tez chalao!"']));
  } else if (m.id === 'cops'){
    let minD = 1e9; for (const c of COPS) if (c.active) minD = Math.min(minD, Math.hypot(c.x - pos.x, c.z - pos.z));
    if (minD < 8.5 && (pos.speed < 6 || G.wrecked || G.onFoot)) m.bust += dt / 2.5; else m.bust = Math.max(0, m.bust - dt * .4);
    if (minD > 220) m.far += dt; else m.far = 0;
    const left = m.dur - m.t;
    setHTML('obj', `🚨 Police se bacho! ⏱ <b>${fmtT(left)}</b>${m.bust > .05 ? ` &nbsp; Pakde ja rahe: <b>${Math.round(m.bust * 100)}%</b>` : ''}${m.far > 0 ? ` &nbsp; Gayab: ${(6 - m.far).toFixed(1)}s` : ''}`);
    if (m.bust >= 1){ const fine = Math.min(500, G.money); G.money -= fine; save.money = G.money; endMission(false, 'BUSTED!', `Challan kat gaya: -₹${fine}. "Helmet pehno bhiya!" 👮`); }
    else if (left <= 0 || m.far >= 6){ endMission(true, 'MISSION PASSED', 'Police ko chakma de diya! Bhannat driving 😎  +₹800', 800); }
  }
  // GPS
  G.gpsT -= dt;
  if (DEST.on && G.gpsT <= 0){ G.gpsT = .4; G.gps = routeTo(pos.x, pos.z, DEST.x, DEST.z); }
}
function spawnCop(c, dmin){
  const pos = curPos();
  for (let k = 0; k < 48; k++){
    const e = EDGES[Math.floor(Math.random() * EDGES.length)], a = NODES[e[0]], b = NODES[e[1]];
    const t = rr(.15, .85, Math.random), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
    const x = lerp(a[0], b[0], t) + dz * 4, z = lerp(a[1], b[1], t) - dx * 4;
    const d = Math.hypot(x - pos.x, z - pos.z);
    if (d < dmin || d > dmin + 85 || pointBlocked(x, z)) continue;
    c.place(x, z, Math.atan2(pos.x - x, pos.z - z)); return;
  }
  c.place(clamp(pos.x + 80, -380, 380), clamp(pos.z, -380, 380), -Math.PI / 2);
}
function aiCop(c, dt){
  const pos = curPos();
  c.rt -= dt; const d = Math.hypot(pos.x - c.x, pos.z - c.z);
  if (d < 45){ c.ctl.nitro = 0; aiDrive(c, pos.x + pos.vx * .5, pos.z + pos.vz * .5, 38, dt); return; }
  if (c.rt <= 0 || !c.route){ c.rt = .5; c.route = routeTo(c.x, c.z, pos.x, pos.z); }
  while (c.route.length > 1 && Math.hypot(c.route[0][0] - c.x, c.route[0][1] - c.z) < 10) c.route.shift();
  const w = c.route[0]; const wd = Math.hypot(w[0] - c.x, w[1] - c.z);
  aiDrive(c, w[0], w[1], c.route.length > 1 && wd < 30 ? 16 : 37, dt);
}
function aiRival(dt){
  const m = G.mission; if (!m || m.id !== 'race') return;
  RIVAL.ctl.hold = 0;
  if (G.freeze > 0 || m.rcp >= m.cps.length){ Object.assign(RIVAL.ctl, { thr: 0, brk: 0, st: 0, hb: 0, hold: 1 }); return; }
  const cp = cornerPt(m.cps, m.rcp, m.start), d = Math.hypot(cp[0] - RIVAL.x, cp[1] - RIVAL.z);
  const lead = m.lead || 0; RIVAL.maxV = lead > 150 ? 42 : lead < -150 ? 30 : 37;
  aiDrive(RIVAL, cp[0], cp[1], cp[2] && d < 30 ? 15 : RIVAL.maxV - 2, dt);
}

// ============================== MINIMAP (GOOGLE MAPS INDORE) ==============================
const mmC = $('mm'), mm = mmC.getContext('2d'); let MMS = null;
function buildMinimap(){
  MMS = cnv(800, 800, g => {
    // Google Maps dark-slate cartographic base
    g.fillStyle = '#1f2a37'; g.fillRect(0, 0, 800, 800);
    // Urban city core halo
    const radG = g.createRadialGradient(380, 390, 40, 400, 400, 360);
    radG.addColorStop(0, '#2a3748'); radG.addColorStop(.7, '#243140'); radG.addColorStop(1, '#1b2530');
    g.fillStyle = radG; g.fillRect(0, 0, 800, 800);
    // Parks & plazas (Meghdoot Garden, Lal Bagh, Rajwada Chowk)
    for (const a of MAPDRAW.areas){
      const [x0, z0, x1, z1, c, r] = a;
      g.fillStyle = c === '#3f6a2a' ? '#23533a' : '#3a4552';
      if (r){ g.beginPath(); g.arc((x0 + x1) * .5 + 400, (z0 + z1) * .5 + 400, r, 0, 7); g.fill(); }
      else g.fillRect(x0 + 400, z0 + 400, x1 - x0, z1 - z0);
    }
    // Meghdoot & Lal Bagh pond accents
    g.fillStyle = '#1c5385';
    g.beginPath(); g.arc(188 + 400, -285 + 400, 12, 0, 7); g.fill();
    g.beginPath(); g.arc(-240 + 400, 175 + 400, 10, 0, 7); g.fill();
    // Devi Ahilya Airport runway strip (NW)
    g.fillStyle = '#334152'; g.fillRect(-388 + 400, -372 + 400, 24, 134);
    g.strokeStyle = '#90a4ae'; g.lineWidth = 2; g.setLineDash([7, 7]);
    g.beginPath(); g.moveTo(-376 + 400, -365 + 400); g.lineTo(-376 + 400, -245 + 400); g.stroke(); g.setLineDash([]);
    // Kanh River winding South -> North through central Indore
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = '#14395e'; g.lineWidth = 20;
    g.beginPath(); KANH_RIVER.forEach(([x, z], i) => i ? g.lineTo(x + 400, z + 400) : g.moveTo(x + 400, z + 400)); g.stroke();
    g.strokeStyle = '#23649e'; g.lineWidth = 12;
    g.beginPath(); KANH_RIVER.forEach(([x, z], i) => i ? g.lineTo(x + 400, z + 400) : g.moveTo(x + 400, z + 400)); g.stroke();
    // Subtle building footprints
    const seen = new Set();
    for (const l of grid.values()) for (const b of l){
      if (seen.has(b)) continue; seen.add(b);
      g.fillStyle = b.h ? (b.h > 30 ? '#3b5169' : '#2f3d4e') : '#b57b28';
      g.fillRect(b.x0 + 400, b.z0 + 400, Math.max(1, b.x1 - b.x0), Math.max(1, b.z1 - b.z0));
    }
    // Layered Google Maps road hierarchy
    const drawEdges = (kinds, width, color, dash) => {
      g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash || []);
      g.beginPath();
      for (const [a, b, k] of EDGES){
        if (!kinds.includes(k)) continue;
        g.moveTo(NODES[a][0] + 400, NODES[a][1] + 400);
        g.lineTo(NODES[b][0] + 400, NODES[b][1] + 400);
      }
      g.stroke(); g.setLineDash([]);
    };
    drawEdges(['st'], 10, '#141c24'); drawEdges(['st'], 7, '#4c5e74');
    drawEdges(['mg', 'food'], 13, '#141c24'); drawEdges(['mg'], 9, '#cfd8e3'); drawEdges(['food'], 9, '#ffb74d');
    drawEdges(['ring'], 15, '#593d08'); drawEdges(['ring'], 10.5, '#f4b942');
    drawEdges(['ab'], 17, '#632800'); drawEdges(['ab'], 12, '#ff8f00'); drawEdges(['ab'], 2.2, '#ffe082', [8, 8]);
    // Chauraha roundabouts
    for (let i = 0; i < NODES.length; i++){
      const [x, z] = NODES[i];
      g.fillStyle = '#141c24'; g.beginPath(); g.arc(x + 400, z + 400, 6.5, 0, 7); g.fill();
      g.fillStyle = '#e2e8f0'; g.beginPath(); g.arc(x + 400, z + 400, 4.2, 0, 7); g.fill();
    }
  });
}
const MMLABELS = [
  ['RAJWADA', -105, 8], ['SARAFA', -145, 58], ['56 DUKAN', 128, -78], ['PALASIA', 54, -2],
  ['VIJAY NAGAR', 250, -265], ['MEGHDOOT', 188, -295], ['C21 MALL', 228, -168], ['KHAJRANA', 312, -20],
  ['BENGALI SQ', 280, 115], ['BHAWARKUAN', -25, 255], ['ANNAPURNA', -215, 240], ['AIRPORT', -312, -255],
  ['AB ROAD', 142, -125], ['RING ROAD', 135, -315], ['MG ROAD', -22, -46], ['NAVLAKHA', 65, 115],
];
let mmFrame = 0;
function drawMinimap(){
  if (LOWQ && (mmFrame++ & 1)) return;
  const pos = curPos();
  const W = 560, cx = 280, cy = 280, rad = 268, phi = -Math.PI / 2 - Math.atan2(Math.cos(pos.th), Math.sin(pos.th)), sc = lerp(1.55, .9, clamp(pos.speed / 44, 0, 1));
  const cs = Math.cos(phi), sn = Math.sin(phi);
  const toS = (x, z) => { const dx = (x - pos.x) * sc, dz = (z - pos.z) * sc; return [cx + dx * cs - dz * sn, cy + dx * sn + dz * cs]; };
  mm.clearRect(0, 0, W, W); mm.save(); mm.beginPath(); mm.arc(cx, cy, rad, 0, 7); mm.clip();
  mm.fillStyle = '#1b2530'; mm.fillRect(0, 0, W, W);
  mm.save(); mm.translate(cx, cy); mm.rotate(phi); mm.scale(sc, sc); mm.drawImage(MMS, -(pos.x + 400), -(pos.z + 400)); mm.restore();
  if (WORLD.nightK > .3){ mm.fillStyle = `rgba(0,10,40,${WORLD.nightK * .3})`; mm.fillRect(0, 0, W, W); }
  // GPS route
  if (G.gps && G.gps.length){ mm.strokeStyle = '#d500f9'; mm.lineWidth = 10; mm.lineJoin = 'round'; mm.beginPath(); mm.moveTo(cx, cy); for (const [x, z] of G.gps){ const [sx, sy] = toS(x, z); mm.lineTo(sx, sy); } mm.stroke(); }
  mm.font = 'bold 18px Trebuchet MS, sans-serif'; mm.textAlign = 'center'; mm.textBaseline = 'middle';
  mm.lineWidth = 4; mm.strokeStyle = 'rgba(0,0,0,.8)';
  for (const [t, x, z] of MMLABELS){ const [sx, sy] = toS(x, z); if (Math.hypot(sx - cx, sy - cy) > rad - 14) continue; mm.strokeText(t, sx, sy); mm.fillStyle = '#fff'; mm.fillText(t, sx, sy); }
  // Upright Kanh River label (never flips upside-down when minimap rotates!)
  const [rx, ry] = toS(-56, 130);
  if (Math.hypot(rx - cx, ry - cy) < rad - 24){ mm.font = 'italic bold 16px Trebuchet MS, sans-serif'; mm.strokeText('KANH RIVER', rx, ry); mm.fillStyle = '#7ec8ff'; mm.fillText('KANH RIVER', rx, ry); }
  mm.restore();
  const blip = (x, z, draw) => { let [sx, sy] = toS(x, z); const dx = sx - cx, dy = sy - cy, d = Math.hypot(dx, dy); if (d > rad - 18){ sx = cx + dx / d * (rad - 18); sy = cy + dy / d * (rad - 18); } draw(sx, sy); };
  for (const v of PARKED) blip(v.car.x, v.car.z, (x, y) => { mm.fillStyle = '#00e5ff'; mm.strokeStyle = '#000'; mm.lineWidth = 2.5; mm.beginPath(); mm.arc(x, y, 9, 0, 7); mm.fill(); mm.stroke(); });
  mm.font = '32px sans-serif';
  if (!G.mission) for (const m of MISSIONS) blip(m.x, m.z, (x, y) => { mm.fillStyle = 'rgba(0,0,0,.6)'; mm.beginPath(); mm.arc(x, y, 22, 0, 7); mm.fill(); mm.fillText(m.emoji, x, y + 1); });
  const wx = DEST.on ? DEST.x : (G.wp ? G.wp[0] : null), wz = DEST.on ? DEST.z : (G.wp ? G.wp[1] : null);
  if (wx !== null) blip(wx, wz, (x, y) => { mm.fillStyle = '#ffeb3b'; mm.strokeStyle = '#000'; mm.lineWidth = 3.5; mm.beginPath(); mm.arc(x, y, 14, 0, 7); mm.fill(); mm.stroke(); });
  if (RIVAL && RIVAL.m.root.visible) blip(RIVAL.x, RIVAL.z, (x, y) => { mm.fillStyle = '#ffca28'; mm.strokeStyle = '#000'; mm.lineWidth = 2.5; mm.beginPath(); mm.arc(x, y, 11, 0, 7); mm.fill(); mm.stroke(); });
  for (const c of COPS) if (c.active) blip(c.x, c.z, (x, y) => { mm.fillStyle = (WORLD.t * 4 | 0) % 2 ? '#ff1744' : '#2979ff'; mm.beginPath(); mm.arc(x, y, 11, 0, 7); mm.fill(); });
  // north marker
  const [nx, ny] = (() => { const dx = 0, dz = -1; return [cx + (dx * cs - dz * sn) * (rad - 18), cy + (dx * sn + dz * cs) * (rad - 18)]; })();
  mm.fillStyle = 'rgba(0,0,0,.78)'; mm.beginPath(); mm.arc(nx, ny, 16, 0, 7); mm.fill(); mm.fillStyle = '#fff'; mm.font = 'bold 19px sans-serif'; mm.fillText('N', nx, ny + 1);
  // player arrow
  mm.fillStyle = '#fff'; mm.strokeStyle = '#000'; mm.lineWidth = 3.5; mm.beginPath(); mm.moveTo(cx, cy - 17); mm.lineTo(cx + 12, cy + 13); mm.lineTo(cx, cy + 6); mm.lineTo(cx - 12, cy + 13); mm.closePath(); mm.stroke(); mm.fill();
  mm.strokeStyle = 'rgba(255,255,255,.85)'; mm.lineWidth = 6; mm.beginPath(); mm.arc(cx, cy, rad, 0, 7); mm.stroke();
}

// ============================== RACING & GPS OVERLAY ARROWS ==============================
const RACE_ARROWS = [];
function setupRaceArrows(){
  const t = tex(cnv(128, 128, g => {
    g.clearRect(0, 0, 128, 128);
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(0,0,0,.85)'; g.lineWidth = 28;
    g.beginPath(); g.moveTo(22, 92); g.lineTo(64, 34); g.lineTo(106, 92); g.stroke();
    g.strokeStyle = '#ffeb3b'; g.lineWidth = 18;
    g.beginPath(); g.moveTo(22, 92); g.lineTo(64, 34); g.lineTo(106, 92); g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(28, 88); g.lineTo(64, 38); g.lineTo(100, 88); g.stroke();
  }), false);
  const geo = new THREE.PlaneGeometry(4.6, 4.6); geo.rotateX(-Math.PI / 2); geo.rotateY(Math.PI);
  for (let i = 0; i < 6; i++){
    const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: .95, depthWrite: false, fog: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat); m.visible = false; m.renderOrder = 6; scene.add(m);
    RACE_ARROWS.push(m);
  }
}
const NAV_ICONS = {
  straight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V5"/><path d="M6 11l6-6 6 6"/></svg>',
  left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 20v-7a4 4 0 0 0-4-4H5"/><path d="M10 4L5 9l5 5"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 20v-7a4 4 0 0 1 4-4h8"/><path d="M14 4l5 5-5 5"/></svg>',
  slightL: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 20v-6l-8-8"/><path d="M7 13V6h7"/></svg>',
  slightR: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 20v-6l8-8"/><path d="M17 13V6h-7"/></svg>',
  uturn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 20V9a5 5 0 0 0-10 0v8"/><path d="M3 13l4 4 4-4"/></svg>',
  dest: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6-5.5-6-10a6 6 0 1 1 12 0c0 4.5-6 10-6 10z"/><circle cx="12" cy="11" r="2.2" fill="currentColor"/></svg>',
};
const NAV_ST = { uturnT: 0, lastIcon: '' };
function updateNavArrows(dt){
  const pos = curPos(), hudEl = $('turnHud');
  const isRace = G.mission && G.mission.id === 'race' && G.mission.pcp < G.mission.cps.length;
  // Build stable route polyline: segStart -> target -> nextTarget
  let segStart = null, target = null, nextTarget = null;
  if (isRace){
    const m = G.mission;
    segStart = m.pcp > 0 ? m.cps[m.pcp - 1] : m.start;
    target = m.cps[m.pcp];
    nextTarget = m.cps[m.pcp + 1] || null;
  } else if (G.gps && G.gps.length){
    let idx = 0;
    while (idx < G.gps.length - 1){
      const p0 = G.gps[idx], p1 = G.gps[idx + 1];
      const d0 = Math.hypot(p0[0] - pos.x, p0[1] - pos.z);
      const vx = p1[0] - p0[0], vz = p1[1] - p0[1], l2 = vx * vx + vz * vz || 1;
      const proj = ((pos.x - p0[0]) * vx + (pos.z - p0[1]) * vz) / l2;
      if (d0 < 22 || (proj > 0 && proj < 1.15)) idx++; else break;
    }
    segStart = idx > 0 ? G.gps[idx - 1] : [pos.x, pos.z];
    target = G.gps[idx];
    nextTarget = G.gps[idx + 1] || null;
  } else if (DEST.on){
    segStart = [pos.x, pos.z]; target = [DEST.x, DEST.z];
  } else if (G.wp){
    segStart = [pos.x, pos.z]; target = G.wp;
  }
  if (!target || G.state !== 'drive'){
    hudEl.classList.add('hidden');
    for (const a of RACE_ARROWS) a.visible = false;
    return;
  }
  hudEl.classList.remove('hidden');
  const toDx = target[0] - pos.x, toDz = target[1] - pos.z, dist = Math.hypot(toDx, toDz) || 1;
  // Current road direction (stable, from route geometry — not jittery car heading!)
  let rdx = target[0] - segStart[0], rdz = target[1] - segStart[1], rL = Math.hypot(rdx, rdz);
  if (rL < 8){ rdx = toDx; rdz = toDz; rL = dist; }
  const roadYaw = Math.atan2(rdx, rdz);
  const curRoad = roadNameBetween(segStart[0], segStart[1], target[0], target[1]);
  // Only show U-turn if car is genuinely facing backwards (>130 deg off BOTH road and target) for >0.7s
  const offRoad = Math.abs(angDiff(pos.th, roadYaw));
  const offTarget = Math.abs(angDiff(pos.th, Math.atan2(toDx, toDz)));
  const backOff = offRoad > 2.27 && offTarget > 2.27 && dist > 26;
  NAV_ST.uturnT = backOff ? Math.min(1.2, NAV_ST.uturnT + (dt || .016)) : Math.max(0, NAV_ST.uturnT - (dt || .016) * 3.0);

  // Format smooth rounded distance like Google Maps
  const rDist = dist < 25 ? 'Now' : dist < 100 ? (Math.round(dist / 5) * 5) + ' m' : (Math.round(dist / 10) * 10) + ' m';
  let icon = 'straight', topLine = `${rDist} • Continue straight`, mainLine = `on ${curRoad}`;
  let isUturn = false;
  if (NAV_ST.uturnT > .7){
    icon = 'uturn'; topLine = `${rDist} • Make a U-turn`; mainLine = `towards ${curRoad}`; isUturn = true;
  } else if (nextTarget){
    const ndx = nextTarget[0] - target[0], ndz = nextTarget[1] - target[1];
    const nextRoad = roadNameBetween(target[0], target[1], nextTarget[0], nextTarget[1]);
    // Pure road-to-road turn angle (100% stable regardless of car steering wiggle!)
    const turnRad = angDiff(roadYaw, Math.atan2(ndx, ndz));
    const deg = -turnRad * 180 / Math.PI; // + = right, - = left
    const ad = Math.abs(deg);
    if (ad < 22){
      icon = 'straight';
      topLine = `${rDist} • Continue straight`;
      mainLine = nextRoad !== curRoad ? `onto ${nextRoad}` : `on ${curRoad}`;
    } else if (ad < 55){
      icon = deg > 0 ? 'slightR' : 'slightL';
      topLine = `${rDist} • ${deg > 0 ? 'Keep right' : 'Keep left'}`;
      mainLine = `onto ${nextRoad}`;
    } else if (ad < 130){
      icon = deg > 0 ? 'right' : 'left';
      topLine = `${rDist} • ${deg > 0 ? 'Turn right' : 'Turn left'}`;
      mainLine = `onto ${nextRoad}`;
    } else {
      icon = 'uturn';
      topLine = `${rDist} • Sharp ${deg > 0 ? 'right' : 'left'}`;
      mainLine = `onto ${nextRoad}`;
    }
  } else {
    icon = dist < 40 ? 'dest' : 'straight';
    topLine = dist < 25 ? 'Arriving' : `${rDist} • Straight ahead`;
    mainLine = curRoad;
  }
  hudEl.classList.toggle('uturn', isUturn);
  if (NAV_ST.lastIcon !== icon){ NAV_ST.lastIcon = icon; $('turnArr').innerHTML = NAV_ICONS[icon]; }
  setTxt('turnDist', topLine);
  setTxt('turnTxt', mainLine);

  // Road-centerline-snapped 3D chevrons (never rendered over Kanh River water!)
  const ux = rdx / rL, uz = rdz / rL;
  const proj = clamp((pos.x - segStart[0]) * ux + (pos.z - segStart[1]) * uz, 0, rL);
  for (let i = 0; i < RACE_ARROWS.length; i++){
    const a = RACE_ARROWS[i], s = proj + 14 + i * 12;
    const pulse = .5 + .5 * Math.max(0, Math.sin(G.t * 7 - i * .9));
    if (s < rL - 5){
      const ax = segStart[0] + ux * s, az = segStart[1] + uz * s;
      a.visible = !inWater(ax, az);
      if (a.visible){ a.position.set(ax, .3, az); a.rotation.y = roadYaw; a.material.opacity = (isRace ? .95 : .72) * pulse; }
    } else if (nextTarget){
      const rem = s - rL;
      const ndx = nextTarget[0] - target[0], ndz = nextTarget[1] - target[1], nL = Math.hypot(ndx, ndz) || 1;
      const ax = target[0] + (ndx / nL) * rem, az = target[1] + (ndz / nL) * rem;
      a.visible = rem < nL - 6 && !inWater(ax, az);
      if (a.visible){
        a.position.set(ax, .3, az);
        a.rotation.y = Math.atan2(ndx, ndz);
        a.material.opacity = (isRace ? .95 : .72) * pulse;
      }
    } else {
      a.visible = false;
    }
  }
}

// ============================== HUD ==============================
let hudFrame = 0;
function updateHUD(dt){
  hudTimers(dt);
  if (hudFrame++ % 3) return;
  const pos = curPos();
  setTxt('money', '₹' + Math.floor(G.money).toLocaleString('en-IN'));
  setTxt('vehTag', G.onFoot ? '🚶 Bhiya (On Foot)' : P_SPEC.name);
  const isRev = !G.onFoot && P.vf < -.5;
  setTxt('kmh', (isRev ? 'R ' : '') + Math.round(pos.speed * 3.6));
  setTxt('kmhU', isRev ? 'REV km/h' : 'km/h');
  $('nitroFill').style.width = Math.round(G.nitro * 100) + '%';
  const curHp = G.onFoot ? FOOT.hp : G.hp;
  const hpF = $('hpFill'); hpF.style.width = Math.round(curHp) + '%';
  hpF.style.background = curHp > 55 ? 'linear-gradient(90deg,#43a047,#7dff8a)' : curHp > 25 ? 'linear-gradient(90deg,#fb8c00,#ffd54f)' : 'linear-gradient(90deg,#c62828,#ff5252)';
  const showRep = !G.onFoot && (G.wrecked || G.hp < 35);
  $('repBtn').classList.toggle('hidden', !showRep);
  if (showRep) setTxt('repBtn', G.money >= 100 ? '🔧 Gaadi Repair Karo (-₹100) [R]' : '🔧 Free Mechanic Repair [R]');
  $('punchBtn').classList.toggle('hidden', !G.onFoot);
  $('kickBtn').classList.toggle('hidden', !G.onFoot);
  $('driftBtn').classList.toggle('hidden', G.onFoot);
  $('nitroBtn').classList.toggle('hidden', G.onFoot);
  setTxt('gasBtn', G.onFoot ? 'WALK' : 'GAS');
  setHTML('brkBtn', G.onFoot ? 'BACK' : 'BRAKE<br>/ REV');
  const showBribe = G.wanted > 0 && (!G.mission || G.mission.id !== 'cops');
  const bb = $('bribeBtn'); bb.classList.toggle('hidden', !showBribe);
  if (showBribe) setTxt('bribeBtn', `💸 Police Bribe (-₹${G.wanted * 200}) [B]`);
  const eb = $('exitBtn'); if (eb){ eb.textContent = G.onFoot ? '🚗' : '🚪'; eb.classList.toggle('hot', G.onFoot && !!nearVeh); }
  const h = Math.floor(WORLD.hour), mi = Math.floor((WORLD.hour - h) * 60), ap = h >= 12 ? 'PM' : 'AM', h12 = ((h + 11) % 12) + 1;
  const wIcon = WORLD.rainK > .3 ? (WORLD.rainK > .6 ? '⛈️' : '🌧️') : WORLD.nightK > .5 ? '🌙' : WORLD.nightK > .05 ? '🌇' : '☀️';
  setTxt('clock', `${wIcon} ${h12}:${mi < 10 ? '0' : ''}${mi} ${ap}`);
  const rk = getRank(save.xp);
  setTxt('rankPill', `🏆 Lv.${rk.lv} ${rk.name}`);
  // Skill Combo HUD
  const ch = $('comboHud');
  if (G.skT > 0 && G.skMult >= 1){
    ch.classList.remove('hidden');
    setTxt('comboMult', `🔥 x${G.skMult}`);
    setTxt('comboPts', `COMBO: +₹${Math.round(G.skPts * G.skMult * (G.buff === 'swag' ? 2 : 1))}`);
    $('comboFill').style.width = Math.round(clamp(G.skT / 4.6, 0, 1) * 100) + '%';
  } else ch.classList.add('hidden');
  // Street Food Buff HUD
  const bh = $('buffHud');
  if (G.buff && G.buffT > 0){
    bh.classList.remove('hidden');
    const lbl = G.buff === 'poha' ? '🍲 POHA POWER (2x ₹ & +20% Spd)' : G.buff === 'garadu' ? '🌶️ SPICY NITRO (∞ Nitro)' : '🥣 INDORI SWAG (No Cops & 3x Stunts)';
    setTxt('buffHud', `${lbl} • ${Math.ceil(G.buffT)}s`);
  } else bh.classList.add('hidden');
  // Live Flash Event HUD
  const eh = $('eventHud');
  if (G.evt){
    eh.classList.remove('hidden');
    const extra = G.evt.id === 'drift' ? ` (₹${Math.min(50, Math.round(G.evt.prog))}/50)` : G.evt.id === 'near' ? ` (${G.evt.prog}/4)` : '';
    setTxt('eventHud', `${G.evt.title}: ${G.evt.desc}${extra} • ${Math.ceil(G.evt.t)}s`);
  } else eh.classList.add('hidden');
  // prompt
  const pr = $('prompt');
  if (nearFood){
    setHTML('prompt', `${nearFood.emoji} <b>${nearFood.name} (₹${nearFood.cost})</b> — ${nearFood.desc}<br>${isTouch ? '<b>E</b> button dabao' : '<b>E</b> dabao khane ke liye'}`);
    pr.classList.remove('hidden'); $('actBtn').classList.add('hot');
  } else if (G.onFoot && nearVeh){
    const isCow = nearVeh.src === 'cow' || (nearVeh.v && (nearVeh.v.spec.kind === 'cow' || nearVeh.v.spec.kind === 'goldcow'));
    setHTML('prompt', `${isCow ? '🐄' : '🚗'} <b>${nearVeh.name}</b> — ${isTouch ? '<b>🚗</b> button dabao' : '<b>F</b> dabao baithne ke liye'}`);
    pr.classList.remove('hidden'); $('actBtn').classList.remove('hot');
  } else if (nearMission && !G.mission && !G.onFoot && !showRep){
    setHTML('prompt', `${nearMission.emoji} <b>${nearMission.name}</b> — ${nearMission.desc}<br>${isTouch ? '<b>E</b> button dabao' : '<b>E</b> dabao shuru karne ke liye'}`);
    pr.classList.remove('hidden'); $('actBtn').classList.add('hot');
  } else if (!G.mission && !G.onFoot && !showRep && P.speed <= 7 && P_SPEC.kind === 'auto'){
    setHTML('prompt', `🛺 <b>Auto Sawari</b> — Sawari uthao aur kiraya kamao!<br>${isTouch ? '<b>E</b> button dabao' : '<b>E</b> dabao sawari lene ke liye'}`);
    pr.classList.remove('hidden'); $('actBtn').classList.add('hot');
  } else if (!G.mission && !G.onFoot && !showRep && P.speed <= 7 && IS_2W(P_SPEC.kind)){
    setHTML('prompt', `🛵 <b>Zomata / Swiggy / ⚡ Blinkit</b> — Deliver karo (+₹100 2W bonus!)<br>${isTouch ? '<b>E</b> button dabao' : '<b>E</b> dabao order accept karne ke liye'}`);
    pr.classList.remove('hidden'); $('actBtn').classList.add('hot');
  } else { pr.classList.add('hidden'); $('actBtn').classList.remove('hot'); }
  if (G.mission) $('obj').classList.remove('hidden');
  else if (G.wanted > 0){ setHTML('obj', `🚨 Police peeche padi hai! ${G.bust > .05 ? `Pakde ja rahe: <b>${Math.round(G.bust * 100)}%</b>` : (G.evade > 1 ? `Bhaag nikle: <b>${Math.ceil(10 - G.evade)}s</b>` : 'Bhaago ya <b>B</b> se bribe do!')}`); $('obj').classList.remove('hidden'); }
  else if (G.onFoot){ setHTML('obj', isTouch ? '👊 Punch &nbsp;•&nbsp; 🦵 Kick &nbsp;•&nbsp; 🚗 Gaadi mein baitho' : '👊 <b>Space/Click</b> Punch &nbsp;•&nbsp; 🦵 <b>K/Right-Click</b> Kick &nbsp;•&nbsp; 🚗 <b>F</b> Gaadi'); $('obj').classList.remove('hidden'); }
  else if (G.hintT > 0){ setHTML('obj', '🗺️ <b>M</b> Map &nbsp;•&nbsp; 🔧 <b>U</b> Garage &nbsp;•&nbsp; 🚀 Stunt Ramps &nbsp;•&nbsp; 📷 Speed Traps &nbsp;•&nbsp; 🍲 Food Stalls'); $('obj').classList.remove('hidden'); }
  else $('obj').classList.add('hidden');
  // Keep turnHud cleanly below #obj with zero overlap
  const objHidden = $('obj').classList.contains('hidden');
  $('turnHud').style.top = objHidden ? '2.2vh' : ($('obj').offsetHeight > 54 ? '13.5vh' : '10.8vh');
}
function updateZone(dt){
  const pos = curPos(), z = zoneName(pos.x, pos.z);
  if (z !== G.zoneCand){ G.zoneCand = z; G.zoneHold = 0; }
  G.zoneHold += dt;
  if (G.zoneHold > .6 && z !== G.zone){ G.zone = z; $('zone').textContent = z; $('zone').style.opacity = 1; hud.zoneT = 3; }
}

// ============================== MAIN STATE ==============================
let touchVis = null;
function setTouchVis(v){ if (touchVis === v) return; touchVis = v; $('touch').classList.toggle('hidden', !v); }
function pauseGame(){ if (G.state !== 'drive') return; G.state = 'pause'; $('pause').classList.remove('hidden'); $('quitMission').classList.toggle('hidden', !G.mission); for (const k in keys) keys[k] = false; sfx.engine(0, 0, false); sfx.screech(0); sfx.siren(0, 0); sfx.radioStep(0, false); }
function resume(){ if (G.state !== 'pause') return; G.state = 'drive'; $('pause').classList.add('hidden'); last = performance.now(); }
$('resume').onclick = resume;
$('quitMission').onclick = () => { endMission(false, 'MISSION CHHOD DIYA', 'Koi baat nahi bhiya, phir kabhi'); resume(); };
function trafficEvt(type, t, im){
  if (type === 'near'){
    G.combo = G.comboT > 0 ? G.combo + 1 : 1; G.comboT = 3.5;
    const rw = 5 * G.combo;
    addMoney(rw, G.combo > 1 ? `BAL-BAL BACHE! x${G.combo}  +₹${rw}` : `BAL-BAL BACHE! +₹${rw}`);
    addSkill(12);
    progressLiveEvent('near', 1);
    if (G.combo >= 5) unlockAch('near5');
  } else if (type === 'hit'){
    if (im > 6) addHeat(55);
    if (im > 9) breakCombo();
    if (G.hitCd <= 0){ G.hitCd = 3; toast(pick(['Abe kai kar rao bhiya! 😡', 'Lafda ho gaya! 💥', 'Bhiya insurance hai na?', 'Dekh ke chala, apna hi Indore hai!', 'Thoda dhire, bhannat mat bano!'])); }
  }
}
function startGame(){
  sfx.init(); $('menu').classList.add('hidden'); $('hud').classList.remove('hidden'); G.state = 'drive'; CAM.init = false; last = performance.now();
  zoneFirst = true; banner('INDORI CITY', 'Bhiya Ram! Indore mein aapka swagat hai 🙏', 3);
}
let zoneFirst = false;
const STEP = 1 / 60; let acc = 0, last = performance.now(), fpsAcc = 0, fpsN = 0;
function physics(h){
  const pos = curPos(), bodies = [pos];
  for (let i = 0; i < PARKED.length; i++) bodies.push(PARKED[i].car);
  let imp = 0;
  if (!G.onFoot){
    const c = P.ctl, nLv = save.upg.nitro || 0, infN = G.buff === 'garadu';
    c.hold = G.freeze > 0 ? 1 : 0;
    if (G.freeze > 0 || G.wrecked){ c.thr = 0; c.brk = G.wrecked ? 1 : 0; c.st = 0; c.hb = 0; c.nitro = 0; }
    else {
      c.thr = keys.up ? 1 : 0; c.brk = keys.down ? 1 : 0; c.st = (keys.right ? 1 : 0) - (keys.left ? 1 : 0); c.hb = keys.hb ? 1 : 0;
      const wantN = keys.nitro && (infN || G.nitro > .02) && P.vf > 2; if (wantN && !c.nitro) sfx.nitro(); c.nitro = wantN ? 1 : 0;
    }
    if (infN) G.nitro = 1;
    else if (c.nitro) G.nitro = Math.max(0, G.nitro - h * (.22 * Math.max(.5, 1 - nLv * .1)));
    else G.nitro = Math.min(1, G.nitro + h * (.012 * (1 + nLv * .25)));
    P.impact = 0; P.step(h); carVsTraffic(P, true, trafficEvt);
    if (P._waterT > 1.4){ resetCar(true); toast('🌊 Kanh River mein gir gaye bhiya! Bridge se jao!', 2.8); sfx.fail(); }
    imp = P.impact;
  } else {
    stepOnFoot(h);
  }
  if (G.mission && G.mission.id === 'race'){ aiRival(h); RIVAL.step(h); carVsTraffic(RIVAL, false); if (!G.onFoot) imp = Math.max(imp, carVsCar(P, RIVAL)); bodies.push(RIVAL); }
  for (let i = 0; i < COPS.length; i++){
    const cop = COPS[i]; if (!cop.active) continue;
    aiCop(cop, h); cop.step(h); carVsTraffic(cop, false);
    if (!G.onFoot){ const ci = carVsCar(P, cop); if (ci > 4) addHeat(60); imp = Math.max(imp, ci); }
    bodies.push(cop);
  }
  for (let i = 0; i < COPS.length; i++) if (COPS[i].active) for (let j = i + 1; j < COPS.length; j++) if (COPS[j].active) carVsCar(COPS[i], COPS[j]);
  stepTraffic(h, bodies);
  if (!G.onFoot && imp > 4 && G.crashCd <= 0){ G.crashCd = .45; sfx.crash(imp); CAM.shake = Math.min(.75, imp * .055);
    if (imp > 9.5) breakCombo();
    const fx = Math.sin(P.th), fz = Math.cos(P.th);
    debris.burst(P.x + fx * 1.9, P.y + .6, P.z + fz * 1.9, Math.min(18, Math.round(imp * 1.2)), CAR_COLORS[save.color] || 0xc81d25, false);
    damageCar(clamp((imp - 3.5) * 2.5, 4, 36), P.x + fx * 1.9, P.z + fz * 1.9);
    if (G.mission && G.mission.id === 'poha' && imp > 6){ G.mission.quality = Math.max(0, G.mission.quality - 10); toast('Poha gir raha hai! Garmi -10% 😬'); } }
}
function frame(now){
  requestAnimationFrame(frame);
  try { tick(now); } catch(e){ console.error(e); showErr(e && e.message || String(e)); }
}
function tick(now){
  let dt = (now - last) / 1000; last = now; if (!(dt > 0)) dt = .016; const rawDt = dt; dt = Math.min(dt, .05);
  fpsAcc += rawDt; fpsN++; if (fpsAcc > 1){ G.fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
  if (G.state === 'pause' || G.state === 'loading' || G.mapOpen || G.garOpen){ if (G.state === 'pause' || G.mapOpen || G.garOpen) renderer.render(scene, camera); return; }
  if (G.state === 'menu'){
    G.t += dt; setTouchVis(false);
    const a = G.t * .06, fx = -105, fz = 10;
    camera.position.set(fx + Math.cos(a) * 75, 26 + Math.sin(G.t * .2) * 4, fz + Math.sin(a) * 75); camera.fov = 55; camera.updateProjectionMatrix(); camera.lookAt(fx, 8, fz + 8);
    updateWorld(dt, { x: fx, y: 0, z: fz }); stepTraffic(dt, [{ x: fx, z: fz }]); stepPeds(dt, { x: fx, z: fz }, 0); stepCows(dt, { x: fx, z: fz }); P.sync();
    renderer.render(scene, camera); return;
  }
  // ---- driving / on-foot ----
  G.t += dt; setTouchVis(isTouch);
  acc += dt; let n = 0; while (acc >= STEP && n < 4){ physics(STEP); acc -= STEP; n++; } if (n >= 4) acc = 0;
  G.freeze = Math.max(0, G.freeze - dt); G.crashCd -= dt; G.hitCd -= dt; G.vehCd = Math.max(0, G.vehCd - dt); G.comboT -= dt; G.hintT -= dt; G.markerCd -= dt;
  // Street food buff timer & rainbow neon animation
  if (G.buff && G.buffT > 0){
    G.buffT -= dt;
    if (G.buffT <= 0){ G.buff = null; G.buffT = 0; applyUpgradesToPlayer(); toast('🍲 Street food power-up khatam!', 1.8); }
  }
  if (save.neon === 'rainbow' && NEON_OBJ.mat && NEON_OBJ.mesh && NEON_OBJ.mesh.visible){
    NEON_OBJ.mat.color.setHSL((G.t * .35) % 1, 1, .55);
  }
  stepCombo(dt); stepLiveEvents(dt);
  const pos = curPos();
  nearFood = findNearFood(pos.x, pos.z);
  P.sync(); if (PM.bar){ const on = (G.t * 6 | 0) % 2; PM.bar.red.color.setRGB(on ? 3 : .2, 0, 0); PM.bar.blue.color.setRGB(0, 0, on ? .2 : 3); }
  if (RIVAL.m.root.visible) RIVAL.sync();
  for (const c of COPS) if (c.active){ c.sync(); const on = (G.t * 6 | 0) % 2; c.m.bar.red.color.setRGB(on ? 3 : .2, 0, 0); c.m.bar.blue.color.setRGB(0, 0, on ? .2 : 3); }
  // Stunt ramp launch & landing rewards
  if (!G.onFoot && P.justLaunched){ sfx.nitro(); toast('🚀 UDTA INDORE! AIRTIME!', 1.4); }
  if (!G.onFoot && P.lastJump){
    const jp = P.lastJump; P.lastJump = null;
    const mult = G.buff === 'swag' ? 3 : 1;
    const rw = Math.round(clamp(jp.dist * 4, 25, 300) * mult);
    const isRec = jp.dist > (save.bestJump || 0);
    if (isRec){ save.bestJump = jp.dist; G.dirty = true; }
    sfx.pass(); CAM.shake = Math.max(CAM.shake, .22);
    smoke.emit(P.x, P.y + .2, P.z, 0, .8, 0, 1.8, .9);
    addMoney(rw, `🚀 ${jp.dist}m STUNT JUMP!${isRec ? ' NEW RECORD!' : ''} +₹${rw}`);
    addSkill(Math.round(jp.dist * 2.5));
    progressLiveEvent('air', jp.dist);
    if (jp.dist >= 18) unlockAch('jump');
  }
  // MP-09 Speed Traps (Radar Cameras)
  if (!G.onFoot) stepSpeedTraps(dt, P, (st, kmh) => {
    const stars = kmh >= 140 ? 3 : kmh >= 105 ? 2 : 1;
    const prev = save.traps[st.id] || 0, isRec = kmh > prev;
    if (isRec){ save.traps[st.id] = kmh; G.dirty = true; }
    const rw = stars * 70 + (isRec ? 50 : 0);
    const fl = $('flashOv'); if (fl){ fl.style.opacity = .55; setTimeout(() => { fl.style.opacity = 0; }, 140); }
    sfx.beep(true);
    addMoney(rw, `📷 ${st.name}: ${kmh} km/h! ${'⭐'.repeat(stars)}${isRec ? ' RECORD!' : ''} +₹${rw}`);
    addSkill(stars * 25);
    if (kmh >= 125) unlockAch('trap');
  });
  const isCow = P_SPEC.kind === 'cow' || P_SPEC.kind === 'goldcow';
  // brake lights (skip cow eyes!)
  if (!isCow) PM.lights.color.setScalar(lerp(.6, 1.7, WORLD.nightK) * (!G.onFoot && P.ctl.brk && P.vf > .5 ? 1.6 : 1));
  updateWorld(dt, pos); updateHeadlights();
  stepPeds(dt, pos, G.onFoot ? 0 : P.speed, G.onFoot ? null : onPedHit, G.onFoot ? onPedPunch : null); stepCows(dt, pos, G.onFoot ? 0 : P.speed, G.onFoot ? null : onCowHit);
  stepPickups(dt, pos, type => { if (type === 'coin'){ sfx.coin(); addMoney(10, '🪙 +₹10'); addSkill(8); } else { sfx.jalebi(); G.nitro = Math.min(1, G.nitro + .5); toast('🍥 Garam jalebi! Nitro bhar gaya'); } });
  // custom waypoint GPS
  if (!DEST.on && G.wp){
    G.gpsT -= dt; if (G.gpsT <= 0){ G.gpsT = .5; G.gps = routeTo(pos.x, pos.z, G.wp[0], G.wp[1]); }
    if (Math.hypot(pos.x - G.wp[0], pos.z - G.wp[1]) < 15){ G.wp = null; G.gps = null; sfx.coin(); toast('📍 Waypoint pe pahuch gaye bhiya!'); }
  }
  // drift + damage smoke
  const fx = Math.sin(P.th), fz = Math.cos(P.th);
  if (!G.onFoot && !isCow && P.drift > 0){ G.driftScore += P.drift * dt * 2; G.driftIdle = 0; if (Math.random() < .9) for (const s of [-.8, .8]) smoke.emit(P.x - fx * 1.4 - fz * s, .3, P.z - fz * 1.4 + fx * s, (Math.random() - .5), .6, (Math.random() - .5), 1.2, 1.4); }
  else { G.driftIdle += dt; if (G.driftIdle > .5 && G.driftScore > 0){ if (G.driftScore > 8){ const rw = Math.round(G.driftScore * (G.buff === 'swag' ? 3 : 1)); addMoney(rw, `JHAKKAS DRIFT! +₹${rw} 🔥`); addSkill(Math.round(G.driftScore)); progressLiveEvent('drift', G.driftScore); unlockAch('drift'); } G.driftScore = 0; } }
  if (!isCow && G.hp < 60 && Math.random() < (G.hp < 25 ? .75 : .35)){ smoke.emit(P.x + fx * 1.6 + (Math.random() - .5) * .6, P.y + 1.05, P.z + fz * 1.6 + (Math.random() - .5) * .6, (Math.random() - .5) * .7, 1.6, (Math.random() - .5) * .7, G.hp < 25 ? 1.5 : .9, 1.1); if (G.hp < 20 && Math.random() < .35) debris.burst(P.x + fx * 1.6, P.y + 1.0, P.z + fz * 1.6, 2, 0xff6d00, false); }
  if (!G.onFoot && WORLD.wet > .3 && P.speed > 12 && Math.random() < .6) smoke.emit(P.x - fx * 2.4 + (Math.random() - .5) * 1.6, .25, P.z - fz * 2.4, -P.vx * .1, .8, -P.vz * .1, .8, .6);
  if (!G.onFoot && !isCow && (P.ctl.nitro || G.buff === 'garadu')) smoke.emit(P.x - fx * 2.5, P.y + .45, P.z - fz * 2.5, -fx * 3, .3, -fz * 3, G.buff === 'garadu' ? .85 : .5, .35);
  smoke.step(dt); debris.step(dt);
  // missions + free-roam police
  missionProximity(); updateMission(dt); updateWanted(dt);
  for (const m of MISSIONS){ m.sp.position.y = 4.2 + Math.sin(G.t * 2.5) * .3; }
  for (const f of FOOD_STALLS){ if (f.sp) f.sp.position.y = 4.2 + Math.sin(G.t * 2.8) * .25; }
  if (DEST.on){ DEST.sprite.position.y = 10 + Math.sin(G.t * 2.5) * .5; }
  updateCamera(dt, pos, !G.onFoot && !!P.ctl.nitro);
  // sound
  sfx.engine(G.onFoot ? 0 : P.speed, G.onFoot ? 0 : P.ctl.thr, !G.onFoot && !G.wrecked && !isCow, P_SPEC.kind);
  sfx.screech(!G.onFoot && !isCow && P.drift > 0 ? clamp(P.drift / 11, 0, 1) : 0);
  sfx.rain(WORLD.rainK); sfx.radioStep(dt, true);
  let cd = 1e9; for (const c of COPS) if (c.active) cd = Math.min(cd, Math.hypot(c.x - pos.x, c.z - pos.z)); sfx.siren(cd < 1e8 ? clamp(1 - cd / 220, .15, 1) : 0, G.t);
  updateHUD(dt); updateZone(dt); drawMinimap(); updateNavArrows(dt);
  G.saveT += dt; if (G.saveT > 8 && G.dirty){ G.saveT = 0; G.dirty = false; persist(); }
  renderer.render(scene, camera);
}

// ============================== INIT ==============================
function setStarterCar(kind){
  if (!VEH_SPECS[kind]) kind = 'sedan';
  save.carKind = kind; persist();
  const ref = G.onFoot ? FOOT : P;
  const prevX = ref ? ref.x : -70, prevZ = ref ? ref.z : -16, prevTh = ref ? ref.th : -Math.PI / 2;
  if (P) PARKED = PARKED.filter(v => v.car !== P);
  if (PM && PM.root) disposeVehicleModel(PM);
  const { model, spec } = buildDrivable(kind, CAR_COLORS[save.color] ?? CAR_COLORS[0]);
  PM = model; P_SPEC = spec;
  P = new Car(PM, spec); P.r = spec.r; P.off = spec.off; P.isPlayer = true;
  G.hp = 100; G.wrecked = false;
  if (G.onFoot){ G.onFoot = false; if (FOOT.model) FOOT.model.root.visible = false; }
  if (HEAD.spot) attachHeadlightsTo(PM); else setupHeadlights(PM);
  applyUpgradesToPlayer();
  P.place(prevX, prevZ, prevTh); CAM.init = false;
  document.querySelectorAll('#carBtns .tbtn').forEach(b => b.classList.toggle('sel', b.dataset.ck === kind));
  const spd = Math.round(clamp((spec.maxV / 52) * 100, 15, 100));
  const acc = Math.round(clamp((spec.acc / 22) * 100, 15, 100));
  const str = Math.round(clamp(((1.65 - spec.armor) / 1.35) * 100, 15, 100));
  $('carStats').innerHTML = `<div style="color:#ffd54f;font-weight:800;margin-bottom:2px">${spec.trait}</div>`
    + `<div class="srow"><span>Speed</span><div class="strack"><div class="sfill" style="width:${spd}%"></div></div></div>`
    + `<div class="srow"><span>Accel</span><div class="strack"><div class="sfill" style="width:${acc}%"></div></div></div>`
    + `<div class="srow"><span>Strength</span><div class="strack"><div class="sfill" style="width:${str}%;background:linear-gradient(90deg,#43a047,#7dff8a)"></div></div></div>`;
}
function init(){
  buildCity();
  for (const [x, z] of lampsPos) circles.push({ x, z, r: .22 });
  indexCircles();
  buildTraffic(); buildPeds(); buildCows(); buildPickups(); buildStuntRamps(); buildSpeedTraps(); buildFoodStalls(); setupMarkers(); setupRaceArrows(); buildMinimap(); scene.add(smoke.pts); scene.add(debris.mesh);
  FOOT.model = buildPlayerChar();
  // Starter car buttons in Options (Indore's most popular 4W & 2W!)
  const cbox = $('carBtns');
  [['swift', '🚗 Swift'], ['creta', '🚙 Creta'], ['suv', '🚙 Thar'], ['sedan', '🚗 Dzire'], ['wagonr', '🚐 Wagon R'], ['nexon', '🚙 Nexon'], ['bike', '🏍️ Bullet'], ['splendor', '🏍️ Splendor+'], ['pulsar', '🏍️ Pulsar'], ['scooter', '🛵 Activa'], ['auto', '🛺 Auto']].forEach(([k, label]) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tbtn'; b.dataset.ck = k; b.textContent = label;
    b.onclick = () => setStarterCar(k); cbox.appendChild(b);
  });
  setStarterCar(save.carKind || 'swift');
  // Parked real Indore vehicles around the city so you can hop out and switch rides!
  [
    ['creta', 0xf5f5f5, -52, -24, Math.PI / 2, 'MP09 CRETA'],
    ['splendor', 0x1c1e22, -62, -24, -Math.PI / 2, 'MP09 SPLNDR'],
    ['scooter', 0xf5f5f5, -78, -24, -Math.PI / 2, 'MP09 ACTIVA'],
    ['auto', 0xffffff, -88, -24, -Math.PI / 2, 'MP09 AUTO'],
    ['scooter', 0xe53935, 105, -48, .6, 'ZOMATA 2W'],
    ['pulsar', 0xd32f2f, 118, -56, .6, 'SWIGGY 2W'],
    ['scooter', 0xf8cb46, 160, -10, Math.PI / 2, 'BLINKIT 8M'],
    ['suv', 0x111317, 242, -255, -2.3, 'MP09 THAR'],
    ['nexon', 0x1565c0, 212, -175, .66, 'MP09 NEXON'],
    ['wagonr', 0xd8dce0, 72, -12, 0, 'MP09 WAGONR'],
    ['bus', 0xffffff, 190, -190, .66, 'INDORE IBUS'],
  ].forEach(([kind, col, x, z, th, plate]) => {
    const { model, spec } = buildDrivable(kind, col, plate);
    const car = new Car(model, spec); car.r = spec.r; car.off = spec.off;
    car.place(x, z, th); PARKED.push({ car, spec, hp: 100 });
  });
  const rm = buildHeroCar(0xf2b705, 'PAPPU 007'); scene.add(rm.root); rm.root.visible = false; RIVAL = new Car(rm, { maxV: 39, acc: 15, grip: 10 });
  for (let i = 0; i < 3; i++){
    const stripe = [{ g: at(boxG(1.96, .16, 4.2), 0, .82, 0), c: 0x1565c0 }];
    const cm = buildHeroCar(0xf5f5f5, 'MP09 POLICE', { suv: true, L: 4.6, W: 1.9, lightbar: true, stripe });
    scene.add(cm.root); cm.root.visible = false; const c = new Car(cm, VEH_SPECS.police); c.active = false; COPS.push(c);
  }
  $('repBtn').onclick = () => repairCar(false);
  $('bribeBtn').onclick = () => bribePolice();
  $('garBtn').onclick = () => openGarage();
  $('closeGar').onclick = closeGarage;
  $('garOv').onclick = e => { if (e.target === $('garOv')) closeGarage(); };
  document.querySelectorAll('#garTabs .tbtn').forEach(b => { b.onclick = () => { garTab = b.dataset.gt; renderGarage(); }; });
  $('c').addEventListener('mousedown', e => { if (G.state === 'drive' && !G.mapOpen && !G.garOpen && G.onFoot){ if (e.button === 0) action('punch'); else if (e.button === 2) action('kick'); } });
  $('c').addEventListener('contextmenu', e => { if (G.onFoot) e.preventDefault(); });
  $('mm').title = 'Click to open full Indore map (M)';
  $('mm').onclick = () => { if (G.state === 'drive') openMap(); };
  $('closeMap').onclick = closeMap;
  $('clearWp').onclick = () => { G.wp = null; if (!DEST.on) G.gps = null; drawBigMap(); toast('GPS hata diya'); };
  $('bigMap').onclick = e => {
    const r = e.target.getBoundingClientRect();
    const wx = clamp(((e.clientX - r.left) / r.width) * 800 - 400, -390, 390);
    const wz = clamp(((e.clientY - r.top) / r.height) * 800 - 400, -390, 390);
    G.wp = [wx, wz]; G.gps = routeTo(curPos().x, curPos().z, wx, wz); G.gpsT = .5;
    drawBigMap(); toast(`📍 GPS lag gaya: ${zoneName(wx, wz)}`, 2);
  };
  // menu
  const sw = $('swatches');
  CAR_COLORS.forEach((col, i) => { const d = document.createElement('div'); d.className = 'sw' + (i === save.color ? ' sel' : ''); d.style.background = '#' + new THREE.Color(col).getHexString(THREE.SRGBColorSpace);
    d.onclick = () => { save.color = i; persist(); if (PM.dmg && PM.dmg.setColor) PM.dmg.setColor(col); else PM.paintM.color.set(col); sw.querySelectorAll('.sw').forEach((e, j) => e.classList.toggle('sel', j === i)); }; sw.appendChild(d); });
  for (const id of ['timeBtns', 'timeBtnsP']){
    const box = $(id);
    TIME_MODES.forEach(([m, label]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'tbtn'; b.dataset.tm = m; b.textContent = label; b.onclick = () => applyTimeMode(m, G.state !== 'drive'); box.appendChild(b); });
  }
  for (const id of ['weatherBtns', 'weatherBtnsP']){
    const box = $(id);
    WEATHER_MODES.forEach(([m, label]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'tbtn wbtn'; b.dataset.wm = m; b.textContent = label; b.onclick = () => applyWeatherMode(m, G.state !== 'drive'); box.appendChild(b); });
  }
  $('clock').title = 'Click to switch Day / Night / Auto (T)';
  $('clock').onclick = () => { if (G.state === 'drive') cycleTimeMode(); };
  $('radio').title = 'Click to switch FM Radio station (G)';
  $('radio').onclick = () => { if (G.state === 'drive') cycleRadio(); };
  applyTimeMode(save.timeMode || 'day', true);
  applyWeatherMode(save.weatherMode || 'clear', true);
  applyRadio(save.radio ?? 0, true);
  $('optBtn').onclick = () => $('optOv').classList.remove('hidden');
  $('ctrlBtn').onclick = () => $('ctrlOv').classList.remove('hidden');
  $('optBtnP').onclick = () => $('optOv').classList.remove('hidden');
  $('ctrlBtnP').onclick = () => $('ctrlOv').classList.remove('hidden');
  $('closeOpt').onclick = () => $('optOv').classList.add('hidden');
  $('closeCtrl').onclick = () => $('ctrlOv').classList.add('hidden');
  $('optOv').onclick = e => { if (e.target === $('optOv')) $('optOv').classList.add('hidden'); };
  $('ctrlOv').onclick = e => { if (e.target === $('ctrlOv')) $('ctrlOv').classList.add('hidden'); };
  if (G.money > 0) $('saveTxt').textContent = `💰 ₹${G.money.toLocaleString('en-IN')}  •  🏆 Lv.${getRank(save.xp).lv} ${getRank(save.xp).name}` + (save.bestRace ? `  •  🏁 Best ${fmtT(save.bestRace)}` : '');
  if (isTouch) $('helpK').innerHTML = '<div style="grid-column:1/-1;text-align:center">◀ ▶ steer &nbsp;•&nbsp; GAS / BRAKE &nbsp;•&nbsp; 🚪 utro/gaadi badlo &nbsp;•&nbsp; 🗺️ map tap &nbsp;•&nbsp; 🔧 Garage &nbsp;•&nbsp; <b>E</b> mission/food</div>';
  const play = $('play'); play.disabled = false; play.textContent = 'CHALO BHIYA! ▶';
  play.onclick = () => { $('optOv').classList.add('hidden'); $('ctrlOv').classList.add('hidden'); startGame(); };
  G.state = 'menu';
  if (/debug/.test(location.hash)) window.__city = {
    G, P, FOOT, WORLD, TRAFFIC, COPS, RIVAL, PEDS, COWS, PARKED, STUNT_RAMPS, SPEED_TRAPS, FOOD_STALLS, renderer, scene, CAM,
    warp(x, z, th){ const t = curPos(); if (G.onFoot){ FOOT.x = x; FOOT.z = z; FOOT.th = th || 0; } else P.place(x, z, th || 0); CAM.init = false; },
    set(k, v){ if (k === 'hour'){ WORLD.hour = v; } else if (k === 'rain'){ WORLD.rainTarget = v; WORLD.rainK = v; WORLD.wet = v; WORLD.weatherT = 999; } else if (k === 'freeze') WORLD.frozen = v; else if (k === 'money') G.money = v; },
    start(id){ startMission(id); }, play(){ startGame(); }, addHeat, damageCar, repairCar, clearWanted, bribePolice, toggleVehicle, openMap, closeMap, openGarage, closeGarage, buyFood, doMelee,
    info(){ const pos = curPos(); return { state: G.state, onFoot: G.onFoot, veh: P_SPEC.name, mapOpen: G.mapOpen, garOpen: G.garOpen, x: pos.x, z: pos.z, y: pos.y, th: pos.th, speed: pos.speed, hp: G.hp, wrecked: G.wrecked, wanted: G.wanted, cops: COPS.filter(c => c.active).length, fps: G.fps, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, mission: G.mission && G.mission.id, money: G.money, xp: save.xp, rank: getRank(save.xp).name, buff: G.buff, skMult: G.skMult, zone: G.zone, hour: WORLD.hour, night: WORLD.nightK, traffic: TRAFFIC.filter(t => t.spawned).length }; },
  };
}
try { init(); } catch(e){ console.error(e); showErr('Init: ' + (e && e.message || e)); }
requestAnimationFrame(frame);
})();
