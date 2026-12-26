/*
 * Module: BodyTestIntroCard.tsx | Role: Intro protocol guide and live posture reticle preview for DailyBodyTest.
 * Constraints: Keeps DailyBodyTest orchestrator under 400 lines while preserving exact Wii Fit 4-step briefing UI.
 */

import React from 'react';
import { ChevronRight, Sparkles } from 'lucide-react';
import { BalanceBoardTelemetry, SwayPoint } from '../types/fitness';
import { BodyTestSwayCanvas } from './BodyTestSwayCanvas';

interface BodyTestIntroCardProps {
  balanceData: BalanceBoardTelemetry;
  swayHistory: SwayPoint[];
  onStartTest: () => void;
}

export const BodyTestIntroCard: React.FC<BodyTestIntroCardProps> = ({
  balanceData,
  swayHistory,
  onStartTest,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-col justify-between shadow-xs">
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
            <Sparkles className="h-4 w-4" />
            Nintendo Wii Fit Protocol
          </div>
          <h2 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Evaluate Your Balance, Core Stability & Fitness Age
          </h2>
          <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed">
            Step onto the Wii Balance Board or test with our live multi-sensor simulator. The
            test takes exactly 20 seconds and measures:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <div className="font-semibold text-slate-900 dark:text-white text-sm mb-1">
                1. Tare & Baseline Weight
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Calculates exact gravitational mass and BMI using 4 strain gauges.
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <div className="font-semibold text-slate-900 dark:text-white text-sm mb-1">
                2. Bilateral Weight Balance
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Measures left-vs-right foot distribution relative to 50/50 balance.
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <div className="font-semibold text-slate-900 dark:text-white text-sm mb-1">
                3. 10-Second CoP Sway Test
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Integrates 50Hz postural trajectory and calculates confidence ellipse area.
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <div className="font-semibold text-slate-900 dark:text-white text-sm mb-1">
                4. Wii Fit Age Determination
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Grades your stability and applies the official Wii Fit age formula.
              </div>
            </div>
          </div>
        </div>

        <div className="pt-6 mt-6 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {balanceData.isSimulated
              ? 'Hardware: Simulator active (Drag pad or connect WebHID)'
              : `Hardware: ${balanceData.deviceName} connected`}
          </div>
          <button
            onClick={onStartTest}
            className="px-6 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-sm shadow-md shadow-cyan-600/20 transition-all cursor-pointer flex items-center gap-2"
          >
            <span>Start Daily Body Test</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between shadow-xs">
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Live Posture Reticle
            </span>
            <span className="text-xs text-slate-500 font-mono-numbers">
              CoP: {balanceData.copX}mm, {balanceData.copY}mm
            </span>
          </div>
          <div className="aspect-4/3 w-full bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden relative">
            <BodyTestSwayCanvas
              copX={balanceData.copX}
              copY={balanceData.copY}
              swayHistory={swayHistory}
              width={380}
              height={280}
            />
          </div>
        </div>

        <div className="pt-4 mt-2">
          <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            <span>Left: {balanceData.leftPercent}%</span>
            <span>Right: {balanceData.rightPercent}%</span>
          </div>
          <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex">
            <div
              className="bg-cyan-500 transition-all duration-150"
              style={{ width: `${balanceData.leftPercent}%` }}
            />
            <div
              className="bg-emerald-500 transition-all duration-150"
              style={{ width: `${balanceData.rightPercent}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
