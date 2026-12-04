# Apex Formula

**Next-Generation Browser-Based 3D Formula Racing Simulator**

[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL2-000000?logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vite](https://img.shields.io/badge/Vite-8.3-646CFF?logo=vite&logoColor=white)](https://vite.dev/)

**Apex Formula** is a playable 3D Formula 1-inspired racing simulator built with **Three.js (WebGL2)**, **React**, **TypeScript**, and the **Web Audio API**. Race a full 20-driver, 10-constructor grid across 10 international circuits with realistic vehicle physics, tire thermals and wear, DRS & ERS management, dynamic weather, pit strategy, instant replays, and full keyboard, gamepad, and steering-wheel support—directly in the browser with zero installation.

---

## Features

### Vehicle Physics & Simulation
- **Hybrid Power Unit & Drivetrain**: Authentic 8-speed gearbox (Auto or Manual), V6 hybrid torque curve, ERS energy deployment/harvesting modes, and slipstreaming.
- **Aerodynamics**: Configurable front/rear wing downforce and drag, ride height sensitivity, and active **DRS** flap actuation inside designated track zones.
- **Tire Model & Thermals**: Pacejka-inspired grip model with 5 compounds (`Soft`, `Medium`, `Hard`, `Intermediate`, `Wet`), real-time tire core temperatures, degradation, thermal drop-off, wheelspin, and brake lockup.
- **Setup & Chassis Dynamics**: Tunable on/off-throttle differential, front/rear suspension stiffness, brake pressure & bias, fuel load burn, and structural wing/suspension damage plus punctures.
- **Dynamic Weather & Track Conditions**: Sunny, Cloudy, Drying, Rain, and Heavy Rain conditions with dynamic wet asphalt reflections and compound-specific wet grip.

### 3D Rendering & Audio
- **Procedural 3D Open-Wheel Cars**: Multi-part composite chassis featuring beveled nosecones, undercut sidepods, cooling intakes, titanium Halo, sculpted butterfly F1 steering wheel with live RPM LEDs, double-wishbone suspension, glowing carbon brake discs, rotating wheels, animated DRS flaps, and visible crash damage.
- **10 Procedural 3D Circuits**: Closed Catmull-Rom spline ribbons with elevation changes, kerbs, runoff areas, sponsor barriers, pit lanes, 10 color-coded team garages, illuminated 5-red-lights starting gantry, grandstands, floodlights, and themed environments (Day, Sunset, Night).
- **Procedural Web Audio Engine**: Real-time synthesized V6 turbo hybrid engine note, turbo whine, gearshift pops, tire squeal, wind rush, rain ambience, collision impacts, start-light tones, and race engineer radio chimes.
- **8 Camera Modes**: Chase, Cockpit, Halo, TV Pod, Front Wing, Rear, Side, and Broadcast with FOV speed kick, G-force head sway, and kerb/impact camera shake.

### Game Modes & Progression
- **Playable Modes**: Grand Prix, Championship, Career Mode (multi-round season calendar & standings), Time Trial, Practice, Qualifying, Sprint Race, Custom Race, Free Practice, and Multiplayer-ready session lobby.
- **Garage & Livery Studio**: Inspect cars with interactive 3D orbit framing and customize paint colors, finish (`Gloss`, `Matte`, `Metallic`), driver seat, and sponsor accents.
- **Real-Time Racing HUD**: Customizable telemetry overlays including Position Tower, 15-LED RPM shift bar, speed/gear, lap/sector deltas, tire temps & wear, fuel load, ERS/DRS status, car damage diagram, race flags (Yellow, VSC, Safety Car), live SVG minimap, Race Engineer radio, and interactive Pit Strategy box.
- **Instant Replay**: 60-second rolling race replay buffer with timeline scrubbing, camera switching, and playback speed controls (`0.25x` to `2x`).

### Hardware, Controls & Settings
- **Keyboard, Gamepad & Steering Wheel Support**: Built-in Gamepad API support (Xbox, PlayStation, Logitech, Thrustmaster) plus WebHID USB wheel pairing.
- **Calibration & Remapping**: Live steering, throttle, brake, and clutch telemetry gauges; adjustable deadzone, saturation, sensitivity curves, force feedback/vibration gain, driving assists (TC, ABS, Racing Line), and full key remapping.
- **Graphics Presets & Local Persistence**: `Ultra`, `High`, `Medium`, `Low`, and `Custom` presets with 16 individual toggles/sliders, automatic hardware fallback, and `localStorage` persistence for settings, setups, custom liveries, lap records, and career saves.

---

## Circuits Calendar

| # | Grand Prix | Circuit | Country | Length | Corners | Default Weather / Time |
|---|------------|---------|---------|--------|---------|------------------------|
| 1 | Italian Grand Prix | Autodromo Velocita | Italy | 5.79 km | 11 | Sunny / Day |
| 2 | British Grand Prix | Heritage Grand Prix Circuit | United Kingdom | 5.89 km | 18 | Cloudy / Day |
| 3 | Riviera Grand Prix | Principality Harbor Street Circuit | Monaco | 3.34 km | 19 | Sunny / Day |
| 4 | Belgian Grand Prix | Circuit des Ardennes | Belgium | 7.00 km | 19 | Rain / Day |
| 5 | Desert Twilight Grand Prix | Yas Oasis Marina Circuit | UAE | 5.28 km | 16 | Sunny / Sunset |
| 6 | Japanese Grand Prix | Sakura International Speedway | Japan | 5.81 km | 18 | Cloudy / Day |
| 7 | Singapore Night Grand Prix | Bayfront Marina Street Circuit | Singapore | 4.94 km | 19 | Sunny / Night |
| 8 | Austrian Grand Prix | Alpine Crest Ring | Austria | 4.32 km | 10 | Sunny / Day |
| 9 | Sao Paulo Grand Prix | Autodromo Paulista | Brazil | 4.31 km | 15 | Drying / Sunset |
| 10 | United States Grand Prix | Circuit of the Plains | United States | 5.51 km | 20 | Sunny / Day |

---

## Championship Constructors

10 original teams and 20 drivers with distinct performance specs (Power, Aero, Chassis, Reliability), liveries, and AI driving profiles:

- **Scuderia Rosso Corsa** (`#16` Charles Laurent, `#55` Luca Moretti)
- **Cobalt Aero Racing** (`#1` Maximus Vander, `#11` Sergio Cortez)
- **Stuttgart Silver Works** (`#63` George Sterling, `#12` Kimi Albrecht)
- **Woking Papaya GP** (`#4` Landon Bennett, `#81` Oscar Vance)
- **British Emerald Racing** (`#14` Fernando Navarro, `#18` Lance Harper)
- **Ecurie Bleu France** (`#10` Pierre Delacroix, `#31` Esteban Marchand)
- **Faenza Toro Squadra** (`#22` Yuki Takahashi, `#30` Liam Callahan)
- **Grove Heritage Motorsport** (`#23` Alex Sriprapha, `#43` Franco Mendoza)
- **Helvetia Carbon Racing** (`#27` Nico Keller, `#5` Gabriel Silva)
- **Carolina Track Dynamics** (`#87` Oliver Brooks, `#20` Kevin Lindholm)

---

## Default Controls

All bindings can be remapped in **Settings & Wheel** (`Wheel & Controls` tab). Gamepads and steering wheels are detected automatically upon input.

| Action | Default Key |
|--------|-------------|
| Throttle / Accelerate | `W` (or `Up Arrow`) |
| Brake / Reverse | `S` (or `Down Arrow`) |
| Steer Left / Right | `A` / `D` (or `Left` / `Right Arrow`) |
| Shift Up / Down (Manual) | `X` / `Z` |
| Toggle DRS | `E` |
| Cycle ERS Mode | `Q` |
| Cycle Camera | `C` |
| Request Pit Stop | `B` |
| Toggle Pit Limiter | `L` |
| Look Back | `V` |
| Pause Menu | `Esc` |

---

## Getting Started

### Prerequisites
- **Node.js** `20+` (or `22+` recommended)
- **npm** (or **bun**)
- A modern browser with **WebGL2** support (Chrome, Edge, Firefox, or Safari)

### Installation & Local Development

```bash
# 1. Clone the repository
git clone https://github.com/<your-username>/apex-formula.git
cd apex-formula

# 2. Install dependencies
npm install

# 3. Start the development server (http://localhost:3000)
npm run dev
```

### Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Starts the Vite development server on port `3000` |
| `npm run build` | Builds the production bundle into `dist/` |
| `npm run preview` | Previews the production build locally |
| `npm run lint` | Runs TypeScript type checking (`tsc --noEmit`) |
| `npx tsx --test src/sim/simulation.test.ts` | Runs the deterministic physics, track spline, collision, and championship unit tests |

---

## Project Structure

```text
├── index.html                   # Entry HTML & motorsport typography
├── metadata.json                # App metadata
├── vite.config.ts               # Vite & Tailwind v4 configuration
└── src/
    ├── App.tsx                  # Root state, navigation, and session orchestration
    ├── index.css                # Tailwind v4 global theme and HUD utility classes
    ├── data/
    │   ├── types.ts             # Shared TypeScript interfaces
    │   ├── teams.ts             # 10 constructors & 20 drivers database
    │   ├── circuits.ts          # 10 international circuits & spline waypoints
    │   └── storage.ts           # localStorage persistence, presets & defaults
    ├── sim/
    │   ├── track.ts             # Closed Catmull-Rom spline, arc-length LUT & projections
    │   ├── physics.ts           # Vehicle dynamics, tires, aero, ERS/DRS, collisions
    │   ├── ai.ts                # 19-car AI racing line, overtaking & pit strategy
    │   ├── championship.ts      # Points scoring, career progression, flags & penalties
    │   └── simulation.test.ts   # Unit tests for pure simulation modules
    ├── engine/
    │   ├── RaceEngine.ts        # Three.js WebGL2 loop, cameras, weather & replay buffer
    │   ├── carBuilder.ts        # Procedural 3D open-wheel car rig & animated parts
    │   ├── trackBuilder.ts      # Procedural 3D circuit, garages, gantry & scenery
    │   ├── textures.ts          # Procedural CanvasTexture generators
    │   ├── audio.ts             # Procedural Web Audio API sound engine
    │   └── input.ts             # Keyboard, Gamepad API & WebHID wheel manager
    └── components/
        ├── TitleMenu.tsx        # Main motorsport menu overlay
        ├── RacingHud.tsx        # Real-time telemetry HUD & pit strategy controls
        ├── GarageModal.tsx      # 3D car preview & custom livery editor
        ├── CarSetupModal.tsx    # Aero, diff, suspension, brake & fuel tuning
        ├── RaceConfigModal.tsx  # Grand Prix, Qualifying, Sprint, Time Trial & Lobby setup
        ├── CareerModal.tsx      # Season calendar, driver & constructor standings
        ├── SettingsModal.tsx    # Wheel calibration, graphics, camera/HUD & audio settings
        └── PauseAndResultsModal.tsx # Pause menu, replay controls & post-race podium
```

---

## Browser Compatibility

- **Desktop**: Chrome, Edge, Firefox, and Safari with WebGL2 enabled.
- **Steering Wheels**: Gamepad API works across modern desktop browsers; optional WebHID USB pairing is supported in Chromium-based browsers (Chrome/Edge) over HTTPS or `localhost`.
- **Performance Fallback**: Automatically detects software WebGL renderers and scales pixel ratio and shadow passes to maintain responsiveness.

---

## License

This project is open source and available under the [Apache-2.0 License](https://www.apache.org/licenses/LICENSE-2.0).
