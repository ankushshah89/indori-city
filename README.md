# 🚗 Indori City — Open-World 3D Indore (MP-09)

A self-contained 3D open-world driving & action game set in **Indore**, built with Three.js.

## ▶️ Play Online
Once GitHub Pages is enabled, play directly in your browser at:
**https://ankushshah89.github.io/indori-city/**

*(Or download [`index.html`](./index.html) and open it directly in Chrome/Edge/Safari — zero server or internet required!)*

## 🗺️ Features
- **Real Indore Road Geometry & Geography:**
  - **Ring Road & Super Corridor (MR-10)** oval loop
  - **AB Road (BRTS iBus corridor)** diagonal spine
  - **MG Road** (Chandan Nagar → Rajwada → Regal Sq → Palasia → Saket → Khajrana)
  - **Kanh River** winding through central Indore
  - Iconic landmarks at true relative positions: **Rajwada Palace**, **Sarafa Bazaar**, **56 Dukan**, **Vijay Nagar Towers**, **Meghdoot Garden**, **C21 / Malhar Mall**, **Khajrana Ganesh Mandir**, **Annapurna Mandir**, **Lal Bagh**, and **Devi Ahilya Airport**
- **Distinct Vehicle Classes:**
  - 🏎️ **MP09 Turbo GT** — Fast & agile, fragile
  - 🚗 **MP09 Sedan** — Balanced all-rounder
  - 🚙 **MP09 Thar SUV** — Heavy & rugged armor
  - 🚓 **Police SUV** — Fast & armored
  - 🛺 **Indori Auto** — Tight turning, low top speed
  - 🚌 **Indore iBus** — Slow acceleration, unstoppable tank
- **GTA-Style Open-World Gameplay:**
  - Free-roam police chases (`★`–`★★★`) + **Police Bribe (`B`)**
  - Hop out on foot (`F`), switch into any parked/traffic/police vehicle, or fight pedestrians (`Space`/`Click` punch, `K`/`Right-Click` kick)
  - Progressive torn/broken vehicle crash damage + repair (`R`)
  - Realistic pedestrian & wandering cow collision physics
  - **3 Missions:** 🍛 Poha Delivery (56 Dukan), 🏁 Pappu se Race (2-lap Indore circuit with 3D road arrows & turn HUD), 🚨 Challan se Bhaago (Vijay Nagar)
  - Full-screen **Google-Maps-style Indore Map (`M`)** with click-to-set Dijkstra GPS routing
  - Day / Night / Auto cycle (`T`) + dynamic monsoon rain & lightning

## 🎮 Controls
| Key | Action |
|---|---|
| `W / ↑` | Gas / Walk |
| `S / ↓` | Brake / Reverse |
| `A D / ← →` | Steer / Turn |
| `SHIFT` | Nitro / Sprint |
| `SPACE` | Handbrake Drift / Punch (on foot) |
| `K` or `Q` | Kick (on foot) |
| `F` | Exit / Enter Vehicle |
| `M` | Full Indore Map & GPS |
| `B` | Bribe Police |
| `E` | Start Mission |
| `R` | Repair / Reset Car |
| `T` / `C` / `V` | Day-Night / Camera / Mute |

## 🛠️ Building from Source
```bash
python3 build.py
```
`build.py` bundles `src/p1_city.js`, `src/p2_vehicles.js`, `src/p3_world.js`, `src/p4_game.js` with tree-shaken Three.js and LZMA compression into the single playable [`index.html`](./index.html).
