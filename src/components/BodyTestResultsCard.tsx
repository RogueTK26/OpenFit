/*
 * Module: BodyTestResultsCard.tsx | Role: Displays Daily Body Test results, Wii Fit Age, wearable fusion, and Health Connect weight sync.
 * Constraints: Preserves simulated vs live hardware attribution and enforces simulated-sync confirmation guardrails.
 */

import React from 'react';
import {
  Activity,
  CheckCircle,
  Heart,
  Scale,
  UploadCloud,
} from 'lucide-react';
import { WeightSyncOutcome } from '../lib/healthConnectSync';
import {
  AmazfitTelemetry,
  BodyTestResult,
  RenphoScaleTelemetry,
} from '../types/fitness';

interface BodyTestResultsCardProps {
  testResult: BodyTestResult;
  amazfitData: AmazfitTelemetry;
  renphoData: RenphoScaleTelemetry;
  hcSyncFeedback: WeightSyncOutcome | null;
  onSyncToHealthConnect: (overrideAllowSimulated?: boolean) => void;
  onRetake: () => void;
}

export const BodyTestResultsCard: React.FC<BodyTestResultsCardProps> = ({
  testResult,
  amazfitData,
  renphoData,
  hcSyncFeedback,
  onSyncToHealthConnect,
  onRetake,
}) => {
  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-4 flex flex-col items-center justify-center p-6 rounded-2xl bg-gradient-to-b from-cyan-50 to-emerald-50 dark:from-slate-800 dark:to-slate-900 border border-cyan-100 dark:border-slate-700 text-center relative overflow-hidden">
            <div className="text-xs font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400 mb-1">
              Wii Fit Balance Age
            </div>
            <div className="font-display text-7xl font-extrabold text-slate-900 dark:text-white font-mono-numbers tracking-tight">
              {testResult.wiiFitAge}
            </div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-2">
              Chronological Age:{' '}
              <span className="font-mono-numbers font-semibold">{testResult.chronologicalAge}</span>
            </div>

            <div className="mt-4 px-3 py-1 rounded-md border-2 border-red-500/80 text-red-600 dark:text-red-400 text-xs font-extrabold tracking-widest uppercase rotate-[-6deg] shadow-xs">
              ★ TEST PASSED ★
            </div>
          </div>

          <div className="md:col-span-8 space-y-5">
            <div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-emerald-500" />
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {testResult.postureAssessment}
                </h3>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Your postural stability score is{' '}
                <span className="font-mono-numbers font-bold text-slate-900 dark:text-white">
                  {testResult.balanceScore} / 100
                </span>
                . Your center of balance showed{' '}
                {testResult.wiiFitAge <= testResult.chronologicalAge
                  ? 'lower sway variance than your chronological baseline, reflecting exceptional athletic core control.'
                  : 'moderate lateral sway drift. Targeted core yoga and balance mini-games will rapidly lower your score.'}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                <span className="text-xs text-slate-500">Weight</span>
                <div className="font-mono-numbers text-lg font-bold text-slate-900 dark:text-white">
                  {testResult.weightKg.toFixed(1)}{' '}
                  <span className="text-xs font-normal text-slate-400">kg</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                <span className="text-xs text-slate-500">BMI</span>
                <div className="font-mono-numbers text-lg font-bold text-slate-900 dark:text-white">
                  {testResult.bmi.toFixed(1)}{' '}
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    ({testResult.bmiCategory})
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                <span className="text-xs text-slate-500">Sway Area (95%)</span>
                <div className="font-mono-numbers text-lg font-bold text-slate-900 dark:text-white">
                  {testResult.swayAreaMm2.toFixed(1)}{' '}
                  <span className="text-xs font-normal text-slate-400">mm²</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                <span className="text-xs text-slate-500">Path Velocity</span>
                <div className="font-mono-numbers text-lg font-bold text-slate-900 dark:text-white">
                  {testResult.swayVelocityMmPerSec.toFixed(1)}{' '}
                  <span className="text-xs font-normal text-slate-400">mm/s</span>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-2">
                <Heart className="h-4 w-4 text-rose-500" />
                <span className="text-slate-500">Amazfit Heart Rate:</span>
                <span className="font-mono-numbers font-semibold text-slate-900 dark:text-white">
                  {amazfitData.heartRateBpm} BPM
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-cyan-500" />
                <span className="text-slate-500">Renpho Body Fat:</span>
                <span className="font-mono-numbers font-semibold text-slate-900 dark:text-white">
                  {renphoData.bodyFatPercent}%
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-emerald-500" />
                <span className="text-slate-500">Skeletal Muscle:</span>
                <span className="font-mono-numbers font-semibold text-slate-900 dark:text-white">
                  {renphoData.skeletalMusclePercent}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {hcSyncFeedback && (
          <div
            className={`mt-6 p-3.5 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              hcSyncFeedback.ok
                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
                : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300'
            }`}
          >
            <span>{hcSyncFeedback.message}</span>
            {hcSyncFeedback.blockedReason === 'simulated_disabled' && (
              <button
                onClick={() => onSyncToHealthConnect(true)}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                Queue Simulated Test Record
              </button>
            )}
          </div>
        )}

        <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Test Date: {testResult.date} · {testResult.isSimulated ? 'Simulated 50Hz' : 'Live WebHID'} · Calibrated via EEPROM 0x0020
          </span>
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => onSyncToHealthConnect(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-medium text-xs transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <UploadCloud className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Sync Weight to Health Connect</span>
            </button>
            <button
              onClick={onRetake}
              className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-xs shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Retake Body Test
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
