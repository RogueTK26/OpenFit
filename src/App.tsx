import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { DailyBodyTest } from './components/DailyBodyTest';
import { Minigames } from './components/Minigames';
import { DeviceHub } from './components/DeviceHub';
import { NativeRoadmap } from './components/NativeRoadmap';
import { ProtocolLab } from './components/ProtocolLab';
import { AboutSupportModal } from './components/AboutSupportModal';
import { STUDIO_CONFIG } from './config/studio';
import { hardwareManager } from './lib/hardwareManager';
import {
  BalanceBoardTelemetry,
  AmazfitTelemetry,
  RenphoScaleTelemetry,
  EASportsActiveTelemetry,
} from './types/fitness';

export default function App() {
  const [activeTab, setActiveTab] = useState<'test' | 'minigames' | 'devices' | 'roadmap' | 'protocol'>('test');
  const [isSupportOpen, setIsSupportOpen] = useState(false);
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  // State for hardware telemetry
  const [balanceData, setBalanceData] = useState<BalanceBoardTelemetry>({
    raw: { topLeft: 2045, topRight: 2088, bottomLeft: 2012, bottomRight: 2110 },
    massKg: { topLeft: 17.1, topRight: 17.2, bottomLeft: 17.0, bottomRight: 17.2 },
    massLbs: { topLeft: 37.7, topRight: 37.9, bottomLeft: 37.5, bottomRight: 37.9 },
    totalWeightKg: 68.5,
    totalWeightLbs: 151.0,
    copX: 0.4,
    copY: -0.2,
    normX: 0.01,
    normY: -0.01,
    leftWeightKg: 34.1,
    rightWeightKg: 34.4,
    frontWeightKg: 34.3,
    backWeightKg: 34.2,
    leftPercent: 49.8,
    rightPercent: 50.2,
    batteryLevel: 92,
    isConnected: true,
    isSimulated: true,
    deviceName: 'Nintendo RVL-WBC-01',
  });

  const [amazfitData, setAmazfitData] = useState<AmazfitTelemetry>({
    heartRateBpm: 74,
    cadenceRpm: 0,
    stepCount: 6420,
    stressScore: 24,
    vo2Max: 48.2,
    batteryLevel: 88,
    isConnected: true,
    isSimulated: true,
    deviceName: 'Amazfit Balance 2',
  });

  const [renphoData, setRenphoData] = useState<RenphoScaleTelemetry>({
    weightKg: 68.5,
    bodyFatPercent: 16.8,
    muscleMassKg: 28.8,
    skeletalMusclePercent: 37.4,
    waterPercent: 59.2,
    visceralFatRating: 4,
    boneMassKg: 3.2,
    bmrKcal: 1640,
    metabolicAge: 24,
    dualImpedance50kHz: 498.2,
    dualImpedance250kHz: 442.8,
    isConnected: true,
    isSimulated: true,
    deviceName: 'Renpho MorphoScan Nova',
  });

  const [eaActiveData, setEaActiveData] = useState<EASportsActiveTelemetry>({
    accelX: 0.02,
    accelY: 0.05,
    accelZ: 0.98,
    squatDepthPercent: 0,
    repCount: 12,
    tempoRhythm: 'Ready for Exercise',
    isConnected: true,
    isSimulated: true,
    deviceName: 'EA Sports Active Strap',
  });

  // Sync theme to root HTML element
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  const toggleTheme = () => {
    setIsDark((prev) => !prev);
  };

  // Subscribe to hardware manager updates
  useEffect(() => {
    const unsubBalance = hardwareManager.onBalanceUpdate((t) => setBalanceData(t));
    const unsubAmazfit = hardwareManager.onAmazfitUpdate((t) => setAmazfitData(t));
    const unsubRenpho = hardwareManager.onRenphoUpdate((t) => setRenphoData(t));
    const unsubEA = hardwareManager.onEAActiveUpdate((t) => setEaActiveData(t));

    return () => {
      unsubBalance();
      unsubAmazfit();
      unsubRenpho();
      unsubEA();
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Bar Contract Navigation */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isDark={isDark}
        toggleTheme={toggleTheme}
        onOpenSupport={() => setIsSupportOpen(true)}
      />

      {/* Main Viewport */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'test' && (
          <DailyBodyTest
            balanceData={balanceData}
            amazfitData={amazfitData}
            renphoData={renphoData}
          />
        )}

        {activeTab === 'minigames' && (
          <Minigames
            balanceData={balanceData}
            amazfitData={amazfitData}
          />
        )}

        {activeTab === 'devices' && (
          <DeviceHub
            balanceData={balanceData}
            amazfitData={amazfitData}
            renphoData={renphoData}
            eaActiveData={eaActiveData}
          />
        )}

        {activeTab === 'roadmap' && <NativeRoadmap />}

        {activeTab === 'protocol' && (
          <ProtocolLab
            balanceData={balanceData}
            amazfitData={amazfitData}
            renphoData={renphoData}
          />
        )}
      </main>

      {/* Clean Unboxed Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-6 text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              {STUDIO_CONFIG.appName}
            </span>
            <span aria-hidden="true">·</span>
            <span>{STUDIO_CONFIG.studioName}</span>
            <span aria-hidden="true">·</span>
            <span>Linux & Android Porting Architecture</span>
          </div>

          <div className="flex items-center gap-4">
            <span>Nintendo RVL-WBC-01</span>
            <span aria-hidden="true">/</span>
            <button
              onClick={() => setIsSupportOpen(true)}
              className="text-cyan-600 dark:text-cyan-400 hover:underline font-medium cursor-pointer"
            >
              About, Support & Backup
            </button>
          </div>
        </div>
      </footer>

      <AboutSupportModal isOpen={isSupportOpen} onClose={() => setIsSupportOpen(false)} />
    </div>
  );
}
