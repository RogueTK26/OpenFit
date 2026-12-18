import React, { useState, useRef, useEffect } from 'react';
import {
  BalanceBoardTelemetry,
  AmazfitTelemetry,
  RenphoScaleTelemetry,
  EASportsActiveTelemetry,
  HealthConnectSettings,
  HealthConnectWeightRecord,
} from '../types/fitness';
import { hardwareManager } from '../lib/hardwareManager';
import {
  clearHealthConnectQueue,
  exportHealthConnectQueueCsv,
  exportHealthConnectQueueJson,
  flushQueuedWeightsToAndroidBridge,
  getHealthConnectEnvironment,
  loadHealthConnectQueue,
  loadHealthConnectSettings,
  removeQueuedWeightRecord,
  requestAndroidHealthConnectPermission,
  saveHealthConnectSettings,
  subscribeHealthConnectChanges,
  syncWeightToHealthConnect,
} from '../lib/healthConnectSync';
import {
  Bluetooth,
  Sliders,
  Heart,
  Scale,
  Activity,
  Zap,
  RefreshCw,
  UploadCloud,
  Download,
  Trash2,
  Plus,
  Smartphone,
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

  // Health Connect Weight Sync state
  const [hcEnv, setHcEnv] = useState(() => getHealthConnectEnvironment());
  const [hcSettings, setHcSettings] = useState<HealthConnectSettings>(() =>
    loadHealthConnectSettings()
  );
  const [hcQueue, setHcQueue] = useState<HealthConnectWeightRecord[]>(() =>
    loadHealthConnectQueue()
  );
  const [hcStatus, setHcStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [manualWeightInput, setManualWeightInput] = useState<string>('');

  useEffect(() => {
    const syncState = () => {
      setHcEnv(getHealthConnectEnvironment());
      setHcSettings(loadHealthConnectSettings());
      setHcQueue(loadHealthConnectQueue());
    };
    return subscribeHealthConnectChanges(syncState);
  }, []);

  const updateHcSettings = (patch: Partial<HealthConnectSettings>) => {
    const next = saveHealthConnectSettings({ ...hcSettings, ...patch });
    setHcSettings(next);
  };

  const handleSyncCurrentWeight = () => {
    const useRenpho = hcSettings.preferredSource === 'renpho_morphoscan_nova';
    const weightKg = useRenpho ? renphoData.weightKg : balanceData.totalWeightKg;
    const isSimulated = useRenpho ? renphoData.isSimulated : balanceData.isSimulated;

    const outcome = syncWeightToHealthConnect({
      weightKg,
      source: hcSettings.preferredSource,
      isSimulated,
    });
    setHcStatus({ ok: outcome.ok, text: outcome.message });
  };

  const handleLogManualWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedKg = parseFloat(manualWeightInput);
    const outcome = syncWeightToHealthConnect({
      weightKg: parsedKg,
      source: 'manual_entry',
      isSimulated: false,
    });
    setHcStatus({ ok: outcome.ok, text: outcome.message });
    if (outcome.ok) {
      setManualWeightInput('');
    }
  };

  const handleExportJson = () => {
    const res = exportHealthConnectQueueJson();
    setHcStatus({ ok: res.count > 0, text: res.message });
  };

  const handleExportCsv = () => {
    const res = exportHealthConnectQueueCsv();
    setHcStatus({ ok: res.count > 0, text: res.message });
  };

  const handleRequestBridgePermission = () => {
    const res = requestAndroidHealthConnectPermission();
    setHcStatus({ ok: res.granted, text: res.message });
  };

  const handleFlushBridge = () => {
    const res = flushQueuedWeightsToAndroidBridge();
    setHcStatus({ ok: res.syncedCount > 0, text: res.message });
  };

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

      {/* Android Health Connect Weight Sync Section */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 shrink-0">
              <UploadCloud className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Health Connect Weight Sync
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {hcEnv.mode === 'android_bridge'
                  ? 'Android Health Connect bridge detected. WeightRecord writes go directly to androidx.health.connect.'
                  : 'Running in Web Companion mode. Standard browsers cannot write directly to Android Health Connect—stage WeightRecord payloads locally for Android bridge flush or JSON/CSV import.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              {hcEnv.mode === 'android_bridge'
                ? hcEnv.hasWritePermission
                  ? 'Android Bridge · WRITE_WEIGHT Granted'
                  : 'Android Bridge · Permission Required'
                : 'Web Companion · Local Queue Ready'}
            </span>
            {hcEnv.mode === 'android_bridge' && !hcEnv.hasWritePermission && (
              <button
                onClick={handleRequestBridgePermission}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                Grant WRITE_WEIGHT
              </button>
            )}
            {hcEnv.mode === 'android_bridge' && hcQueue.some((r) => r.status !== 'synced_bridge') && (
              <button
                onClick={handleFlushBridge}
                className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                Flush Queue to Android
              </button>
            )}
          </div>
        </div>

        {/* Settings & Capture Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Sync Preferences */}
          <div className="lg:col-span-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Preferred Scale Source
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Sets Health Connect Device(TYPE_SCALE) manufacturer and model metadata
                </div>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
                <button
                  onClick={() => updateHcSettings({ preferredSource: 'wii_balance_board' })}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    hcSettings.preferredSource === 'wii_balance_board'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  Wii Board
                </button>
                <button
                  onClick={() => updateHcSettings({ preferredSource: 'renpho_morphoscan_nova' })}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    hcSettings.preferredSource === 'renpho_morphoscan_nova'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  Renpho Scale
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Auto-Sync After Daily Body Test
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Automatically writes or queues a WeightRecord when the Body Test completes
                </div>
              </div>
              <button
                onClick={() =>
                  updateHcSettings({ autoSyncAfterBodyTest: !hcSettings.autoSyncAfterBodyTest })
                }
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  hcSettings.autoSyncAfterBodyTest
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {hcSettings.autoSyncAfterBodyTest ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Allow Simulated Test Records
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Off by default so simulated weights never pollute real Health Connect history
                </div>
              </div>
              <button
                onClick={() =>
                  updateHcSettings({ allowSimulatedTestSync: !hcSettings.allowSimulatedTestSync })
                }
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  hcSettings.allowSimulatedTestSync
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {hcSettings.allowSimulatedTestSync ? 'Allowed (Test)' : 'Blocked'}
              </button>
            </div>
          </div>

          {/* Right: Sync Now & Manual Weight Entry */}
          <div className="lg:col-span-6 space-y-4 lg:pl-6 lg:border-l border-slate-100 dark:border-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Capture Active Scale Weight
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-numbers mt-0.5">
                  {hcSettings.preferredSource === 'renpho_morphoscan_nova'
                    ? `${renphoData.weightKg.toFixed(1)} kg · Renpho (${renphoData.isSimulated ? 'Simulated' : 'Live BLE'})`
                    : `${balanceData.totalWeightKg.toFixed(1)} kg · Wii Board (${balanceData.isSimulated ? 'Simulated' : 'Live WebHID'})`}
                </div>
              </div>
              <button
                onClick={handleSyncCurrentWeight}
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                <span>
                  {hcEnv.mode === 'android_bridge' ? 'Sync Weight Now' : 'Queue WeightRecord'}
                </span>
              </button>
            </div>

            <form
              onSubmit={handleLogManualWeight}
              className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2"
            >
              <label
                htmlFor="manual-hc-weight"
                className="block text-xs font-semibold text-slate-900 dark:text-white"
              >
                Log Real Manual Weight (Metadata.manualEntry)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="manual-hc-weight"
                  type="number"
                  step="0.1"
                  min={10}
                  max={300}
                  placeholder="e.g. 72.4"
                  value={manualWeightInput}
                  onChange={(e) => setManualWeightInput(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs font-mono-numbers rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-hidden focus:border-cyan-500"
                />
                <span className="text-xs text-slate-400 font-mono-numbers">kg</span>
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Log Weight</span>
                </button>
              </div>
            </form>

            {hcStatus && (
              <div
                className={`p-3 rounded-xl text-xs border ${
                  hcStatus.ok
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
                    : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300'
                }`}
              >
                {hcStatus.text}
              </div>
            )}
          </div>
        </div>

        {/* Sync Queue Table */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <Smartphone className="h-4 w-4 text-slate-400" />
              <span className="font-semibold text-slate-900 dark:text-white">
                Health Connect WeightRecord Queue
              </span>
              <span className="text-slate-400">·</span>
              <span className="font-mono-numbers text-slate-500 dark:text-slate-400">
                {hcQueue.length} {hcQueue.length === 1 ? 'record' : 'records'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleExportJson}
                disabled={hcQueue.length === 0}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export Health Connect JSON</span>
              </button>
              <button
                onClick={handleExportCsv}
                disabled={hcQueue.length === 0}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export CSV</span>
              </button>
              {hcQueue.length > 0 && (
                <button
                  onClick={() => {
                    clearHealthConnectQueue();
                    setHcStatus({ ok: true, text: 'Cleared Health Connect sync queue.' });
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Clear All
                </button>
              )}
            </div>
          </div>

          {hcQueue.length === 0 ? (
            <div className="py-8 px-4 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              No weight records queued yet. Complete a Daily Body Test, log a manual weight above, or capture a live scale reading to stage an Android Health Connect WeightRecord.
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold">
                  <tr>
                    <th className="py-2.5 px-3">Timestamp</th>
                    <th className="py-2.5 px-3 text-right">Weight</th>
                    <th className="py-2.5 px-3">Device Origin</th>
                    <th className="py-2.5 px-3">Recording Method</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {hcQueue.map((rec) => (
                    <tr
                      key={rec.clientRecordId}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-2.5 px-3 font-mono-numbers text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {new Date(rec.time).toLocaleString()} ({rec.zoneOffset})
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-numbers font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {rec.weightKg.toFixed(1)} kg{' '}
                        <span className="font-normal text-slate-400">({rec.weightLbs.toFixed(1)} lbs)</span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {rec.manufacturer} {rec.model}
                        {rec.isSimulated ? ' · Simulated' : ''}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {rec.recordingMethod === 'auto_recorded' ? 'Auto Recorded' : 'Manual Entry'}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            rec.status === 'synced_bridge'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : rec.status === 'exported'
                              ? 'text-cyan-600 dark:text-cyan-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {rec.status === 'synced_bridge'
                            ? 'Synced to Health Connect'
                            : rec.status === 'exported'
                            ? 'Exported'
                            : 'Queued Locally'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          onClick={() => removeQueuedWeightRecord(rec.clientRecordId)}
                          aria-label={`Remove weight record ${rec.clientRecordId}`}
                          className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
