import React, { useState, useRef } from 'react';
import {
  BalanceBoardTelemetry,
  AmazfitTelemetry,
  RenphoScaleTelemetry,
  EASportsActiveTelemetry,
} from '../types/fitness';
import { hardwareManager } from '../lib/hardwareManager';
import {
  Bluetooth,
  Sliders,
  Heart,
  Scale,
  Activity,
  Zap,
  RefreshCw,
} from 'lucide-react';

interface DeviceHubProps {
  balanceData: BalanceBoardTelemetry;
  amazfitData: AmazfitTelemetry;
  renphoData: RenphoScaleTelemetry;
  eaActiveData: EASportsActiveTelemetry;
}

export const DeviceHub: React.FC<DeviceHubProps> = ({
  balanceData,
  amazfitData,
  renphoData,
  eaActiveData,
}) => {
  const [connectStatus, setConnectStatus] = useState<string>('');
  const [isConnecting, setIsConnecting] = useState<boolean>(false);

  // Simulation controls state
  const [simWeight, setSimWeight] = useState(hardwareManager.simTargetWeightKg);
  const [simWobble, setSimWobble] = useState(hardwareManager.simWobbleAmount);
  const [exerciseMode, setExerciseMode] = useState(hardwareManager.simExerciseMode);

  // Interactive Balance Pad Dragging
  const padRef = useRef<HTMLDivElement | null>(null);
  const [isDraggingPad, setIsDraggingPad] = useState(false);

  const handlePadPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!padRef.current) return;
    const rect = padRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1; // -1 to 1
    const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1); // -1 to 1 (top is positive)

    hardwareManager.simTargetBalanceX = Math.max(-0.95, Math.min(0.95, x));
    hardwareManager.simTargetBalanceY = Math.max(-0.95, Math.min(0.95, y));
  };

  const handleConnectWii = async () => {
    if (!balanceData.isSimulated) {
      hardwareManager.disconnectWiiBalanceBoard();
      setConnectStatus('Disconnected Wii Balance Board. Returned to 50Hz simulator.');
      return;
    }
    setIsConnecting(true);
    setConnectStatus('Requesting Bluetooth HID for Nintendo Wii Balance Board...');
    const res = await hardwareManager.connectWiiBalanceBoard();
    setConnectStatus(res.message);
    setIsConnecting(false);
  };

  const handleConnectAmazfit = async () => {
    if (!amazfitData.isSimulated) {
      hardwareManager.disconnectAmazfit();
      setConnectStatus('Disconnected Amazfit BLE. Returned to HR simulator.');
      return;
    }
    setIsConnecting(true);
    setConnectStatus('Searching for Amazfit / BLE Heart Rate Service (0x180D)...');
    const res = await hardwareManager.connectAmazfit();
    setConnectStatus(res.message);
    setIsConnecting(false);
  };

  const handleConnectRenpho = async () => {
    if (!renphoData.isSimulated) {
      hardwareManager.disconnectRenpho();
      setConnectStatus('Disconnected Renpho BLE scale.');
      return;
    }
    setIsConnecting(true);
    setConnectStatus('Searching for Renpho Morphoscan / BLE Body Composition...');
    const res = await hardwareManager.connectRenphoScale();
    setConnectStatus(res.message);
    setIsConnecting(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Multi-Device Telemetry & Hardware Hub
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time sensor aggregation across Wii Balance Board, Amazfit 2, Renpho BIA Scale, and EA Active
          </p>
        </div>

        {connectStatus && (
          <div className="text-xs px-3 py-1.5 rounded-lg bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-800 text-cyan-700 dark:text-cyan-300">
            {connectStatus}
          </div>
        )}
      </div>

      {/* 4 Connected Devices Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Device 1: Wii Balance Board */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-cyan-50 dark:bg-cyan-950/50 flex items-center justify-center text-cyan-600 dark:text-cyan-400">
                  <Scale className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Wii Balance Board
                  </h3>
                  <span className="text-xs text-slate-400">RVL-WBC-01 (HID)</span>
                </div>
              </div>
              <span
                className={`flex items-center gap-1 text-xs font-medium ${
                  balanceData.isSimulated
                    ? 'text-cyan-600 dark:text-cyan-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    balanceData.isSimulated ? 'bg-cyan-500' : 'bg-emerald-500'
                  }`}
                />
                {balanceData.isSimulated ? 'Sim 50Hz' : 'WebHID'}
              </span>
            </div>

            <div className="space-y-3 pt-2">
              <div>
                <span className="text-xs text-slate-500">Total Mass:</span>
                <div className="font-mono-numbers text-2xl font-bold text-slate-900 dark:text-white">
                  {balanceData.totalWeightKg.toFixed(1)}{' '}
                  <span className="text-xs font-normal text-slate-400">kg ({balanceData.totalWeightLbs.toFixed(1)} lbs)</span>
                </div>
              </div>

              {/* 4 Load Cells */}
              <div className="grid grid-cols-2 gap-2 text-xs font-mono-numbers">
                <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400 block text-[10px]">Top Left:</span>
                  <span className="font-semibold">{balanceData.massKg.topLeft.toFixed(1)} kg</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400 block text-[10px]">Top Right:</span>
                  <span className="font-semibold">{balanceData.massKg.topRight.toFixed(1)} kg</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400 block text-[10px]">Bottom Left:</span>
                  <span className="font-semibold">{balanceData.massKg.bottomLeft.toFixed(1)} kg</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400 block text-[10px]">Bottom Right:</span>
                  <span className="font-semibold">{balanceData.massKg.bottomRight.toFixed(1)} kg</span>
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={handleConnectWii}
            disabled={isConnecting}
            className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <Bluetooth className="h-3.5 w-3.5" />
            {balanceData.isSimulated ? 'Pair Real WebHID Board' : 'Disconnect WebHID'}
          </button>
        </div>

        {/* Device 2: Amazfit Balance 2 */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-rose-50 dark:bg-rose-950/50 flex items-center justify-center text-rose-600 dark:text-rose-400">
                  <Heart className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Amazfit Balance 2
                  </h3>
                  <span className="text-xs text-slate-400">Zepp OS (BLE GATT)</span>
                </div>
              </div>
              <span
                className={`flex items-center gap-1 text-xs font-medium ${
                  amazfitData.isSimulated
                    ? 'text-cyan-600 dark:text-cyan-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    amazfitData.isSimulated ? 'bg-cyan-500' : 'bg-emerald-500'
                  }`}
                />
                {amazfitData.isSimulated ? 'BLE Sim' : 'Live BLE'}
              </span>
            </div>

            <div className="space-y-3 pt-2">
              <div>
                <span className="text-xs text-slate-500">Live Heart Rate:</span>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono-numbers text-2xl font-bold text-slate-900 dark:text-white">
                    {amazfitData.heartRateBpm}
                  </span>
                  <span className="text-xs font-normal text-slate-400">BPM</span>
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Step Cadence:</span>
                  <span className="font-mono-numbers font-semibold">{amazfitData.cadenceRpm} RPM</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Daily Steps:</span>
                  <span className="font-mono-numbers font-semibold">{amazfitData.stepCount.toLocaleString()}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">VO2 Max:</span>
                  <span className="font-mono-numbers font-semibold">{amazfitData.vo2Max} mL/kg</span>
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={handleConnectAmazfit}
            disabled={isConnecting}
            className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <Bluetooth className="h-3.5 w-3.5" />
            {amazfitData.isSimulated ? 'Pair BLE Heart Rate' : 'Disconnect BLE'}
          </button>
        </div>

        {/* Device 3: Renpho Morphoscan Nova */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                  <Activity className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Morphoscan Nova
                  </h3>
                  <span className="text-xs text-slate-400">Renpho 8-Electrode BIA</span>
                </div>
              </div>
              <span
                className={`flex items-center gap-1 text-xs font-medium ${
                  renphoData.isSimulated
                    ? 'text-cyan-600 dark:text-cyan-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    renphoData.isSimulated ? 'bg-cyan-500' : 'bg-emerald-500'
                  }`}
                />
                {renphoData.isSimulated ? 'BIA Sim' : 'Live BLE'}
              </span>
            </div>

            <div className="space-y-3 pt-2">
              <div>
                <span className="text-xs text-slate-500">Body Composition:</span>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono-numbers text-2xl font-bold text-slate-900 dark:text-white">
                    {renphoData.bodyFatPercent}%
                  </span>
                  <span className="text-xs font-normal text-slate-400">Body Fat</span>
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Skeletal Muscle:</span>
                  <span className="font-mono-numbers font-semibold">{renphoData.skeletalMusclePercent}%</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Total Water:</span>
                  <span className="font-mono-numbers font-semibold">{renphoData.waterPercent}%</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">BIA Impedance:</span>
                  <span className="font-mono-numbers font-semibold">{renphoData.dualImpedance50kHz} Ω</span>
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={handleConnectRenpho}
            disabled={isConnecting}
            className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <Bluetooth className="h-3.5 w-3.5" />
            {renphoData.isSimulated ? 'Pair BLE Scale' : 'Disconnect BLE'}
          </button>
        </div>

        {/* Device 4: EA Sports Active Strap */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center text-amber-600 dark:text-amber-400">
                  <Zap className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    EA Sports Active
                  </h3>
                  <span className="text-xs text-slate-400">Leg Strap Accelerometer</span>
                </div>
              </div>
              <span className="flex items-center gap-1 text-xs text-cyan-600 dark:text-cyan-400 font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-500" />
                Sim 50Hz
              </span>
            </div>

            <div className="space-y-3 pt-2">
              <div>
                <span className="text-xs text-slate-500">Squat Depth Detection:</span>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono-numbers text-2xl font-bold text-slate-900 dark:text-white">
                    {eaActiveData.squatDepthPercent}%
                  </span>
                  <span className="text-xs font-normal text-slate-400">Depth</span>
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Completed Reps:</span>
                  <span className="font-mono-numbers font-semibold">{eaActiveData.repCount} reps</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Accel Y (Squat axis):</span>
                  <span className="font-mono-numbers font-semibold">{eaActiveData.accelY.toFixed(2)} g</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Exercise Tempo:</span>
                  <span className="font-semibold text-cyan-600 dark:text-cyan-400 truncate max-w-[110px]">
                    {eaActiveData.tempoRhythm}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="w-full py-2 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-center text-[11px] text-slate-400">
            2.4GHz RF / USB Host Protocol
          </div>
        </div>
      </div>

      {/* Interactive Biomechanical Simulator Workbench */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-cyan-50 dark:bg-cyan-950/50 text-cyan-600 dark:text-cyan-400">
              <Sliders className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Live Sensor Simulator & Posture Pad
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click and drag on the balance pad to dynamically shift Center of Pressure and test games in real-time
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              hardwareManager.simTargetBalanceX = 0;
              hardwareManager.simTargetBalanceY = 0;
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer text-slate-600 dark:text-slate-300"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Center Posture
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          {/* Clickable 2D Balance Board Pad */}
          <div className="md:col-span-5 flex flex-col items-center">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Interactive Balance Board (Drag Cursor)
            </span>

            <div
              ref={padRef}
              onPointerDown={(e) => {
                setIsDraggingPad(true);
                handlePadPointer(e);
              }}
              onPointerMove={(e) => {
                if (isDraggingPad) handlePadPointer(e);
              }}
              onPointerUp={() => setIsDraggingPad(false)}
              onPointerLeave={() => setIsDraggingPad(false)}
              className="w-full max-w-[340px] aspect-4/3 rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 relative overflow-hidden cursor-crosshair select-none shadow-inner"
            >
              {/* Foot positioning indicators */}
              <div className="absolute inset-x-8 inset-y-6 flex justify-between pointer-events-none opacity-20">
                <div className="w-16 h-32 rounded-full border-2 border-dashed border-slate-500" />
                <div className="w-16 h-32 rounded-full border-2 border-dashed border-slate-500" />
              </div>

              {/* Center Crosshairs */}
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-300 dark:bg-slate-800 pointer-events-none" />
              <div className="absolute top-1/2 left-0 right-0 h-px bg-slate-300 dark:bg-slate-800 pointer-events-none" />

              {/* Center of Pressure Reticle */}
              <div
                className="absolute w-8 h-8 rounded-full bg-cyan-500/30 border-2 border-cyan-500 -translate-x-1/2 -translate-y-1/2 transition-transform duration-75 pointer-events-none flex items-center justify-center shadow-md shadow-cyan-500/40"
                style={{
                  left: `${((balanceData.normX + 1) / 2) * 100}%`,
                  top: `${((1 - balanceData.normY) / 2) * 100}%`,
                }}
              >
                <div className="w-2 h-2 rounded-full bg-cyan-600 dark:bg-cyan-300" />
              </div>
            </div>

            <div className="flex justify-between w-full max-w-[340px] text-[11px] text-slate-400 font-mono-numbers mt-2">
              <span>CoP X: {balanceData.copX} mm</span>
              <span>CoP Y: {balanceData.copY} mm</span>
            </div>
          </div>

          {/* Simulator Parameter Sliders */}
          <div className="md:col-span-7 space-y-5">
            {/* Base Weight Slider */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium">
                <span className="text-slate-600 dark:text-slate-300">Simulated Body Weight:</span>
                <span className="font-mono-numbers font-bold text-slate-900 dark:text-white">
                  {simWeight.toFixed(1)} kg ({(simWeight * 2.20462).toFixed(1)} lbs)
                </span>
              </div>
              <input
                type="range"
                min={40}
                max={140}
                step={0.5}
                value={simWeight}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setSimWeight(val);
                  hardwareManager.simTargetWeightKg = val;
                }}
                className="w-full accent-cyan-500 cursor-pointer"
              />
            </div>

            {/* Involuntary Postural Tremor / Wobble */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium">
                <span className="text-slate-600 dark:text-slate-300">Physiological Sway Wobble:</span>
                <span className="font-mono-numbers font-bold text-slate-900 dark:text-white">
                  {(simWobble * 100).toFixed(0)}% amplitude
                </span>
              </div>
              <input
                type="range"
                min={0.01}
                max={0.12}
                step={0.005}
                value={simWobble}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setSimWobble(val);
                  hardwareManager.simWobbleAmount = val;
                }}
                className="w-full accent-cyan-500 cursor-pointer"
              />
            </div>

            {/* Exercise Squat Mode Toggle */}
            <div className="pt-2 flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Exercise Repetition & Aerobic Simulation
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Simulates dynamic squats on the EA Active strap and elevates Amazfit HR
                </div>
              </div>

              <button
                onClick={() => {
                  const next = !exerciseMode;
                  setExerciseMode(next);
                  hardwareManager.simExerciseMode = next;
                }}
                className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  exerciseMode
                    ? 'bg-rose-500 text-white shadow-xs'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {exerciseMode ? 'Active (Exercising)' : 'Resting'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
