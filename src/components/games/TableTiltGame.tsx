/*
 * Module: TableTiltGame.tsx | Role: Interactive Table Tilt marble balance minigame driven by CoP tilt.
 * Constraints: Uses performance.now() delta-time normalization and ref-backed tilt input to avoid 50Hz loop restarts.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Compass, RotateCcw } from 'lucide-react';
import { AmazfitTelemetry, BalanceBoardTelemetry } from '../../types/fitness';

interface TableTiltGameProps {
  balanceData: BalanceBoardTelemetry;
  amazfitData: AmazfitTelemetry;
}

export const TableTiltGame: React.FC<TableTiltGameProps> = ({ balanceData, amazfitData }) => {
  const balanceTiltRef = useRef({ normX: balanceData.normX, normY: balanceData.normY });
  balanceTiltRef.current = { normX: balanceData.normX, normY: balanceData.normY };

  const [tiltScore, setTiltScore] = useState(0);
  const [tiltBallsRemaining, setTiltBallsRemaining] = useState(3);
  const [tiltGameOver, setTiltGameOver] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const ballRef = useRef({ x: 200, y: 150, vx: 0, vy: 0, radius: 12 });
  const holesRef = useRef([
    { x: 320, y: 80, radius: 22, isGoal: true },
    { x: 120, y: 220, radius: 18, isGoal: false },
    { x: 260, y: 200, radius: 18, isGoal: false },
  ]);

  const resetGame = () => {
    ballRef.current = { x: 200, y: 150, vx: 0, vy: 0, radius: 12 };
    setTiltScore(0);
    setTiltBallsRemaining(3);
    setTiltGameOver(false);
  };

  useEffect(() => {
    if (tiltGameOver) return;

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
      const ax = normX * 0.45 * dt60;
      const ay = -normY * 0.45 * dt60;

      const ball = ballRef.current;
      const damping = Math.pow(0.96, dt60);
      ball.vx = (ball.vx + ax) * damping;
      ball.vy = (ball.vy + ay) * damping;
      ball.x += ball.vx * dt60;
      ball.y += ball.vy * dt60;

      if (ball.x - ball.radius < 20) {
        ball.x = 20 + ball.radius;
        ball.vx = -ball.vx * 0.6;
      }
      if (ball.x + ball.radius > width - 20) {
        ball.x = width - 20 - ball.radius;
        ball.vx = -ball.vx * 0.6;
      }
      if (ball.y - ball.radius < 20) {
        ball.y = 20 + ball.radius;
        ball.vy = -ball.vy * 0.6;
      }
      if (ball.y + ball.radius > height - 20) {
        ball.y = height - 20 - ball.radius;
        ball.vy = -ball.vy * 0.6;
      }

      for (const hole of holesRef.current) {
        const dx = ball.x - hole.x;
        const dy = ball.y - hole.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < hole.radius * 0.75) {
          if (hole.isGoal) {
            setTiltScore((s) => s + 100);
            hole.x = 60 + Math.random() * (width - 120);
            hole.y = 60 + Math.random() * (height - 120);
            ball.vx *= 0.5;
            ball.vy *= 0.5;
          } else {
            ball.x = width / 2;
            ball.y = height / 2;
            ball.vx = 0;
            ball.vy = 0;
            setTiltBallsRemaining((b) => {
              if (b <= 1) {
                setTiltGameOver(true);
                return 0;
              }
              return b - 1;
            });
          }
          break;
        }
      }

      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(0, 0, width, height);
      ctx.lineWidth = 14;
      ctx.strokeStyle = '#94A3B8';
      ctx.strokeRect(7, 7, width - 14, height - 14);

      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(14, 14, width - 28, height - 28);

      ctx.strokeStyle = 'rgba(203, 213, 225, 0.4)';
      ctx.lineWidth = 1;
      for (let x = 40; x < width - 20; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 14);
        ctx.lineTo(x, height - 14);
        ctx.stroke();
      }
      for (let y = 40; y < height - 20; y += 40) {
        ctx.beginPath();
        ctx.moveTo(14, y);
        ctx.lineTo(width - 14, y);
        ctx.stroke();
      }

      for (const hole of holesRef.current) {
        ctx.beginPath();
        ctx.arc(hole.x, hole.y, hole.radius, 0, Math.PI * 2);
        if (hole.isGoal) {
          ctx.fillStyle = '#10B981';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#059669';
          ctx.stroke();

          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 16px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('★', hole.x, hole.y + 1);
        } else {
          ctx.fillStyle = '#0F172A';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#334155';
          ctx.stroke();
        }
      }

      const grad = ctx.createRadialGradient(
        ball.x - ball.radius * 0.3,
        ball.y - ball.radius * 0.3,
        2,
        ball.x,
        ball.y,
        ball.radius
      );
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.3, '#38BDF8');
      grad.addColorStop(1, '#0284C7');

      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#0369A1';
      ctx.stroke();

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [tiltGameOver]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <span className="text-xs text-slate-500">Score:</span>
            <span className="font-mono-numbers text-2xl font-bold text-slate-900 dark:text-white">
              {tiltScore}
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs text-slate-500">Balls Left:</span>
            <span className="font-mono-numbers font-bold text-cyan-600 dark:text-cyan-400">
              {tiltBallsRemaining}
            </span>
          </div>

          <button
            onClick={resetGame}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Board
          </button>
        </div>

        <div className="aspect-4/3 w-full bg-slate-100 dark:bg-slate-950 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 relative">
          <canvas
            ref={canvasRef}
            width={520}
            height={390}
            className="w-full h-full object-contain"
          />

          {tiltGameOver && (
            <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-xs flex flex-col items-center justify-center text-white space-y-3">
              <h3 className="font-display text-2xl font-bold">Game Over!</h3>
              <p className="text-sm text-slate-300">
                Final Score:{' '}
                <span className="font-mono-numbers font-bold text-cyan-400">{tiltScore}</span>
              </p>
              <button
                onClick={resetGame}
                className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 font-semibold text-xs transition-colors cursor-pointer"
              >
                Play Again
              </button>
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Shift balance to tilt the wooden tray. Roll into Green Star goals!</span>
          <span className="font-mono-numbers">
            Tilt X: {balanceData.normX.toFixed(2)} · Tilt Y: {balanceData.normY.toFixed(2)}
          </span>
        </div>
      </div>

      <div className="lg:col-span-4 space-y-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Compass className="h-4 w-4 text-cyan-500" />
            How to Play Table Tilt
          </h3>
          <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-2 leading-relaxed">
            <li className="flex items-start gap-2">
              <span className="text-cyan-500 font-bold">1.</span>
              <span>Shift your weight forward/back and left/right to tilt the table plate in real-time.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-emerald-500 font-bold">2.</span>
              <span>Navigate the blue ball into the <strong>Green Star holes</strong> (+100 pts).</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-rose-500 font-bold">3.</span>
              <span>Avoid falling into the black hazard pits, or you will lose a ball.</span>
            </li>
          </ul>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Exercise Intensity (Amazfit 2)
          </span>
          <div className="flex items-baseline gap-2">
            <span className="font-mono-numbers text-3xl font-extrabold text-slate-900 dark:text-white">
              {amazfitData.heartRateBpm}
            </span>
            <span className="text-xs text-slate-400">BPM (Zone 1 Active)</span>
          </div>
          <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-rose-500 transition-all duration-300"
              style={{ width: `${Math.min(100, (amazfitData.heartRateBpm / 180) * 100)}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
