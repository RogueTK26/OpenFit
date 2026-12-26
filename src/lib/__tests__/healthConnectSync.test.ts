/*
 * Module: healthConnectSync.test.ts | Role: Deterministic unit tests for Health Connect validation and sync routing.
 * Constraints: Uses isolated in-memory window/localStorage harness; covers simulated blocking, Android bridge, and purge logic.
 */

import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { isValidHealthConnectWeightRecord } from '../healthConnectExport';
import {
  QUEUE_STORAGE_KEY,
  clearHealthConnectQueue,
  getLocalZoneOffset,
  loadHealthConnectQueue,
  saveHealthConnectSettings,
  syncWeightToHealthConnect,
} from '../healthConnectSync';
import { installMockWindow } from './testEnvironment';

describe('healthConnectSync', () => {
  let harness: ReturnType<typeof installMockWindow>;

  beforeEach(() => {
    harness = installMockWindow();
  });

  afterEach(() => {
    harness.restore();
  });

  it('getLocalZoneOffset formats positive, zero, and negative UTC offsets cleanly', () => {
    // Arrange
    const fakeUtcDate = { getTimezoneOffset: () => 0 } as unknown as Date;
    const fakeUtcMinus8 = { getTimezoneOffset: () => 480 } as unknown as Date;
    const fakeUtcPlus530 = { getTimezoneOffset: () => -330 } as unknown as Date;

    // Act & Assert
    expect(getLocalZoneOffset(fakeUtcDate)).toBe('+00:00');
    expect(getLocalZoneOffset(fakeUtcMinus8)).toBe('-08:00');
    expect(getLocalZoneOffset(fakeUtcPlus530)).toBe('+05:30');
  });

  it('rejects out-of-range weights and simulated records unless explicitly allowed', () => {
    // Arrange & Act
    const tooLight = syncWeightToHealthConnect({
      weightKg: 4.5,
      source: 'wii_balance_board',
      isSimulated: false,
    });
    const blockedSim = syncWeightToHealthConnect({
      weightKg: 68.5,
      source: 'wii_balance_board',
      isSimulated: true,
    });
    const overriddenSim = syncWeightToHealthConnect({
      weightKg: 68.5,
      source: 'wii_balance_board',
      isSimulated: true,
      overrideAllowSimulated: true,
    });

    // Assert
    expect(tooLight.ok).toBe(false);
    expect(tooLight.blockedReason).toBe('invalid_weight');
    expect(blockedSim.ok).toBe(false);
    expect(blockedSim.blockedReason).toBe('simulated_disabled');
    expect(overriddenSim.ok).toBe(true);
    expect(loadHealthConnectQueue().length).toBe(1);
  });

  it('writes directly through OpenFitAndroidBridge when present and permitted', () => {
    // Arrange
    const insertedPayloads: string[] = [];
    harness.setBridge({
      isHealthConnectAvailable: () => true,
      hasWeightWritePermission: () => true,
      insertWeightRecord: (payload: string) => {
        insertedPayloads.push(payload);
        return JSON.stringify({ success: true, recordId: 'hc-rec-123' });
      },
    });
    saveHealthConnectSettings({
      autoSyncAfterBodyTest: true,
      preferredSource: 'renpho_morphoscan_nova',
      allowSimulatedTestSync: false,
    });

    // Act
    const outcome = syncWeightToHealthConnect({
      weightKg: 72.4,
      source: 'renpho_morphoscan_nova',
      isSimulated: false,
    });

    // Assert
    expect(outcome.ok).toBe(true);
    expect(outcome.record?.status).toBe('synced_bridge');
    expect(outcome.record?.healthConnectRecordId).toBe('hc-rec-123');
    expect(insertedPayloads.length).toBe(1);
    const parsedPayload = JSON.parse(insertedPayloads[0]);
    expect(parsedPayload.manufacturer).toBe('Renpho');
    expect(parsedPayload.clientRecordVersion).toBe(1);
  });

  it('blocks Android bridge write when permission is denied', () => {
    // Arrange
    harness.setBridge({
      isHealthConnectAvailable: () => true,
      hasWeightWritePermission: () => false,
      requestWeightWritePermission: () => false,
      insertWeightRecord: () => JSON.stringify({ success: true }),
    });

    // Act
    const outcome = syncWeightToHealthConnect({
      weightKg: 70.0,
      source: 'manual_entry',
      isSimulated: false,
    });

    // Assert
    expect(outcome.ok).toBe(false);
    expect(outcome.blockedReason).toBe('permission_denied');
  });

  it('purges malformed entries when loading Health Connect queue from localStorage', () => {
    // Arrange
    const validEntry = {
      clientRecordId: 'openfit-weight-1',
      clientRecordVersion: 1,
      time: '2026-01-01T12:00:00.000Z',
      zoneOffset: '-08:00',
      weightKg: 71.2,
      weightLbs: 157.0,
      source: 'manual_entry',
      manufacturer: 'OpenFit',
      model: 'Manual Weight Entry',
      recordingMethod: 'manual_entry',
      isSimulated: false,
      status: 'queued',
    };
    const corruptEntry = { clientRecordId: 'broken', weightKg: -5, time: 'not-a-date' };
    harness.storageMap.set(QUEUE_STORAGE_KEY, JSON.stringify([validEntry, corruptEntry, null]));

    // Act
    const loaded = loadHealthConnectQueue();

    // Assert
    expect(isValidHealthConnectWeightRecord(validEntry)).toBe(true);
    expect(isValidHealthConnectWeightRecord(corruptEntry)).toBe(false);
    expect(loaded.length).toBe(1);
    expect(loaded[0].clientRecordId).toBe('openfit-weight-1');
    clearHealthConnectQueue();
    expect(loadHealthConnectQueue().length).toBe(0);
  });
});
