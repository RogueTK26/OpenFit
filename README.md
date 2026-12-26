# OpenFit — Modern Wii Fit & Multi-Sensor Companion

**By Rogue TK Systems™** · Version `0.1.0` · Tier: `TIER_2_STANDARD`

OpenFit is an interactive browser companion, protocol workbench, and Linux/Android engineering roadmap for reviving *Wii Fit*, *Wii Fit+*, and *Wii Fit U* mechanics with legacy peripherals and modern wearables.

---

## Table of Contents

1. [Overview & Supported Hardware](#1-overview--supported-hardware)
2. [User Guide](#2-user-guide)
   - [Daily Body Test & Wii Fit Age](#daily-body-test--wii-fit-age)
   - [Balance Minigames](#balance-minigames)
   - [Device Hub & 50Hz Simulator](#device-hub--50hz-simulator)
   - [Health Connect Weight Sync](#health-connect-weight-sync)
   - [Universal Backup, Export/Import & Downgrade Warning](#universal-backup-exportimport--downgrade-warning)
3. [Development & Verification](#3-development--verification)
4. [Native Linux & Android Roadmap](#4-native-linux--android-roadmap)
5. [Support, Contact & Trademarks](#5-support-contact--trademarks)

---

## 1. Overview & Supported Hardware

| Device | Web Companion Transport | Native Linux / Android Path | Status |
| :--- | :--- | :--- | :--- |
| **Nintendo Wii Balance Board (`RVL-WBC-01`)** | WebHID (`0x057e:0x0306`, Report `0x32`) | Linux `hid-wiimote` / `/dev/hidrawX`; Android L2CAP (`0x11`/`0x13`) | Live WebHID + 50Hz Simulator |
| **Amazfit Balance 2 (Zepp OS)** | Web Bluetooth (`0x180D` / `0x2A37` HR) | BlueZ BLE GATT; Android `BluetoothGatt` | Live BLE HR + Simulator |
| **Renpho MorphoScan Nova** | Web Bluetooth pairing (`0x181B`/`0x181D`/`0xFFF0`) | BlueZ / Android `BluetoothGatt` BIA decoder | Pairing + BIA Simulator |
| **EA Sports Active Straps / RF Dongle** | Planned WebUSB (`0x0e6f:0x0013`) | `libusb` / Android `UsbManager` OTG | 50Hz Squat Simulator |

Because Chromium-based browsers on HTTPS/localhost are required for WebHID and Web Bluetooth—and embedded iframes may block hardware permissions—OpenFit includes a synchronized **50Hz (20ms) biomechanical simulator** that remains active whenever physical devices are disconnected. Simulated data is always clearly badged and never misrepresented as live hardware telemetry.

---

## 2. User Guide

### Daily Body Test & Wii Fit Age
1. Set your **Age** (`10–99`) and **Height** (`100–250 cm`) in the header bar.
2. Click **Start Daily Body Test** to step through:
   - **Weigh-In (3s):** Gravitational mass summed across all 4 strain gauges using Nintendo's 3-point piecewise linear formula (`0 kg`, `17 kg`, `34 kg`).
   - **Bilateral Balance Check (5s):** Live Left vs. Right foot weight distribution percentage.
   - **Postural Sway Test (10s):** 50Hz Center of Pressure `(CoP_x, CoP_y)` tracking and 95% confidence ellipse area (`mm²`) + path velocity (`mm/s`).
   - **Wii Fit Age Result:** Computes your Balance Age, posture assessment, and BMI, with optional one-click weight sync to Health Connect.

### Balance Minigames
- **Table Tilt:** Shift weight forward/back and left/right to tilt the tray, rolling marbles into green star goals while avoiding hazard pits.
- **Ski Slalom:** Carve laterally through red and blue gates; lean forward to tuck for higher downhill speed.

### Device Hub & 50Hz Simulator
- Pair live devices via **Pair Real WebHID Board**, **Pair BLE Heart Rate**, or **Pair BLE Scale** (disconnecting cleanly returns to the 50Hz simulator).
- Drag the **Interactive Balance Board** reticle or adjust **Simulated Body Weight**, **Physiological Sway Wobble**, and **Exercise Mode** sliders to test gameplay without physical hardware.

### Health Connect Weight Sync
- When OpenFit runs inside an Android WebView/host exposing `window.OpenFitAndroidBridge`, `WeightRecord` entries write directly to `androidx.health.connect.client` using `Mass.kilograms`, local `ZoneOffset`, and `Device.TYPE_SCALE` metadata.
- In standard desktop/mobile browsers, records stage in a persistent local queue with **Export Health Connect JSON** and **Export CSV** actions.
- **Simulated Data Safeguard:** Simulated readings are blocked from Health Connect sync by default unless you explicitly opt in via **Allow Simulated Test Records** or queue a simulated test record manually.

### Universal Backup, Export/Import & Downgrade Warning
Open **About & Support** in the footer (or top bar action) to export or restore a full OpenFit state JSON backup (`openfit-backup-v1.json`) covering Health Connect settings, queued weight records, and test profiles.
- **Unknown-Field Preservation:** Any unrecognized top-level keys from newer app versions are preserved inside `_preserved_future_data` across export/import round-trips; corrupted records are silently purged on import.
- **Downgrade Warning:** Importing a backup created by a newer OpenFit schema version (`schemaVersion > 1`) preserves unknown fields under `_preserved_future_data` but omits features introduced in newer builds until upgraded.

---

## 3. Development & Verification

```bash
npm install
npm run dev      # Starts Vite on http://localhost:3000
npm run lint     # Runs TypeScript check (tsc --noEmit)
npm run build    # Production Vite build
npm test         # Runs deterministic unit tests
```

---

## 4. Native Linux & Android Roadmap

Open the **Native Roadmap** tab in the app for copyable Rust (`hidapi`/`hidraw`) Linux drivers, Kotlin Android L2CAP (`PSM 0x11` / `0x13`) drivers, `HealthConnectWeightBridge.kt`, and the cross-platform feasibility matrix.

---

## 5. Support, Contact & Trademarks

- **Studio:** Rogue TK Systems™
- **In-App Support:** Open **About & Support** to copy prefilled system diagnostics or launch a support email (`support@roguetksystems.example`) with up to 5,000 characters of message context.
- **Trademarks:** See [TRADEMARKS.md](./TRADEMARKS.md).
