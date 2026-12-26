/*
 * Module: universalBackup.ts | Role: Full-state JSON export/import with _preserved_future_data round-tripping.
 * Constraints: Zero PII; silently purges corrupt entries; warns cleanly on schema downgrades.
 */

import { STUDIO_CONFIG } from '../config/studio';
import { HealthConnectSettings, HealthConnectWeightRecord } from '../types/fitness';
import { isValidHealthConnectWeightRecord, triggerFileDownload } from './healthConnectExport';
import {
  loadHealthConnectQueue,
  loadHealthConnectSettings,
  persistHealthConnectQueue,
  saveHealthConnectSettings,
} from './healthConnectSync';

export const PROFILE_STORAGE_KEY = 'openfit_body_test_profile_v1';
export const PRESERVED_FUTURE_STORAGE_KEY = 'openfit_preserved_future_data_v1';

export interface BodyTestProfile {
  chronologicalAge: number;
  userHeightCm: number;
}

export interface OpenFitUniversalBackup {
  schemaVersion: number;
  appName: string;
  studio: string;
  exportedAt: string;
  bodyTestProfile: BodyTestProfile;
  healthConnectSettings: HealthConnectSettings;
  healthConnectQueue: HealthConnectWeightRecord[];
  _preserved_future_data?: Record<string, unknown>;
}

export interface BackupImportResult {
  ok: boolean;
  message: string;
  importedRecordCount: number;
  purgedRecordCount: number;
  preservedFieldCount: number;
  isNewerSchemaDowngrade: boolean;
}

const KNOWN_TOP_LEVEL_KEYS = new Set([
  'schemaVersion',
  'appName',
  'studio',
  'exportedAt',
  'bodyTestProfile',
  'healthConnectSettings',
  'healthConnectQueue',
  '_preserved_future_data',
]);

export function loadBodyTestProfile(): BodyTestProfile {
  if (typeof window === 'undefined') {
    return { chronologicalAge: 28, userHeightCm: 175 };
  }
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return { chronologicalAge: 28, userHeightCm: 175 };
    const parsed = JSON.parse(raw);
    const age = Number(parsed?.chronologicalAge);
    const height = Number(parsed?.userHeightCm);
    return {
      chronologicalAge: Number.isFinite(age) && age >= 10 && age <= 99 ? Math.round(age) : 28,
      userHeightCm: Number.isFinite(height) && height >= 100 && height <= 250 ? Math.round(height) : 175,
    };
  } catch {
    return { chronologicalAge: 28, userHeightCm: 175 };
  }
}

const profileListeners = new Set<() => void>();

export function subscribeBodyTestProfileChanges(listener: () => void): () => void {
  profileListeners.add(listener);
  return () => {
    profileListeners.delete(listener);
  };
}

export function saveBodyTestProfile(profile: BodyTestProfile) {
  const safe: BodyTestProfile = {
    chronologicalAge: Math.max(10, Math.min(99, Math.round(profile.chronologicalAge || 28))),
    userHeightCm: Math.max(100, Math.min(250, Math.round(profile.userHeightCm || 175))),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(safe));
    } catch {
      // Ignore storage quota errors
    }
  }
  for (const listener of profileListeners) {
    listener();
  }
}

export function loadPreservedFutureData(): Record<string, unknown> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PRESERVED_FUTURE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function buildUniversalBackupPayload(): OpenFitUniversalBackup {
  const preserved = loadPreservedFutureData();
  const payload: OpenFitUniversalBackup = {
    schemaVersion: STUDIO_CONFIG.backupSchemaVersion,
    appName: STUDIO_CONFIG.appName,
    studio: STUDIO_CONFIG.studioName,
    exportedAt: new Date().toISOString(),
    bodyTestProfile: loadBodyTestProfile(),
    healthConnectSettings: loadHealthConnectSettings(),
    healthConnectQueue: loadHealthConnectQueue(),
  };

  if (Object.keys(preserved).length > 0) {
    payload._preserved_future_data = preserved;
  }

  return payload;
}

export function downloadUniversalBackupJson(): OpenFitUniversalBackup {
  const payload = buildUniversalBackupPayload();
  triggerFileDownload(
    JSON.stringify(payload, null, 2),
    `openfit-universal-backup-${new Date().toISOString().slice(0, 10)}.json`,
    'application/json'
  );
  return payload;
}

// [L1 Advanced] WHY: Forward-compatible backup imports must retain unrecognized schema fields without crashing on corrupt entries.
// [L2 Intermediate] Parses JSON backup, validates known entities, silently drops invalid records, and stores unknown keys in _preserved_future_data.
// [L3 Basic] This function loads a saved OpenFit backup file back into the browser. It checks every weight entry
// and settings option so broken data is quietly skipped, and if the file came from a newer version of OpenFit,
// it safely tucks unrecognized fields into _preserved_future_data so nothing is lost if you export again later.
// [EDGE CASE] Rejects non-object JSON (arrays, primitives) and flags schemaVersion > 1 with a downgrade warning.
export function importUniversalBackupJson(rawJson: string): BackupImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      message: 'Invalid JSON file. Please select a valid OpenFit backup JSON.',
      importedRecordCount: 0,
      purgedRecordCount: 0,
      preservedFieldCount: 0,
      isNewerSchemaDowngrade: false,
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      message: 'Backup root must be a JSON object.',
      importedRecordCount: 0,
      purgedRecordCount: 0,
      preservedFieldCount: 0,
      isNewerSchemaDowngrade: false,
    };
  }

  const obj = parsed as Record<string, unknown>;
  const schemaVersion = typeof obj.schemaVersion === 'number' ? obj.schemaVersion : 1;
  const isNewerSchemaDowngrade = schemaVersion > STUDIO_CONFIG.backupSchemaVersion;

  // Preserve any unknown top-level keys plus any existing _preserved_future_data payload
  const preserved: Record<string, unknown> = {};
  if (
    obj._preserved_future_data &&
    typeof obj._preserved_future_data === 'object' &&
    !Array.isArray(obj._preserved_future_data)
  ) {
    Object.assign(preserved, obj._preserved_future_data as Record<string, unknown>);
  }
  for (const [key, value] of Object.entries(obj)) {
    if (!KNOWN_TOP_LEVEL_KEYS.has(key)) {
      preserved[key] = value;
    }
  }

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PRESERVED_FUTURE_STORAGE_KEY, JSON.stringify(preserved));
    } catch {
      // Ignore storage quota errors
    }
  }

  // Restore profile
  if (obj.bodyTestProfile && typeof obj.bodyTestProfile === 'object') {
    const p = obj.bodyTestProfile as Record<string, unknown>;
    saveBodyTestProfile({
      chronologicalAge: typeof p.chronologicalAge === 'number' ? p.chronologicalAge : 28,
      userHeightCm: typeof p.userHeightCm === 'number' ? p.userHeightCm : 175,
    });
  }

  // Restore Health Connect settings
  if (obj.healthConnectSettings && typeof obj.healthConnectSettings === 'object') {
    const s = obj.healthConnectSettings as Record<string, unknown>;
    saveHealthConnectSettings({
      autoSyncAfterBodyTest: Boolean(s.autoSyncAfterBodyTest),
      preferredSource:
        s.preferredSource === 'renpho_morphoscan_nova'
          ? 'renpho_morphoscan_nova'
          : 'wii_balance_board',
      allowSimulatedTestSync: Boolean(s.allowSimulatedTestSync),
    });
  }

  // Restore Health Connect queue, silently purging unusable items
  const rawQueue = Array.isArray(obj.healthConnectQueue) ? obj.healthConnectQueue : [];
  const validQueue = rawQueue.filter(isValidHealthConnectWeightRecord);
  const purgedRecordCount = rawQueue.length - validQueue.length;
  persistHealthConnectQueue(validQueue);

  const preservedFieldCount = Object.keys(preserved).length;
  const downgradeNote = isNewerSchemaDowngrade
    ? ` Warning: Backup uses newer schema v${schemaVersion}; unrecognized fields were preserved.`
    : '';
  const purgeNote =
    purgedRecordCount > 0 ? ` Silently purged ${purgedRecordCount} invalid entry/entries.` : '';

  return {
    ok: true,
    message: `Imported ${validQueue.length} weight record(s) and settings.${purgeNote}${downgradeNote}`,
    importedRecordCount: validQueue.length,
    purgedRecordCount,
    preservedFieldCount,
    isNewerSchemaDowngrade,
  };
}
