/*
 * Module: hardwareSimulator.ts | Role: Generates deterministic 50Hz simulated telemetry packets for OpenFit sensors.
 * Constraints: Pure calculation functions; preserves Wii Balance Board Report 0x32 big-endian byte layout.
 */

import { DEFAULT_CALIBRATION } from './balanceBoardMath';
import {
  AmazfitTelemetry,
  EASportsActiveTelemetry,
  RenphoScaleTelemetry,
  StrainGaugeReadings,
} from '../types/fitness';

export interface SimulationParameters {
  targetWeightKg: number;
  targetBalanceX: number;
  targetBalanceY: number;
  wobbleAmount: number;
  heartRateTarget: number;
  exerciseMode: boolean;
}

// [L1 Advanced] WHY: Inverting the 3-point piecewise curve ensures simulated raw ADC ticks round-trip accurately through calculateSensorMass().
// [L2 Intermediate] Converts a corner kilogram force into 16-bit Wii Balance Board ADC ticks using C0, C17, and C34 anchors.
// [L3 Basic] This function runs the reverse of the calibration math: given a weight in kilograms on one corner
// of the board, it computes the integer sensor count (ADC ticks) that a real Nintendo board would send over Bluetooth.
// [EDGE CASE] Clamps empty-board inputs (<= 0 kg) directly to the c0 tare baseline to prevent underflow.
export function massToRawTicks(
  massKg: number,
  cal: { c0: number; c17: number; c34: number }
): number {
  if (massKg <= 0) return cal.c0;
  if (massKg <= 17.0) {
    return Math.round(cal.c0 + (massKg / 17.0) * (cal.c17 - cal.c0));
  }
  return Math.round(cal.c17 + ((massKg - 17.0) / 17.0) * (cal.c34 - cal.c17));
}

// [L1 Advanced] WHY: Combining multi-frequency respiratory and postural tremor waves mimics natural human Center-of-Pressure sway.
// [L2 Intermediate] Synthesizes corner ADC strain gauge values and an 11-byte HID Report 0x32 frame at 50Hz.
// [L3 Basic] This helper computes a realistic simulated Wii Balance Board reading at time simTimeSec.
// It blends gentle breathing sway with the user's target lean and weight, converts that into the four corner weights,
// and packs them into an 11-byte big-endian Bluetooth HID packet matching real Nintendo hardware.
export function generateSimulatedBalanceFrame(
  simTimeSec: number,
  params: SimulationParameters
): { raw: StrainGaugeReadings; packet: number[] } {
  const swayNoiseX =
    Math.sin(simTimeSec * 1.8) * 0.015 +
    Math.sin(simTimeSec * 4.2) * 0.008 +
    (Math.random() - 0.5) * 0.005;
  const swayNoiseY =
    Math.cos(simTimeSec * 1.2) * 0.012 +
    Math.cos(simTimeSec * 3.6) * 0.007 +
    (Math.random() - 0.5) * 0.005;

  const wobbleScale = params.wobbleAmount / 0.04;
  const currentX = Math.max(-0.95, Math.min(0.95, params.targetBalanceX + swayNoiseX * wobbleScale));
  const currentY = Math.max(-0.95, Math.min(0.95, params.targetBalanceY + swayNoiseY * wobbleScale));

  const leftRatio = (1 - currentX) * 0.5;
  const rightRatio = (1 + currentX) * 0.5;
  const frontRatio = (1 + currentY) * 0.5;
  const backRatio = (1 - currentY) * 0.5;

  const baseMass = params.targetWeightKg;
  const cal = DEFAULT_CALIBRATION;
  const rawTL = massToRawTicks(baseMass * leftRatio * frontRatio, cal.topLeft);
  const rawTR = massToRawTicks(baseMass * rightRatio * frontRatio, cal.topRight);
  const rawBL = massToRawTicks(baseMass * leftRatio * backRatio, cal.bottomLeft);
  const rawBR = massToRawTicks(baseMass * rightRatio * backRatio, cal.bottomRight);

  const packet = [
    0x32,
    0x00,
    0x00,
    (rawTR >> 8) & 0xff,
    rawTR & 0xff,
    (rawBR >> 8) & 0xff,
    rawBR & 0xff,
    (rawTL >> 8) & 0xff,
    rawTL & 0xff,
    (rawBL >> 8) & 0xff,
    rawBL & 0xff,
  ];

  return {
    raw: { topLeft: rawTL, topRight: rawTR, bottomLeft: rawBL, bottomRight: rawBR },
    packet,
  };
}

export function generateSimulatedAmazfitFrame(
  simTimeSec: number,
  params: SimulationParameters
): AmazfitTelemetry {
  const target = params.exerciseMode ? 138 : params.heartRateTarget;
  const hrv = Math.sin(simTimeSec * 0.4) * 2.5 + (Math.random() - 0.5) * 1.5;
  const currentHr = Math.round(target + hrv);
  const cadence = params.exerciseMode ? 162 + Math.round(Math.sin(simTimeSec * 2) * 5) : 0;
  const steps = Math.floor(6420 + (params.exerciseMode ? simTimeSec * 2.8 : 0));

  return {
    heartRateBpm: Math.max(50, Math.min(200, currentHr)),
    cadenceRpm: cadence,
    stepCount: steps,
    stressScore: params.exerciseMode ? 68 : 24,
    vo2Max: 48.2,
    batteryLevel: 88,
    isConnected: true,
    isSimulated: true,
    deviceName: 'Amazfit Balance 2 (BLE Sim)',
  };
}

export function generateSimulatedRenphoFrame(targetWeightKg: number): RenphoScaleTelemetry {
  return {
    weightKg: targetWeightKg,
    bodyFatPercent: 16.8,
    muscleMassKg: Math.round(targetWeightKg * 0.42 * 10) / 10,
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
    deviceName: 'Renpho MorphoScan Nova (BIA Sim)',
  };
}

export function generateSimulatedEAActiveFrame(
  simTimeSec: number,
  exerciseMode: boolean
): EASportsActiveTelemetry {
  const accelY = exerciseMode ? Math.sin(simTimeSec * 1.5) * 1.2 : 0.05;
  const squatDepth = exerciseMode ? Math.max(0, Math.round((Math.sin(simTimeSec * 1.5) + 1) * 48)) : 0;
  const repCount = exerciseMode ? Math.floor(simTimeSec / 4.18) : 12;

  return {
    accelX: 0.02 + (Math.random() - 0.5) * 0.02,
    accelY,
    accelZ: 0.98 + (Math.random() - 0.5) * 0.03,
    squatDepthPercent: squatDepth,
    repCount,
    tempoRhythm: exerciseMode ? 'Optimal (1.2s cadence)' : 'Ready for Exercise',
    isConnected: true,
    isSimulated: true,
    deviceName: 'EA Sports Active Strap (Sim)',
  };
}
