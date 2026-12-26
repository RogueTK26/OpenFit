/*
 * Module: DailyBodyTest.tsx | Role: Guides the 4-stage Wii Fit Daily Body Test workflow and computes Fitness Age.
 * Constraints: Persists user profile via universalBackup helpers; keeps timers deterministic and safe on unmount.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Heart,
  RotateCcw,
  Scale,
  User,
} from 'lucide-react';
import { analyzePosturalSway, calculateWiiFitAge } from '../lib/balanceBoardMath';
import {
  loadHealthConnectSettings,
  syncWeightToHealthConnect,
  WeightSyncOutcome,
} from '../lib/healthConnectSync';
import {
  loadBodyTestProfile,
  saveBodyTestProfile,
  subscribeBodyTestProfileChanges,
} from '../lib/universalBackup';
import {
  AmazfitTelemetry,
  BalanceBoardTelemetry,
  BodyTestResult,
  BodyTestStage,
  RenphoScaleTelemetry,
  SwayPoint,
} from '../types/fitness';
import { BodyTestIntroCard } from './BodyTestIntroCard';
import { BodyTestResultsCard } from './BodyTestResultsCard';
import { BodyTestSwayCanvas } from './BodyTestSwayCanvas';

interface DailyBodyTestProps {
  balanceData: BalanceBoardTelemetry;
  amazfitData: AmazfitTelemetry;
  renphoData: RenphoScaleTelemetry;
}

export const DailyBodyTest: React.FC<DailyBodyTestProps> = ({
  balanceData,
  amazfitData,
  renphoData,
}) => {
  const initialProfile = loadBodyTestProfile();
  const [userHeightCm, setUserHeightCm] = useState(initialProfile.userHeightCm);
  const [chronologicalAge, setChronologicalAge] = useState(initialProfile.chronologicalAge);

  const [stage, setStage] = useState<BodyTestStage>('intro');
  const [countdown, setCountdown] = useState(10);
  const [swayHistory, setSwayHistory] = useState<SwayPoint[]>([]);
  const [testResult, setTestResult] = useState<BodyTestResult | null>(null);
  const [hcSyncFeedback, setHcSyncFeedback] = useState<WeightSyncOutcome | null>(null);

  const latestStateRef = useRef({
    swayHistory,
    balanceData,
    userHeightCm,
    chronologicalAge,
  });
  latestStateRef.current = {
    swayHistory,
    balanceData,
    userHeightCm,
    chronologicalAge,
  };

  useEffect(() => {
    return subscribeBodyTestProfileChanges(() => {
      const next = loadBodyTestProfile();
      setChronologicalAge(next.chronologicalAge);
      setUserHeightCm(next.userHeightCm);
    });
  }, []);

  const handleAgeChange = (rawValue: number) => {
    setChronologicalAge(rawValue);
    if (Number.isFinite(rawValue) && rawValue >= 10 && rawValue <= 99) {
      saveBodyTestProfile({ chronologicalAge: rawValue, userHeightCm });
    }
  };

  const handleHeightChange = (rawValue: number) => {
    setUserHeightCm(rawValue);
    if (Number.isFinite(rawValue) && rawValue >= 100 && rawValue <= 250) {
      saveBodyTestProfile({ chronologicalAge, userHeightCm: rawValue });
    }
  };

  const startTest = () => {
    setStage('weighing');
    setCountdown(3);
    setSwayHistory([]);
    setHcSyncFeedback(null);
  };

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;

    if (stage === 'weighing') {
      if (countdown > 0) {
        timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
      } else {
        setStage('balance_check');
        setCountdown(5);
      }
    } else if (stage === 'balance_check') {
      if (countdown > 0) {
        timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
      } else {
        setStage('sway_test');
        setCountdown(10);
        setSwayHistory([]);
      }
    } else if (stage === 'sway_test') {
      if (countdown > 0) {
        timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
      } else {
        setStage('calculating');
      }
    } else if (stage === 'calculating') {
      timer = setTimeout(() => {
        finalizeTestResults();
      }, 1200);
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [stage, countdown]);

  useEffect(() => {
    if (stage === 'sway_test') {
      const point: SwayPoint = {
        x: balanceData.copX,
        y: balanceData.copY,
        timestamp: Date.now(),
      };
      setSwayHistory((prev) => [...prev.slice(-150), point]);
    }
  }, [stage, balanceData.copX, balanceData.copY]);

  const finalizeTestResults = () => {
    const {
      swayHistory: latestSway,
      balanceData: latestBalance,
      userHeightCm: rawHeightCm,
      chronologicalAge: rawAge,
    } = latestStateRef.current;

    const safeAge = Number.isFinite(rawAge) && rawAge >= 10 && rawAge <= 99 ? rawAge : 28;
    const safeHeightCm =
      Number.isFinite(rawHeightCm) && rawHeightCm >= 100 && rawHeightCm <= 250 ? rawHeightCm : 175;

    const analysis = analyzePosturalSway(latestSway);
    const weightKg = latestBalance.totalWeightKg > 1 ? latestBalance.totalWeightKg : 70.0;
    const heightM = safeHeightCm / 100;
    const bmi = Math.round((weightKg / (heightM * heightM)) * 10) / 10;

    let bmiCategory: 'Underweight' | 'Normal' | 'Overweight' | 'Obese' = 'Normal';
    if (bmi < 18.5) bmiCategory = 'Underweight';
    else if (bmi < 25) bmiCategory = 'Normal';
    else if (bmi < 30) bmiCategory = 'Overweight';
    else bmiCategory = 'Obese';

    const { wiiFitAge, postureAssessment } = calculateWiiFitAge(
      safeAge,
      analysis.stabilityScore,
      latestBalance.leftPercent
    );

    const result: BodyTestResult = {
      date: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      chronologicalAge: safeAge,
      wiiFitAge,
      weightKg,
      bmi,
      bmiCategory,
      leftBalancePercent: latestBalance.leftPercent,
      rightBalancePercent: latestBalance.rightPercent,
      balanceScore: analysis.stabilityScore,
      swayAreaMm2: analysis.areaMm2,
      swayVelocityMmPerSec: analysis.pathVelocityMmPerSec,
      postureAssessment,
      isSimulated: latestBalance.isSimulated,
    };

    setTestResult(result);

    const hcSettings = loadHealthConnectSettings();
    if (hcSettings.autoSyncAfterBodyTest) {
      const outcome = syncWeightToHealthConnect({
        weightKg: result.weightKg,
        source: 'wii_balance_board',
        isSimulated: result.isSimulated,
      });
      setHcSyncFeedback(outcome);
    }

    setStage('results');
  };

  const handleSyncResultToHealthConnect = (overrideAllowSimulated = false) => {
    if (!testResult) return;
    const outcome = syncWeightToHealthConnect({
      weightKg: testResult.weightKg,
      source: 'wii_balance_board',
      isSimulated: testResult.isSimulated,
      overrideAllowSimulated,
    });
    setHcSyncFeedback(outcome);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Wii Fit Daily Body Test
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Center-of-balance tracking, 10-second postural sway analysis, and Wii Fit Age calculation
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-medium">
          <div className="flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 shadow-xs">
            <User className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-slate-500">Age:</span>
            <input
              type="number"
              min={10}
              max={99}
              value={chronologicalAge}
              onChange={(e) => handleAgeChange(Number(e.target.value))}
              className="w-10 text-right font-mono-numbers font-semibold text-slate-900 dark:text-white bg-transparent focus:outline-hidden"
            />
          </div>

          <div className="flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 shadow-xs">
            <Scale className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-slate-500">Height:</span>
            <input
              type="number"
              min={100}
              max={250}
              value={userHeightCm}
              onChange={(e) => handleHeightChange(Number(e.target.value))}
              className="w-12 text-right font-mono-numbers font-semibold text-slate-900 dark:text-white bg-transparent focus:outline-hidden"
            />
            <span className="text-slate-400">cm</span>
          </div>

          {stage !== 'intro' && (
            <button
              onClick={() => {
                setStage('intro');
                setSwayHistory([]);
              }}
              className="flex items-center gap-1 px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      {stage === 'intro' && (
        <BodyTestIntroCard
          balanceData={balanceData}
          swayHistory={swayHistory}
          onStartTest={startTest}
        />
      )}

      {stage === 'weighing' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center max-w-2xl mx-auto space-y-6 shadow-xs">
          <div className="inline-flex p-4 rounded-2xl bg-cyan-50 dark:bg-cyan-950/40 text-cyan-600 dark:text-cyan-400">
            <Scale className="h-10 w-10 animate-bounce" />
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Zero-Tare & Weighing In...
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Please stand completely still in the center of the board
            </p>
          </div>
          <div className="text-5xl font-extrabold font-mono-numbers text-slate-900 dark:text-white">
            {balanceData.totalWeightKg.toFixed(1)}{' '}
            <span className="text-xl font-normal text-slate-400">kg</span>
          </div>
          <div className="text-xs text-slate-400">
            Reading strain gauge calibration constants... Ready in {countdown}s
          </div>
        </div>
      )}

      {stage === 'balance_check' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 max-w-3xl mx-auto space-y-6 shadow-xs">
          <div className="text-center">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Step 2 of 3
            </span>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">
              Bilateral Balance Alignment
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Distribute your weight evenly between your left and right feet (Goal: 50% / 50%)
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between font-mono-numbers text-sm font-semibold">
              <span
                className={
                  balanceData.leftPercent > 53
                    ? 'text-amber-500'
                    : 'text-slate-700 dark:text-slate-300'
                }
              >
                Left: {balanceData.leftPercent}%
              </span>
              <span className="text-xs text-slate-400">Center: 50.0%</span>
              <span
                className={
                  balanceData.rightPercent > 53
                    ? 'text-amber-500'
                    : 'text-slate-700 dark:text-slate-300'
                }
              >
                Right: {balanceData.rightPercent}%
              </span>
            </div>

            <div className="relative h-6 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-hidden flex items-center">
              <div className="absolute left-1/2 top-0 bottom-0 w-1 bg-slate-400/80 -translate-x-1/2 z-10" />
              <div
                className="h-full bg-cyan-500 transition-all duration-100"
                style={{ width: `${balanceData.leftPercent}%` }}
              />
              <div
                className="h-full bg-emerald-500 transition-all duration-100"
                style={{ width: `${balanceData.rightPercent}%` }}
              />
            </div>
          </div>

          <div className="text-center text-xs text-slate-500 dark:text-slate-400">
            Holding posture for 10-second sway test in{' '}
            <span className="font-mono-numbers font-bold text-slate-900 dark:text-white">
              {countdown}
            </span>{' '}
            seconds...
          </div>
        </div>
      )}

      {stage === 'sway_test' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 max-w-4xl mx-auto space-y-6 shadow-xs">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                Step 3 of 3: CoP Postural Sway
              </span>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Keep the Blue Reticle in the Green Circle!
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Time Left:</span>
              <span className="px-3 py-1 rounded-lg bg-cyan-50 dark:bg-cyan-950/40 text-cyan-600 dark:text-cyan-400 font-mono-numbers text-lg font-bold">
                {countdown}s
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-8 aspect-4/3 bg-slate-50 dark:bg-slate-950/70 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden relative">
              <BodyTestSwayCanvas
                copX={balanceData.copX}
                copY={balanceData.copY}
                swayHistory={swayHistory}
                width={480}
                height={340}
              />
            </div>

            <div className="md:col-span-4 space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1">
                <span className="text-xs text-slate-500">Live Posture Sway</span>
                <div className="font-mono-numbers text-xl font-bold text-slate-900 dark:text-white">
                  {Math.sqrt(
                    balanceData.copX * balanceData.copX + balanceData.copY * balanceData.copY
                  ).toFixed(1)}{' '}
                  <span className="text-xs font-normal text-slate-400">mm radius</span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1">
                <span className="text-xs text-slate-500">Heart Rate (Amazfit)</span>
                <div className="flex items-center gap-2 font-mono-numbers text-xl font-bold text-slate-900 dark:text-white">
                  <Heart className="h-4 w-4 text-rose-500" />
                  <span>{amazfitData.heartRateBpm}</span>
                  <span className="text-xs font-normal text-slate-400">BPM</span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1">
                <span className="text-xs text-slate-500">Points Sampled</span>
                <div className="font-mono-numbers text-xl font-bold text-slate-900 dark:text-white">
                  {swayHistory.length}{' '}
                  <span className="text-xs font-normal text-slate-400">@ 50Hz</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {stage === 'calculating' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center max-w-xl mx-auto space-y-4 shadow-xs">
          <Activity className="h-12 w-12 text-cyan-500 animate-spin mx-auto" />
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Computing Wii Fit Age...
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Applying 95% confidence ellipse sway analysis & bilateral symmetry curve
          </p>
        </div>
      )}

      {stage === 'results' && testResult && (
        <BodyTestResultsCard
          testResult={testResult}
          amazfitData={amazfitData}
          renphoData={renphoData}
          hcSyncFeedback={hcSyncFeedback}
          onSyncToHealthConnect={handleSyncResultToHealthConnect}
          onRetake={startTest}
        />
      )}
    </div>
  );
};
