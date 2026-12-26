/*
 * Module: balanceBoardMath.test.ts | Role: Deterministic unit tests for Wii Balance Board math & Wii Fit Age.
 * Constraints: Follows Arrange-Act-Assert; verifies boundary values, zero-span safety, and clamping.
 */

import { describe, expect, it } from 'bun:test';
import {
  BOARD_LENGTH_MM,
  BOARD_WIDTH_MM,
  DEFAULT_CALIBRATION,
  analyzePosturalSway,
  calculateCenterOfPressure,
  calculateCornerMasses,
  calculateSensorMass,
  calculateWiiFitAge,
} from '../balanceBoardMath';
import { massToRawTicks } from '../hardwareSimulator';

describe('balanceBoardMath', () => {
  it('calculateSensorMass handles tare floor, 17kg/34kg calibration points, and zero-span edges', () => {
    // Arrange
    const cal = { c0: 440, c17: 2040, c34: 3640 };

    // Act & Assert
    expect(calculateSensorMass(440, cal)).toBe(0);
    expect(calculateSensorMass(300, cal)).toBe(0);
    expect(calculateSensorMass(2040, cal)).toBeCloseTo(17.0, 4);
    expect(calculateSensorMass(3640, cal)).toBeCloseTo(34.0, 4);
    expect(calculateSensorMass(1240, cal)).toBeCloseTo(8.5, 4);
    expect(calculateSensorMass(1000, { c0: 1000, c17: 1000, c34: 2000 })).toBe(0);
    expect(calculateSensorMass(1500, { c0: 500, c17: 1000, c34: 1000 })).toBe(17.0);
  });

  it('massToRawTicks round-trips cleanly through calculateCornerMasses', () => {
    // Arrange
    const expectedMass = 17.0;
    const raw = {
      topLeft: massToRawTicks(expectedMass, DEFAULT_CALIBRATION.topLeft),
      topRight: massToRawTicks(expectedMass, DEFAULT_CALIBRATION.topRight),
      bottomLeft: massToRawTicks(expectedMass, DEFAULT_CALIBRATION.bottomLeft),
      bottomRight: massToRawTicks(expectedMass, DEFAULT_CALIBRATION.bottomRight),
    };

    // Act
    const masses = calculateCornerMasses(raw);

    // Assert
    expect(masses.topLeft).toBeCloseTo(17.0, 2);
    expect(masses.topRight).toBeCloseTo(17.0, 2);
    expect(masses.bottomLeft).toBeCloseTo(17.0, 2);
    expect(masses.bottomRight).toBeCloseTo(17.0, 2);
  });

  it('calculateCenterOfPressure returns zero below 1kg and exact geometry offsets under load', () => {
    // Arrange
    const emptyBoard = { topLeft: 0.2, topRight: 0.2, bottomLeft: 0.2, bottomRight: 0.2 };
    const fullRight = { topLeft: 0, topRight: 30, bottomLeft: 0, bottomRight: 30 };
    const fullFront = { topLeft: 30, topRight: 30, bottomLeft: 0, bottomRight: 0 };

    // Act
    const emptyCop = calculateCenterOfPressure(emptyBoard);
    const rightCop = calculateCenterOfPressure(fullRight);
    const frontCop = calculateCenterOfPressure(fullFront);

    // Assert
    expect(emptyCop).toEqual({ copX: 0, copY: 0, normX: 0, normY: 0, totalWeight: 0 });
    expect(rightCop.copX).toBeCloseTo(BOARD_WIDTH_MM / 2, 3);
    expect(rightCop.normX).toBe(1);
    expect(frontCop.copY).toBeCloseTo(BOARD_LENGTH_MM / 2, 3);
    expect(frontCop.normY).toBe(1);
  });

  it('analyzePosturalSway falls back safely on sparse samples and scores steady traces higher than erratic ones', () => {
    // Arrange
    const sparse = analyzePosturalSway([{ x: 0, y: 0, timestamp: 1000 }]);
    const steadyPoints = Array.from({ length: 20 }, (_, i) => ({
      x: (i % 2) * 0.4,
      y: (i % 2) * 0.3,
      timestamp: 1000 + i * 50,
    }));
    const erraticPoints = Array.from({ length: 20 }, (_, i) => ({
      x: Math.cos(i * 0.9) * 45,
      y: Math.sin(i * 1.4) * 35,
      timestamp: 1000 + i * 50,
    }));

    // Act
    const steady = analyzePosturalSway(steadyPoints);
    const erratic = analyzePosturalSway(erraticPoints);

    // Assert
    expect(sparse.stabilityScore).toBe(92);
    expect(steady.stabilityScore).toBeGreaterThan(erratic.stabilityScore);
    expect(erratic.areaMm2).toBeGreaterThan(steady.areaMm2);
  });

  it('calculateWiiFitAge clamps ages between 20 and 80 and flags bilateral asymmetry', () => {
    // Arrange & Act
    const eliteYoung = calculateWiiFitAge(22, 97, 50);
    const olderAsymmetric = calculateWiiFitAge(74, 45, 70);

    // Assert
    expect(eliteYoung.wiiFitAge).toBe(20);
    expect(eliteYoung.postureAssessment).toBe('Exceptional Bilateral Balance');
    expect(olderAsymmetric.wiiFitAge).toBe(80);
    expect(olderAsymmetric.postureAssessment).toBe('Left Lateral Weight Bias');
  });
});
