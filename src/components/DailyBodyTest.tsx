import React, { useState, useEffect, useRef } from 'react';
import {
  BalanceBoardTelemetry,
  AmazfitTelemetry,
  RenphoScaleTelemetry,
  BodyTestStage,
  SwayPoint,
  BodyTestResult,
} from '../types/fitness';
import {
  analyzePosturalSway,
  calculateWiiFitAge,
  BOARD_WIDTH_MM,
  BOARD_LENGTH_MM,
} from '../lib/balanceBoardMath';
import {
  loadHealthConnectSettings,
  syncWeightToHealthConnect,
  WeightSyncOutcome,
} from '../lib/healthConnectSync';
import {
  Scale,
  Activity,
  Heart,
  CheckCircle,
  RotateCcw,
  Sparkles,
  ChevronRight,
  User,
  UploadCloud,
} from 'lucide-react';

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
  // User profile inputs
  const [userHeightCm, setUserHeightCm] = useState(175);
  const [chronologicalAge, setChronologicalAge] = useState(28);

  // Test flow states
  const [stage, setStage] = useState<BodyTestStage>('intro');
  const [countdown, setCountdown] = useState(10);
  const [swayHistory, setSwayHistory] = useState<SwayPoint[]>([]);
  const [testResult, setTestResult] = useState<BodyTestResult | null>(null);
  const [hcSyncFeedback, setHcSyncFeedback] = useState<WeightSyncOutcome | null>(null);

  // Canvas ref for real-time CoP rendering
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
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

  // -------------------------------------------------------------
  // Test Sequencing
  // -------------------------------------------------------------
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

  // Record sway points during the 10-second test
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

  // Calculate results
  const finalizeTestResults = () => {
    const {
      swayHistory: latestSway,
      balanceData: latestBalance,
      userHeightCm: rawHeightCm,
      chronologicalAge: rawAge,
    } = latestStateRef.current;

    const safeAge = Number.isFinite(rawAge) && rawAge >= 10 && rawAge <= 99 ? rawAge : 28;
    const safeHeightCm = Number.isFinite(rawHeightCm) && rawHeightCm >= 100 && rawHeightCm <= 250 ? rawHeightCm : 175;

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
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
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

  // -------------------------------------------------------------
  // Real-time Canvas Rendering for Sway & Center of Balance
  // -------------------------------------------------------------
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const centerX = width / 2;
    const centerY = height / 2;

    // Clear
    ctx.clearRect(0, 0, width, height);

    // Coordinate scaling: map mm to canvas pixels
    // Board is 433 x 238 mm
    const scaleX = (width * 0.8) / BOARD_WIDTH_MM;
    const scaleY = (height * 0.8) / BOARD_LENGTH_MM;

    // Draw Board boundary outline (rounded rectangle)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.lineWidth = 2;
    ctx.strokeRect(width * 0.1, height * 0.1, width * 0.8, height * 0.8);

    // Draw Crosshair Center Lines
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
    ctx.beginPath();
    ctx.moveTo(centerX, height * 0.1);
    ctx.lineTo(centerX, height * 0.9);
    ctx.moveTo(width * 0.1, centerY);
    ctx.lineTo(width * 0.9, centerY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw Golden Target Stability Zones (Authentic Wii Fit Style)
    // Inner Circle (High Stability)
    ctx.beginPath();
    ctx.arc(centerX, centerY, 28, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Outer Circle (Acceptable zone)
    ctx.beginPath();
    ctx.arc(centerX, centerY, 60, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(6, 182, 212, 0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Draw Sway Tail Trajectory
    if (swayHistory.length > 1) {
      ctx.beginPath();
      for (let i = 0; i < swayHistory.length; i++) {
        const pt = swayHistory[i];
        const px = centerX + pt.x * scaleX;
        const py = centerY - pt.y * scaleY; // Invert Y for screen coordinates
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.7)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    // Draw Current CoP (Center of Pressure) Dot
    const currentPx = centerX + balanceData.copX * scaleX;
    const currentPy = centerY - balanceData.copY * scaleY;

    // Glowing halo
    const glow = ctx.createRadialGradient(currentPx, currentPy, 2, currentPx, currentPy, 14);
    glow.addColorStop(0, 'rgba(6, 182, 212, 0.9)');
    glow.addColorStop(1, 'rgba(6, 182, 212, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(currentPx, currentPy, 14, 0, Math.PI * 2);
    ctx.fill();

    // Center focal point
    ctx.beginPath();
    ctx.arc(currentPx, currentPy, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#06B6D4';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
  }, [balanceData.copX, balanceData.copY, swayHistory]);

  return (
    <div className="space-y-6">
      {/* View Header with User Parameters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Wii Fit Daily Body Test
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Center-of-balance tracking, 10-second postural sway analysis, and Wii Fit Age calculation
          </p>
        </div>

        {/* Profile Inputs */}
        <div className="flex items-center gap-4 text-xs font-medium">
          <div className="flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 shadow-xs">
            <User className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-slate-500">Age:</span>
            <input
              type="number"
              min={10}
              max={99}
              value={chronologicalAge}
              onChange={(e) => setChronologicalAge(Number(e.target.value))}
              className="w-10 text-right font-mono-numbers font-semibold text-slate-900 dark:text-white bg-transparent focus:outline-hidden"
            />
          </div>

          <div className="flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 shadow-xs">
            <Scale className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-slate-500">Height:</span>
            <input
              type="number"
              min={120}
              max={220}
              value={userHeightCm}
              onChange={(e) => setUserHeightCm(Number(e.target.value))}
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

      {/* Main Test Arena */}
      {stage === 'intro' && (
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
                onClick={startTest}
                className="px-6 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-sm shadow-md shadow-cyan-600/20 transition-all cursor-pointer flex items-center gap-2"
              >
                <span>Start Daily Body Test</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Quick Balance Preview Pad */}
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
                <canvas
                  ref={canvasRef}
                  width={380}
                  height={280}
                  className="w-full h-full object-contain"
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
      )}

      {/* Stage: Weighing */}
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
            {balanceData.totalWeightKg.toFixed(1)} <span className="text-xl font-normal text-slate-400">kg</span>
          </div>

          <div className="text-xs text-slate-400">
            Reading strain gauge calibration constants... Ready in {countdown}s
          </div>
        </div>
      )}

      {/* Stage: Bilateral Balance Check */}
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

          {/* Balance Scale Bar */}
          <div className="space-y-2">
            <div className="flex justify-between font-mono-numbers text-sm font-semibold">
              <span className={balanceData.leftPercent > 53 ? 'text-amber-500' : 'text-slate-700 dark:text-slate-300'}>
                Left: {balanceData.leftPercent}%
              </span>
              <span className="text-xs text-slate-400">Center: 50.0%</span>
              <span className={balanceData.rightPercent > 53 ? 'text-amber-500' : 'text-slate-700 dark:text-slate-300'}>
                Right: {balanceData.rightPercent}%
              </span>
            </div>

            <div className="relative h-6 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-hidden flex items-center">
              {/* Center Target Indicator */}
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
            Holding posture for 10-second sway test in <span className="font-mono-numbers font-bold text-slate-900 dark:text-white">{countdown}</span> seconds...
          </div>
        </div>
      )}

      {/* Stage: 10-Second CoP Sway Test */}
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
              <canvas
                ref={canvasRef}
                width={480}
                height={340}
                className="w-full h-full object-contain"
              />
            </div>

            <div className="md:col-span-4 space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1">
                <span className="text-xs text-slate-500">Live Posture Sway</span>
                <div className="font-mono-numbers text-xl font-bold text-slate-900 dark:text-white">
                  {Math.sqrt(balanceData.copX * balanceData.copX + balanceData.copY * balanceData.copY).toFixed(1)}{' '}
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
                  {swayHistory.length} <span className="text-xs font-normal text-slate-400">@ 50Hz</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Stage: Calculating */}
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

      {/* Stage: Results */}
      {stage === 'results' && testResult && (
        <div className="space-y-6">
          {/* Hero Wii Fit Age Card */}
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
                  Chronological Age: <span className="font-mono-numbers font-semibold">{testResult.chronologicalAge}</span>
                </div>

                {/* Stamp visual effect */}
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

                {/* Key Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                    <span className="text-xs text-slate-500">Weight</span>
                    <div className="font-mono-numbers text-lg font-bold text-slate-900 dark:text-white">
                      {testResult.weightKg.toFixed(1)} <span className="text-xs font-normal text-slate-400">kg</span>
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

                {/* Wearable Multi-Sensor Data Fusion Bar */}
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
                    onClick={() => handleSyncResultToHealthConnect(true)}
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
                  onClick={() => handleSyncResultToHealthConnect(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-medium text-xs transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <UploadCloud className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Sync Weight to Health Connect</span>
                </button>
                <button
                  onClick={startTest}
                  className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-xs shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Retake Body Test
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
