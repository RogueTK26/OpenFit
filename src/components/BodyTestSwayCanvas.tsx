/*
 * Module: BodyTestSwayCanvas.tsx | Role: Real-time 50Hz Center-of-Pressure reticle and sway trail canvas.
 * Constraints: Renders pure canvas coordinates mapped from RVL-WBC-01 millimeter geometry.
 */

import React, { useEffect, useRef } from 'react';
import { BOARD_LENGTH_MM, BOARD_WIDTH_MM } from '../lib/balanceBoardMath';
import { SwayPoint } from '../types/fitness';

interface BodyTestSwayCanvasProps {
  copX: number;
  copY: number;
  swayHistory: SwayPoint[];
  width?: number;
  height?: number;
}

export const BodyTestSwayCanvas: React.FC<BodyTestSwayCanvasProps> = ({
  copX,
  copY,
  swayHistory,
  width = 380,
  height = 280,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const centerX = w / 2;
    const centerY = h / 2;

    ctx.clearRect(0, 0, w, h);

    const scaleX = (w * 0.8) / BOARD_WIDTH_MM;
    const scaleY = (h * 0.8) / BOARD_LENGTH_MM;

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.lineWidth = 2;
    ctx.strokeRect(w * 0.1, h * 0.1, w * 0.8, h * 0.8);

    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
    ctx.beginPath();
    ctx.moveTo(centerX, h * 0.1);
    ctx.lineTo(centerX, h * 0.9);
    ctx.moveTo(w * 0.1, centerY);
    ctx.lineTo(w * 0.9, centerY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(centerX, centerY, 28, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(centerX, centerY, 60, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(6, 182, 212, 0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();

    if (swayHistory.length > 1) {
      ctx.beginPath();
      for (let i = 0; i < swayHistory.length; i++) {
        const pt = swayHistory[i];
        const px = centerX + pt.x * scaleX;
        const py = centerY - pt.y * scaleY;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.7)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    const currentPx = centerX + copX * scaleX;
    const currentPy = centerY - copY * scaleY;

    const glow = ctx.createRadialGradient(currentPx, currentPy, 2, currentPx, currentPy, 14);
    glow.addColorStop(0, 'rgba(6, 182, 212, 0.9)');
    glow.addColorStop(1, 'rgba(6, 182, 212, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(currentPx, currentPy, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(currentPx, currentPy, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#06B6D4';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
  }, [copX, copY, swayHistory]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="w-full h-full object-contain"
    />
  );
};
