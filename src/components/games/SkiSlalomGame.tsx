/*
 * Module: SkiSlalomGame.tsx | Role: Interactive Ski Slalom downhill minigame driven by CoP tilt.
 * Constraints: Uses performance.now() delta-time normalization and honest Amazfit step cadence readout.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Flag, RotateCcw } from 'lucide-react';
import { AmazfitTelemetry, BalanceBoardTelemetry } from '../../types/fitness';

interface SkiSlalomGameProps {
  balanceData: BalanceBoardTelemetry;
  amazfitData: AmazfitTelemetry;
}

export const SkiSlalomGame: React.FC<SkiSlalomGameProps> = ({ balanceData, amazfitData }) => {
  const balanceTiltRef = useRef({ normX: balanceData.normX, normY: balanceData.normY });
  balanceTiltRef.current = { normX: balanceData.normX, normY: balanceData.normY };

  const [skiScore, setSkiScore] = useState(0);
  const [skiTime, setSkiTime] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gatesRef = useRef<
    Array<{ y: number; leftX: number; rightX: number; cleared: boolean; isRed: boolean }>
  >([]);
  const skierXRef = useRef(200);

  const resetGame = () => {
    setSkiScore(0);
    setSkiTime(0);
    skierXRef.current = 200;
    const initialGates = [];
    for (let i = 0; i < 8; i++) {
      const center = 100 + Math.random() * 200;
      initialGates.push({
        y: 400 + i * 160,
        leftX: center - 45,
        rightX: center + 45,
        cleared: false,
        isRed: i % 2 === 0,
      });
    }
    gatesRef.current = initialGates;
  };

  useEffect(() => {
    resetGame();
  }, []);

  useEffect(() => {
    let animId = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let lastTime = performance.now();

    const loop = (now: number) => {
      const dtMs = Math.min(50, Math.max(1, now - lastTime));
      lastTime = now;
      const dt60 = dtMs / (1000 / 60);

      const width = canvas.width;
      const height = canvas.height;
      const { normX, normY } = balanceTiltRef.current;
      const speed = (3.5 + Math.max(0, normY) * 3.5) * dt60;

      const targetX = width / 2 + normX * (width * 0.4);
      skierXRef.current += (targetX - skierXRef.current) * Math.min(1, 0.15 * dt60);

      for (const gate of gatesRef.current) {
        gate.y -= speed;
        if (!gate.cleared && gate.y <= 120 && gate.y >= 90) {
          const sx = skierXRef.current;
          if (sx >= gate.leftX && sx <= gate.rightX) {
            gate.cleared = true;
            setSkiScore((s) => s + 50);
          }
        }
      }

      if (gatesRef.current.length > 0 && gatesRef.current[0].y < -20) {
        gatesRef.current.shift();
        const lastGate = gatesRef.current[gatesRef.current.length - 1];
        const center = 100 + Math.random() * 200;
        gatesRef.current.push({
          y: (lastGate ? lastGate.y : 300) + 160,
          leftX: center - 45,
          rightX: center + 45,
          cleared: false,
          isRed: Math.random() > 0.5,
        });
      }

      setSkiTime((t) => t + dtMs / 1000);

      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = 'rgba(226, 232, 240, 0.8)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const trackX = (width / 5) * (i + 1);
        ctx.beginPath();
        ctx.moveTo(trackX, 0);
        ctx.lineTo(trackX, height);
        ctx.stroke();
      }

      for (const gate of gatesRef.current) {
        if (gate.y > -20 && gate.y < height + 40) {
          const color = gate.isRed ? '#EF4444' : '#3B82F6';
          ctx.fillStyle = color;
          ctx.fillRect(gate.leftX - 3, gate.y - 18, 6, 24);
          ctx.fillRect(gate.rightX - 3, gate.y - 18, 6, 24);

          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(gate.leftX, gate.y - 12);
          ctx.lineTo(gate.rightX, gate.y - 12);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      const sx = skierXRef.current;
      const sy = 100;
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(sx - 10, sy - 14, 4, 32);
      ctx.fillRect(sx + 6, sy - 14, 4, 32);

      ctx.fillStyle = '#06B6D4';
      ctx.beginPath();
      ctx.arc(sx, sy, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(sx - 6, sy - 3, 12, 4);

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, []);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <span className="text-xs text-slate-500">Gates Cleared:</span>
            <span className="font-mono-numbers text-2xl font-bold text-slate-900 dark:text-white">
              {skiScore / 50}
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs text-slate-500">Run Time:</span>
            <span className="font-mono-numbers font-bold text-emerald-600 dark:text-emerald-400">
              {skiTime.toFixed(1)}s
            </span>
          </div>

          <button
            onClick={resetGame}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restart Run
          </button>
        </div>

        <div className="aspect-4/3 w-full bg-slate-100 dark:bg-slate-950 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 relative">
          <canvas
            ref={canvasRef}
            width={520}
            height={390}
            className="w-full h-full object-contain"
          />
        </div>

        <div className="mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Shift left/right to carve around gates. Lean forward to tuck for higher velocity!</span>
          <span className="font-mono-numbers">
            Current Speed: {(3.5 + Math.max(0, balanceData.normY) * 3.5).toFixed(1)} m/s
          </span>
        </div>
      </div>

      <div className="lg:col-span-4 space-y-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Flag className="h-4 w-4 text-emerald-500" />
            Ski Slalom Rules
          </h3>
          <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-2 leading-relaxed">
            <li className="flex items-start gap-2">
              <span className="text-cyan-500 font-bold">1.</span>
              <span>Carve smoothly between the paired red and blue slalom flags.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-emerald-500 font-bold">2.</span>
              <span>Each cleared gate awards <strong>50 points</strong>.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-amber-500 font-bold">3.</span>
              <span>Tuck forward on your toes for extra downhill speed and tighter split times.</span>
            </li>
          </ul>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Aerobic Step Cadence
          </span>
          <div className="flex items-baseline gap-2">
            <span className="font-mono-numbers text-3xl font-extrabold text-slate-900 dark:text-white">
              {amazfitData.cadenceRpm}
            </span>
            <span className="text-xs text-slate-400">
              RPM ({amazfitData.isSimulated ? 'Zepp Sim' : 'Zepp BLE'})
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
