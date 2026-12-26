/*
 * Module: DeviceHub.tsx | Role: Multi-device telemetry cards and pairing controls for WebHID & Web Bluetooth.
 * Constraints: Delegates simulator pad and Health Connect queue panels to child components (< 350 lines).
 */

import React, { useState } from 'react';
import { Activity, Bluetooth, Heart, Scale, Zap } from 'lucide-react';
import { hardwareManager } from '../lib/hardwareManager';
import {
  AmazfitTelemetry,
  BalanceBoardTelemetry,
  EASportsActiveTelemetry,
  RenphoScaleTelemetry,
} from '../types/fitness';
import { HealthConnectPanel } from './HealthConnectPanel';
import { PostureSimulatorPad } from './PostureSimulatorPad';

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
                  <span className="text-xs font-normal text-slate-400">
                    kg ({balanceData.totalWeightLbs.toFixed(1)} lbs)
                  </span>
                </div>
              </div>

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
                  <span className="font-mono-numbers font-semibold">
                    {amazfitData.stepCount.toLocaleString()}
                  </span>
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

      <PostureSimulatorPad balanceData={balanceData} />
      <HealthConnectPanel balanceData={balanceData} renphoData={renphoData} />
    </div>
  );
};
