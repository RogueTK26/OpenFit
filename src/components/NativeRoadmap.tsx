/*
 * Module: NativeRoadmap.tsx | Role: Displays Linux/Android native driver blueprints and hardware feasibility matrix.
 * Constraints: Imports code snippets from src/data/nativeSnippets.ts to keep component well under 500 lines.
 */

import React, { useState } from 'react';
import {
  Terminal,
  Smartphone,
  Copy,
  Check,
  Layers,
  Zap,
} from 'lucide-react';
import {
  ANDROID_KOTLIN_CODE,
  HEALTH_CONNECT_WEIGHT_CODE,
  LINUX_RUST_CODE,
} from '../data/nativeSnippets';

export const NativeRoadmap: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'linux' | 'android' | 'wearables' | 'matrix'>('linux');
  const [copiedIndex, setCopiedIndex] = useState<string | null>(null);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(id);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Native Architecture & Cross-Platform Roadmap
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Production engineering blueprints for running Wii Fit clones on Linux (Desktop/Steam Deck) and Android
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            onClick={() => setActiveTab('linux')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'linux'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Linux Native
          </button>
          <button
            onClick={() => setActiveTab('android')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'android'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Android Native
          </button>
          <button
            onClick={() => setActiveTab('wearables')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'wearables'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Wearables & Scale
          </button>
          <button
            onClick={() => setActiveTab('matrix')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'matrix'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Feasibility Matrix
          </button>
        </div>
      </div>

      {activeTab === 'linux' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <Terminal className="h-5 w-5 text-cyan-500" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Linux Native Stack (Desktop & Steam Deck)
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Linux has the highest compatibility of any modern OS for the Nintendo Wii Balance Board.
              The Linux kernel has included the <code className="text-xs font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">hid-wiimote</code> driver
              since version 3.1, which automatically registers the board as an input and hardware monitor device.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1">
                <span className="text-xs font-bold text-cyan-600 dark:text-cyan-400 uppercase">1. Bluetooth Pairing</span>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Pair via standard <code className="font-mono">bluetoothctl</code> using the red sync button. No PIN prompt is required in BlueZ.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1">
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase">2. Direct HID Access</span>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Access <code className="font-mono">/dev/hidrawX</code> with user udev rules for zero-latency 50Hz report reading without root.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1">
                <span className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase">3. Engine Choices</span>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Recommended: <strong>Tauri + Rust</strong> for lightweight UI, or <strong>Godot Engine</strong> with C++ GDExtension for 3D physics minigames.
                </p>
              </div>
            </div>
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-xs">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-800 bg-slate-900/60 text-xs font-mono text-slate-300">
              <span>wii_balance_board.rs (Rust hidapi / hidraw driver)</span>
              <button
                onClick={() => copyToClipboard(LINUX_RUST_CODE, 'linux')}
                className="flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                {copiedIndex === 'linux' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedIndex === 'linux' ? 'Copied' : 'Copy Code'}</span>
              </button>
            </div>
            <pre className="p-5 text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed">
              <code>{LINUX_RUST_CODE}</code>
            </pre>
          </div>
        </div>
      )}

      {activeTab === 'android' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-cyan-500" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Android Native Stack (Smartphones, Tablets & Android TV)
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              On Android, connecting to legacy Bluetooth HID devices requires either the official{' '}
              <code className="text-xs font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">BluetoothHidHost</code> profile
              (available in Android 9+ with system permissions) or direct raw L2CAP sockets using reflection on PSM 0x11 and 0x13.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-2">
                <span className="text-xs font-bold text-cyan-600 dark:text-cyan-400 uppercase">Bluetooth Socket Architecture</span>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  The Balance Board operates over standard Bluetooth 2.0+EDR. Opening an L2CAP socket directly to the device's MAC address connects the interrupt stream without requiring root or firmware modifications.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-2">
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase">Jetpack Compose UI & Health Connect</span>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Compose delivers high-performance 60-120fps hardware-accelerated canvas rendering for CoP trajectory plotting. Google Health Connect API provides seamless writing of daily weight, active calories, and heart rate history.
                </p>
              </div>
            </div>
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-xs">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-800 bg-slate-900/60 text-xs font-mono text-slate-300">
              <span>WiiBalanceBoard.kt (Android L2CAP socket driver)</span>
              <button
                onClick={() => copyToClipboard(ANDROID_KOTLIN_CODE, 'android')}
                className="flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                {copiedIndex === 'android' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedIndex === 'android' ? 'Copied' : 'Copy Code'}</span>
              </button>
            </div>
            <pre className="p-5 text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed">
              <code>{ANDROID_KOTLIN_CODE}</code>
            </pre>
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-xs">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-800 bg-slate-900/60 text-xs font-mono text-slate-300">
              <span>HealthConnectWeightBridge.kt (WeightRecord + WebView JavascriptInterface)</span>
              <button
                onClick={() => copyToClipboard(HEALTH_CONNECT_WEIGHT_CODE, 'hc-android')}
                className="flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                {copiedIndex === 'hc-android' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedIndex === 'hc-android' ? 'Copied' : 'Copy Code'}</span>
              </button>
            </div>
            <pre className="p-5 text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed">
              <code>{HEALTH_CONNECT_WEIGHT_CODE}</code>
            </pre>
          </div>
        </div>
      )}

      {activeTab === 'wearables' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Zap className="h-4 w-4 text-cyan-500" />
                Amazfit Balance 2 Integration
              </h3>
              <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-3 leading-relaxed">
                <li>
                  <strong>Direct BLE GATT Heart Rate:</strong> Exposes standardized UUID <code className="font-mono text-slate-800 dark:text-slate-200">0x180D</code> (Characteristic <code className="font-mono">0x2A37</code>). Reads live pulse and RR intervals in both Linux (BlueZ) and Android.
                </li>
                <li>
                  <strong>Running Cadence Service:</strong> UUID <code className="font-mono text-slate-800 dark:text-slate-200">0x1814</code> provides real-time step cadence for Wii Fit aerobic step routines.
                </li>
                <li>
                  <strong>Zepp OS OpenAPI:</strong> Provides cloud and local companion app APIs for VO2 max, sleep recovery scores, and daily workout synchronization.
                </li>
              </ul>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Layers className="h-4 w-4 text-emerald-500" />
                Renpho Morphoscan Nova Scale
              </h3>
              <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-3 leading-relaxed">
                <li>
                  <strong>Multi-Frequency BIA (8-Electrode):</strong> Sends multi-frequency impedance (50 kHz & 250 kHz) across hands and feet via BLE GATT custom service (<code className="font-mono">0xFFF0</code>) or standard <code className="font-mono">0x181B</code>.
                </li>
                <li>
                  <strong>Segmental Body Composition:</strong> Provides visceral fat rating, skeletal muscle mass, extracellular water ratio, and bone mineral content.
                </li>
                <li>
                  <strong>Fusion with Wii Fit:</strong> Enriches the traditional "Body Test" from basic BMI into clinical-grade body composition tracking.
                </li>
              </ul>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-3">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              EA Sports Active Straps & Monitors Reverse Engineering
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              The original EA Sports Active for Wii came in two hardware versions:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs text-slate-600 dark:text-slate-400">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                <span className="font-semibold text-slate-900 dark:text-white block mb-1">Version 1 (Wii Nunchuk Leg Strap)</span>
                Uses a neoprene thigh holster holding the standard Wii Nunchuk. Connects through the Wiimote's extension port and reads 3-axis accelerometer data via standard Wiimote extension registers (<code className="font-mono">0x00a40000</code>).
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                <span className="font-semibold text-slate-900 dark:text-white block mb-1">Version 2 (EA Sports Active 2 Wireless)</span>
                Uses 2.4GHz wireless arm/leg motion monitors and a heart rate strap connecting via a USB RF receiver (<code className="font-mono">VID 0x0e6f, PID 0x0013</code>). Standard USB HID reports send 6-axis IMU packets, fully readable via <code className="font-mono">libusb</code> on Linux and Android OTG.
              </div>
            </div>
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-xs">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-800 bg-slate-900/60 text-xs font-mono text-slate-300">
              <span>HealthConnectWeightBridge.kt (Android Health Connect WeightRecord Sync)</span>
              <button
                onClick={() => copyToClipboard(HEALTH_CONNECT_WEIGHT_CODE, 'hc-wearables')}
                className="flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                {copiedIndex === 'hc-wearables' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedIndex === 'hc-wearables' ? 'Copied' : 'Copy Code'}</span>
              </button>
            </div>
            <pre className="p-5 text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed">
              <code>{HEALTH_CONNECT_WEIGHT_CODE}</code>
            </pre>
          </div>
        </div>
      )}

      {activeTab === 'matrix' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="p-6 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Hardware Feasibility & Porting Comparison Matrix
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Technical breakdown of drivers, root requirements, connection interfaces, and engineering effort
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Device</th>
                  <th className="py-3 px-4">Linux Desktop</th>
                  <th className="py-3 px-4">Android Mobile</th>
                  <th className="py-3 px-4">Web / Chromium</th>
                  <th className="py-3 px-4">Root / Privileges</th>
                  <th className="py-3 px-4">Feasibility</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">Wii Balance Board</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">Native (hid-wiimote / hidraw)</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">L2CAP / BluetoothSocket</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">WebHID API (Chromium)</td>
                  <td className="py-3 px-4 text-slate-500">None (standard udev rule)</td>
                  <td className="py-3 px-4 font-bold text-emerald-600 dark:text-emerald-400">100% Feasible</td>
                </tr>
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">Amazfit Balance 2</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">BlueZ BLE GATT (0x180D)</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">BluetoothGatt / Health Connect</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">Web Bluetooth API</td>
                  <td className="py-3 px-4 text-slate-500">None</td>
                  <td className="py-3 px-4 font-bold text-emerald-600 dark:text-emerald-400">100% Feasible</td>
                </tr>
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">Renpho Morphoscan Nova</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">BlueZ BLE GATT (0x181B / 0xFFF0)</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">BluetoothGatt BIA decoding</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">Web Bluetooth API</td>
                  <td className="py-3 px-4 text-slate-500">None</td>
                  <td className="py-3 px-4 font-bold text-emerald-600 dark:text-emerald-400">100% Feasible</td>
                </tr>
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">EA Sports Active (USB Dongle)</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">libusb / hidraw</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">UsbManager (OTG Adapter)</td>
                  <td className="py-3 px-4 text-amber-500 font-medium">WebUSB (requires dongle)</td>
                  <td className="py-3 px-4 text-slate-500">OTG permission prompt</td>
                  <td className="py-3 px-4 font-bold text-emerald-600 dark:text-emerald-400">High Feasibility</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
