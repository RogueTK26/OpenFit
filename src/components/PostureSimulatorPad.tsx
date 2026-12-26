/*
 * Module: PostureSimulatorPad.tsx | Role: Interactive 2D balance board drag pad and simulator sliders.
 * Constraints: Drives HardwareManager target weight, CoP shift, sway wobble, and exercise simulation directly.
 */

import React, { useRef, useState } from 'react';
import { RefreshCw, Sliders } from 'lucide-react';
import { hardwareManager } from '../lib/hardwareManager';
import { BalanceBoardTelemetry } from '../types/fitness';

interface PostureSimulatorPadProps {
  balanceData: BalanceBoardTelemetry;
}

export const PostureSimulatorPad: React.FC<PostureSimulatorPadProps> = ({ balanceData }) => {
  const [simWeight, setSimWeight] = useState(hardwareManager.simTargetWeightKg);
  const [simWobble, setSimWobble] = useState(hardwareManager.simWobbleAmount);
  const [exerciseMode, setExerciseMode] = useState(hardwareManager.simExerciseMode);
  const padRef = useRef<HTMLDivElement | null>(null);
  const [isDraggingPad, setIsDraggingPad] = useState(false);

  const handlePadPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!padRef.current) return;
    const rect = padRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);

    hardwareManager.simTargetBalanceX = Math.max(-0.95, Math.min(0.95, x));
    hardwareManager.simTargetBalanceY = Math.max(-0.95, Math.min(0.95, y));
  };

  return (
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
            <div className="absolute inset-x-8 inset-y-6 flex justify-between pointer-events-none opacity-20">
              <div className="w-16 h-32 rounded-full border-2 border-dashed border-slate-500" />
              <div className="w-16 h-32 rounded-full border-2 border-dashed border-slate-500" />
            </div>

            <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-300 dark:bg-slate-800 pointer-events-none" />
            <div className="absolute top-1/2 left-0 right-0 h-px bg-slate-300 dark:bg-slate-800 pointer-events-none" />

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

        <div className="md:col-span-7 space-y-5">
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
  );
};
