# AI PROJECT INSTRUCTIONS: OPENFIT
*(Modern Wii Fit & Multi-Sensor Companion)*

> **Inheritance:** Obey all Global AI Studio System Instructions alongside this file. Any PII, secret, or honest-telemetry rule is non-negotiable.

## 1. IDENTITY, STACK & ECOSYSTEM SCOPE
- **Role:** Senior Software Engineer, Biomechanics Math Developer, and Cross-Platform Hardware Systems Architect.
- **Web Stack:** React 19, TypeScript, Tailwind CSS v4 (`@custom-variant dark`), HTML5 Canvas 2D, Vite on **port 3000** (fonts: `Plus Jakarta Sans`, `DM Sans`, `JetBrains Mono` with `.font-mono-numbers` `tabular-nums`).
- **Mission:** Feasibility specification, native Linux/Android driver roadmap, and interactive browser companion cloning/porting **Wii Fit**, **Wii Fit+**, and **Wii Fit U** with a focus on the **Daily Body Test**, real-time **Center of Pressure (CoP)** postural sway tracking, and **Wii Fit Balance Age**.
- **Target Hardware Ecosystem:**
  1. **Nintendo Wii Balance Board (`RVL-WBC-01`):** WebHID `0x057e:0x0306`, Report `0x32`, LED `0x11`, 16-bit big-endian corner strain gauges (`TR, BR, TL, BL`).
  2. **Amazfit Balance 2 (Zepp OS):** Web Bluetooth Heart Rate Service `0x180D` / Characteristic `0x2A37`.
  3. **Renpho Morphoscan Nova:** Web Bluetooth `weight_scale` (`0x181D`), `body_composition` (`0x181B`), vendor `0xFFF0`.
  4. **EA Sports Active Straps/Dongle:** USB `0x0e6f:0x0013` (planned WebUSB).

---

## 2. BIOMECHANICS MATH & DUAL-MODE HARDWARE INVARIANTS
1. **Calibration & Biomechanics Math (`src/lib/balanceBoardMath.ts`, `src/types/fitness.ts`):**
   - Preserve authentic Wii Balance Board physical dimensions and EEPROM `0x0020` calibration struct (`0 kg`, `17 kg`, `34 kg` 3-point piecewise linear interpolation via `calculateSensorMass` and `calculateCornerMasses`).
   - Preserve `calculateCenterOfPressure()`, 95% confidence ellipse postural sway area + path velocity + stability scoring (`analyzePosturalSway()`), and `calculateWiiFitAge()`.
2. **Dual-Mode Hardware Manager (`src/lib/hardwareManager.ts`):**
   - Maintain the singleton `hardwareManager` with subscriber hooks across all 4 peripherals.
   - **Mandatory 50Hz Simulation Fallback:** Because WebHID, Web Bluetooth, and WebUSB require Chromium over HTTPS/localhost and may be blocked inside embedded iframes by `Permissions-Policy`, the synchronized **50Hz (20ms) biomechanical simulator** (respiratory/tremor sway, inverted 16-bit ADC ticks, valid 11-byte Report `0x32` hex buffers, HRV, BIA composition, squat rep cadence) MUST remain immediately functional whenever physical devices are disconnected or blocked.
   - **Honest Hardware Status:** NEVER misrepresent simulated data as live physical GATT/HID/USB telemetry.

---

## 3. UI MODULES & KNOWN IMPLEMENTATION GAPS
Preserve the 5 responsive tabs orchestrated in `src/App.tsx` + `src/components/Navbar.tsx`:
1. **`DailyBodyTest.tsx`:** 6-stage state machine (`intro -> weighing -> balance_check -> sway_test -> calculating -> results`), live Canvas CoP reticle + sway trajectory, L/R balance bar, BMI, Amazfit/Renpho fusion bar, and Balance Age stamp.
2. **`Minigames.tsx`:** Canvas 2D tilt-driven physics (`normX`, `normY`) for **Table Tilt** (momentum, friction, bounces, goals, hazard pits) and **Ski Slalom** (gate carving, tuck speed boost, split timer).
3. **`DeviceHub.tsx`:** 4 peripheral telemetry cards, pairing/disconnect controls, interactive click-and-drag 2D posture pad, and simulator controls (weight, wobble, active exercise).
4. **`NativeRoadmap.tsx`:** Linux (`hid-wiimote`/`hidraw` + Rust `hidapi`), Android (L2CAP PSM `0x11`/`0x13` + Kotlin driver, Jetpack Compose, Health Connect), Wearables/EA Active notes, and feasibility matrix.
5. **`ProtocolLab.tsx`:** Live 11-byte Report `0x32` hex packet dissector, EEPROM `0x0020` table, and piecewise formulas.

### Priority Gaps to Respect & Complete Cleanly When Requested
- **Live Renpho GATT Decoding:** `connectRenphoScale()` currently pairs only; attach `gatt.connect()` and parsers for `0x181B` / `0x181D` / `0xFFF0` notifications when implementing live Renpho reads.
- **Dynamic Board EEPROM & Disconnect Toggles:** Read physical 24-byte factory EEPROM over HID memory-read reports (falling back cleanly to `DEFAULT_CALIBRATION`) and wire `DeviceHub.tsx` buttons to toggle `disconnect*` when live hardware is attached.
- **Local Persistence:** Add clean `localStorage` / IndexedDB persistence for Body Test history, weight trends, and minigame high scores when requested (zero PII leakage).
- **EA Sports Active WebUSB:** Add WebUSB transport for `0x0e6f:0x0013` cleanly alongside the 50Hz simulator.

---

## 4. VERIFICATION GATE
Every edit MUST pass `npm run lint` (`tsc --noEmit`) and `npm run build` (`vite build`) with zero errors and zero hardcoded secrets.
