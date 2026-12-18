import React, { useState, useEffect, useRef } from 'react';
import { BalanceBoardTelemetry, AmazfitTelemetry } from '../types/fitness';
import { RotateCcw, Flag, Compass } from 'lucide-react';

interface MinigamesProps {
  balanceData: BalanceBoardTelemetry;
  amazfitData: AmazfitTelemetry;
}

export const Minigames: React.FC<MinigamesProps> = ({ balanceData, amazfitData }) => {
  const [selectedGame, setSelectedGame] = useState<'table_tilt' | 'ski_slalom'>('table_tilt');
  const balanceTiltRef = useRef({ normX: balanceData.normX, normY: balanceData.normY });
  balanceTiltRef.current = { normX: balanceData.normX, normY: balanceData.normY };

  // -------------------------------------------------------------
  // Game 1: Table Tilt State
  // -------------------------------------------------------------
  const [tiltScore, setTiltScore] = useState(0);
  const [tiltBallsRemaining, setTiltBallsRemaining] = useState(3);
  const [tiltGameOver, setTiltGameOver] = useState(false);
  const tableTiltCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Ball physics
  const ballRef = useRef({
    x: 200,
    y: 150,
    vx: 0,
    vy: 0,
    radius: 12,
  });

  // Goal & Hazard Holes
  const holesRef = useRef([
    { x: 320, y: 80, radius: 22, isGoal: true },
    { x: 120, y: 220, radius: 18, isGoal: false },
    { x: 260, y: 200, radius: 18, isGoal: false },
  ]);

  const resetTableTilt = () => {
    ballRef.current = { x: 200, y: 150, vx: 0, vy: 0, radius: 12 };
    setTiltScore(0);
    setTiltBallsRemaining(3);
    setTiltGameOver(false);
  };

  // Table Tilt Loop
  useEffect(() => {
    if (selectedGame !== 'table_tilt' || tiltGameOver) return;

    let animId: number;
    const canvas = tableTiltCanvasRef.current;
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

      // Physics acceleration from balance board tilt
      // normX is -1 to 1, normY is -1 to 1 (front is positive Y)
      const { normX, normY } = balanceTiltRef.current;
      const ax = normX * 0.45 * dt60;
      const ay = -normY * 0.45 * dt60; // Invert for screen space

      const ball = ballRef.current;
      const damping = Math.pow(0.96, dt60);
      ball.vx = (ball.vx + ax) * damping;
      ball.vy = (ball.vy + ay) * damping;
      ball.x += ball.vx * dt60;
      ball.y += ball.vy * dt60;

      // Bounce off walls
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

      // Check hole interactions
      for (const hole of holesRef.current) {
        const dx = ball.x - hole.x;
        const dy = ball.y - hole.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < hole.radius * 0.75) {
          if (hole.isGoal) {
            // Scored!
            setTiltScore((s) => s + 100);
            // Respawn goal in new random spot
            hole.x = 60 + Math.random() * (width - 120);
            hole.y = 60 + Math.random() * (height - 120);
            ball.vx *= 0.5;
            ball.vy *= 0.5;
          } else {
            // Fell in hazard pit!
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

      // -------------------------------------------------------------
      // Render Table Tilt
      // -------------------------------------------------------------
      ctx.clearRect(0, 0, width, height);

      // Wooden Table Surface
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(0, 0, width, height);

      // Table Bezel
      ctx.lineWidth = 14;
      ctx.strokeStyle = '#94A3B8';
      ctx.strokeRect(7, 7, width - 14, height - 14);

      // Inner Playfield
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(14, 14, width - 28, height - 28);

      // Grid lines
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

      // Draw Holes
      for (const hole of holesRef.current) {
        ctx.beginPath();
        ctx.arc(hole.x, hole.y, hole.radius, 0, Math.PI * 2);
        if (hole.isGoal) {
          ctx.fillStyle = '#10B981';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#059669';
          ctx.stroke();

          // Star in center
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

      // Draw Ball (Metallic sphere with light reflection)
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
  }, [selectedGame, tiltGameOver]);

  // -------------------------------------------------------------
  // Game 2: Ski Slalom State
  // -------------------------------------------------------------
  const [skiScore, setSkiScore] = useState(0);
  const [skiTime, setSkiTime] = useState(0);
  const [skiGameOver, setSkiGameOver] = useState(false);
  const skiCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const gatesRef = useRef<Array<{ y: number; leftX: number; rightX: number; cleared: boolean; isRed: boolean }>>([]);
  const skierXRef = useRef(200);

  const resetSkiSlalom = () => {
    setSkiScore(0);
    setSkiTime(0);
    setSkiGameOver(false);
    skierXRef.current = 200;
    // Generate initial gates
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
    resetSkiSlalom();
  }, []);

  // Ski Slalom Loop
  useEffect(() => {
    if (selectedGame !== 'ski_slalom' || skiGameOver) return;

    let animId: number;
    const canvas = skiCanvasRef.current;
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

      // Speed based on forward tuck (normY)
      const { normX, normY } = balanceTiltRef.current;
      const speed = (3.5 + Math.max(0, normY) * 3.5) * dt60;

      // Skier horizontal position shifts with left/right weight
      const targetX = width / 2 + normX * (width * 0.4);
      skierXRef.current += (targetX - skierXRef.current) * Math.min(1, 0.15 * dt60);

      // Move gates up
      for (const gate of gatesRef.current) {
        gate.y -= speed;

        // Check if skier passed through gate
        if (!gate.cleared && gate.y <= 120 && gate.y >= 90) {
          const sx = skierXRef.current;
          if (sx >= gate.leftX && sx <= gate.rightX) {
            gate.cleared = true;
            setSkiScore((s) => s + 50);
          }
        }
      }

      // Recycle gates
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

      // Render Ski Course
      ctx.clearRect(0, 0, width, height);

      // Snow ground
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(0, 0, width, height);

      // Snow texture tracks
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.8)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const trackX = (width / 5) * (i + 1);
        ctx.beginPath();
        ctx.moveTo(trackX, 0);
        ctx.lineTo(trackX, height);
        ctx.stroke();
      }

      // Draw Gates
      for (const gate of gatesRef.current) {
        if (gate.y > -20 && gate.y < height + 40) {
          const color = gate.isRed ? '#EF4444' : '#3B82F6';

          // Left Pole
          ctx.fillStyle = color;
          ctx.fillRect(gate.leftX - 3, gate.y - 18, 6, 24);

          // Right Pole
          ctx.fillStyle = color;
          ctx.fillRect(gate.rightX - 3, gate.y - 18, 6, 24);

          // Connecting ribbon banner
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

      // Draw Skier at fixed Y (100px from top)
      const sx = skierXRef.current;
      const sy = 100;

      // Skis
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(sx - 10, sy - 14, 4, 32);
      ctx.fillRect(sx + 6, sy - 14, 4, 32);

      // Skier Body (Circle with helmet & goggles)
      ctx.fillStyle = '#06B6D4';
      ctx.beginPath();
      ctx.arc(sx, sy, 10, 0, Math.PI * 2);
      ctx.fill();

      // Goggles
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(sx - 6, sy - 3, 12, 4);

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [selectedGame, skiGameOver]);

  return (
    <div className="space-y-6">
      {/* Game Selector Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Wii Fit Balance Minigames
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time physics engines driven by Balance Board CoP tilt and weight shifting
          </p>
        </div>

        {/* Tab switch */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            onClick={() => setSelectedGame('table_tilt')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              selectedGame === 'table_tilt'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Table Tilt (Marble)
          </button>
          <button
            onClick={() => setSelectedGame('ski_slalom')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              selectedGame === 'ski_slalom'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Ski Slalom (Downhill)
          </button>
        </div>
      </div>

      {/* Main Game Stage */}
      {selectedGame === 'table_tilt' ? (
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
                onClick={resetTableTilt}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Board
              </button>
            </div>

            {/* Playfield Canvas */}
            <div className="aspect-4/3 w-full bg-slate-100 dark:bg-slate-950 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 relative">
              <canvas
                ref={tableTiltCanvasRef}
                width={520}
                height={390}
                className="w-full h-full object-contain"
              />

              {tiltGameOver && (
                <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-xs flex flex-col items-center justify-center text-white space-y-3">
                  <h3 className="font-display text-2xl font-bold">Game Over!</h3>
                  <p className="text-sm text-slate-300">
                    Final Score: <span className="font-mono-numbers font-bold text-cyan-400">{tiltScore}</span>
                  </p>
                  <button
                    onClick={resetTableTilt}
                    className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Play Again
                  </button>
                </div>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Shift balance to tilt the wooden tray. Roll into Green Star goals!</span>
              <span className="font-mono-numbers">Tilt X: {balanceData.normX.toFixed(2)} · Tilt Y: {balanceData.normY.toFixed(2)}</span>
            </div>
          </div>

          {/* Instructions and Live Biometrics */}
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

            {/* Heart Rate / Intensity Panel */}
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
      ) : (
        /* Ski Slalom Game */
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
                onClick={resetSkiSlalom}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restart Run
              </button>
            </div>

            {/* Ski Course Canvas */}
            <div className="aspect-4/3 w-full bg-slate-100 dark:bg-slate-950 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 relative">
              <canvas
                ref={skiCanvasRef}
                width={520}
                height={390}
                className="w-full h-full object-contain"
              />
            </div>

            <div className="mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Shift left/right to carve around gates. Lean forward to tuck for higher velocity!</span>
              <span className="font-mono-numbers">Current Speed: {(3.5 + Math.max(0, balanceData.normY) * 3.5).toFixed(1)} m/s</span>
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
      )}
    </div>
  );
};
