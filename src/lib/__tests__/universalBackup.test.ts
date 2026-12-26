/*
 * Module: universalBackup.test.ts | Role: Deterministic unit tests for Universal Backup round-trip and downgrade handling.
 * Constraints: Verifies _preserved_future_data retention, invalid-record silent purge, and schemaVersion > 1 warning.
 */

import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { loadHealthConnectQueue, loadHealthConnectSettings } from '../healthConnectSync';
import {
  buildUniversalBackupPayload,
  importUniversalBackupJson,
  loadBodyTestProfile,
} from '../universalBackup';
import { installMockWindow } from './testEnvironment';

describe('universalBackup', () => {
  let harness: ReturnType<typeof installMockWindow>;

  beforeEach(() => {
    harness = installMockWindow();
  });

  afterEach(() => {
    harness.restore();
  });

  it('rejects malformed JSON and non-object backup roots safely', () => {
    // Act
    const badJson = importUniversalBackupJson('{not valid json');
    const arrayRoot = importUniversalBackupJson('[]');

    // Assert
    expect(badJson.ok).toBe(false);
    expect(arrayRoot.ok).toBe(false);
  });

  it('preserves unknown future keys in _preserved_future_data, purges corrupt records, and flags downgrades', () => {
    // Arrange
    const newerBackup = JSON.stringify({
      schemaVersion: 3,
      appName: 'OpenFit',
      studio: 'Rogue TK Systems™',
      exportedAt: '2026-06-01T10:00:00.000Z',
      bodyTestProfile: { chronologicalAge: 34, userHeightCm: 182 },
      healthConnectSettings: {
        autoSyncAfterBodyTest: true,
        preferredSource: 'renpho_morphoscan_nova',
        allowSimulatedTestSync: true,
      },
      healthConnectQueue: [
        {
          clientRecordId: 'openfit-valid-1',
          clientRecordVersion: 1,
          time: '2026-06-01T09:50:00.000Z',
          zoneOffset: '+00:00',
          weightKg: 75.5,
          weightLbs: 166.4,
          source: 'renpho_morphoscan_nova',
          manufacturer: 'Renpho',
          model: 'MorphoScan Nova',
          recordingMethod: 'auto_recorded',
          isSimulated: false,
          status: 'queued',
        },
        {
          clientRecordId: 'corrupt-record',
          weightKg: 9999,
        },
      ],
      futureYogaStreaks: { consecutiveDays: 14 },
      _preserved_future_data: { cloudSyncCursor: 'abc-99' },
    });

    // Act
    const result = importUniversalBackupJson(newerBackup);
    const reExported = buildUniversalBackupPayload();
    const restoredProfile = loadBodyTestProfile();
    const restoredSettings = loadHealthConnectSettings();
    const restoredQueue = loadHealthConnectQueue();

    // Assert
    expect(result.ok).toBe(true);
    expect(result.importedRecordCount).toBe(1);
    expect(result.purgedRecordCount).toBe(1);
    expect(result.preservedFieldCount).toBe(2);
    expect(result.isNewerSchemaDowngrade).toBe(true);
    expect(restoredProfile).toEqual({ chronologicalAge: 34, userHeightCm: 182 });
    expect(restoredSettings.preferredSource).toBe('renpho_morphoscan_nova');
    expect(restoredQueue.length).toBe(1);
    expect(reExported._preserved_future_data).toEqual({
      cloudSyncCursor: 'abc-99',
      futureYogaStreaks: { consecutiveDays: 14 },
    });
  });
});
