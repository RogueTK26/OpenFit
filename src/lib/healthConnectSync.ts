/*
 * Module: healthConnectSync.ts | Role: Manages Android Health Connect WeightRecord bridge writes and local sync queue.
 * Constraints: Standard browsers cannot write directly to Android Health Connect; stages locally unless OpenFitAndroidBridge is present.
 */

import {
  HealthConnectDeviceSource,
  HealthConnectSettings,
  HealthConnectWeightRecord,
} from '../types/fitness';
import {
  buildHealthConnectCsvContent,
  buildHealthConnectJsonPayload,
  isValidHealthConnectWeightRecord,
  triggerFileDownload,
} from './healthConnectExport';

export const QUEUE_STORAGE_KEY = 'openfit_health_connect_weight_queue_v1';
export const SETTINGS_STORAGE_KEY = 'openfit_health_connect_settings_v1';

const DEFAULT_SETTINGS: HealthConnectSettings = {
  autoSyncAfterBodyTest: false,
  preferredSource: 'wii_balance_board',
  allowSimulatedTestSync: false,
};

interface OpenFitAndroidHealthBridge {
  isHealthConnectAvailable?: () => boolean;
  hasWeightWritePermission?: () => boolean;
  requestWeightWritePermission?: () => boolean;
  insertWeightRecord?: (payloadJson: string) => string;
}

declare global {
  interface Window {
    OpenFitAndroidBridge?: OpenFitAndroidHealthBridge;
  }
}

export interface HealthConnectEnvironment {
  mode: 'android_bridge' | 'web_companion';
  bridgeDetected: boolean;
  healthConnectAvailable: boolean;
  hasWritePermission: boolean;
}

export interface WeightSyncOutcome {
  ok: boolean;
  blockedReason?: 'simulated_disabled' | 'invalid_weight' | 'permission_denied' | 'bridge_error';
  message: string;
  record?: HealthConnectWeightRecord;
}

type SyncChangeListener = () => void;
const listeners = new Set<SyncChangeListener>();

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeHealthConnectChanges(listener: SyncChangeListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getLocalZoneOffset(date: Date = new Date()): string {
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const hours = String(Math.floor(abs / 60)).padStart(2, '0');
  const mins = String(abs % 60).padStart(2, '0');
  return `${sign}${hours}:${mins}`;
}

export function getHealthConnectEnvironment(): HealthConnectEnvironment {
  if (typeof window === 'undefined') {
    return {
      mode: 'web_companion',
      bridgeDetected: false,
      healthConnectAvailable: false,
      hasWritePermission: false,
    };
  }

  const bridge = window.OpenFitAndroidBridge;
  if (!bridge || typeof bridge.insertWeightRecord !== 'function') {
    return {
      mode: 'web_companion',
      bridgeDetected: false,
      healthConnectAvailable: false,
      hasWritePermission: false,
    };
  }

  let healthConnectAvailable = false;
  let hasWritePermission = false;
  try {
    healthConnectAvailable = Boolean(bridge.isHealthConnectAvailable?.());
    hasWritePermission = Boolean(bridge.hasWeightWritePermission?.());
  } catch {
    healthConnectAvailable = false;
    hasWritePermission = false;
  }

  return {
    mode: 'android_bridge',
    bridgeDetected: true,
    healthConnectAvailable,
    hasWritePermission,
  };
}

export function requestAndroidHealthConnectPermission(): { granted: boolean; message: string } {
  if (typeof window === 'undefined' || !window.OpenFitAndroidBridge?.requestWeightWritePermission) {
    return {
      granted: false,
      message:
        'Direct Health Connect permissions are only available inside the OpenFit Android app. Use the sync queue and JSON/CSV export in a standard browser.',
    };
  }

  try {
    const granted = Boolean(window.OpenFitAndroidBridge.requestWeightWritePermission());
    notifyListeners();
    return {
      granted,
      message: granted
        ? 'Health Connect WRITE_WEIGHT permission granted.'
        : 'Health Connect permission request is pending or was declined on Android.',
    };
  } catch (err: any) {
    return {
      granted: false,
      message: err?.message || 'Failed to invoke Android Health Connect permission dialog.',
    };
  }
}

export function loadHealthConnectSettings(): HealthConnectSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      autoSyncAfterBodyTest: Boolean(parsed?.autoSyncAfterBodyTest),
      preferredSource:
        parsed?.preferredSource === 'renpho_morphoscan_nova'
          ? 'renpho_morphoscan_nova'
          : 'wii_balance_board',
      allowSimulatedTestSync: Boolean(parsed?.allowSimulatedTestSync),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveHealthConnectSettings(next: HealthConnectSettings): HealthConnectSettings {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }
  notifyListeners();
  return next;
}

export function loadHealthConnectQueue(): HealthConnectWeightRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidHealthConnectWeightRecord);
  } catch {
    return [];
  }
}

export function persistHealthConnectQueue(records: HealthConnectWeightRecord[]) {
  if (typeof window !== 'undefined') {
    try {
      const valid = records.filter(isValidHealthConnectWeightRecord).slice(0, 100);
      window.localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(valid));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }
  notifyListeners();
}

function getDeviceMetadata(source: HealthConnectDeviceSource): {
  manufacturer: string;
  model: string;
  recordingMethod: 'auto_recorded' | 'manual_entry';
} {
  if (source === 'wii_balance_board') {
    return { manufacturer: 'Nintendo', model: 'RVL-WBC-01', recordingMethod: 'auto_recorded' };
  }
  if (source === 'renpho_morphoscan_nova') {
    return { manufacturer: 'Renpho', model: 'MorphoScan Nova', recordingMethod: 'auto_recorded' };
  }
  return { manufacturer: 'OpenFit', model: 'Manual Weight Entry', recordingMethod: 'manual_entry' };
}

// [L1 Advanced] WHY: Dual-mode persistence prevents simulated test runs from polluting real Android Health Connect records.
// [L2 Intermediate] Validates weight bounds and simulation policy, constructs an ISO-stamped WeightRecord, and routes to Android bridge or local queue.
// [L3 Basic] This function prepares a weight measurement for Android Health Connect. First it checks that the weight
// is realistic (10 to 300 kg) and refuses simulated weights unless the user explicitly allowed test records.
// If the app is running inside the Android host app, it writes the weight directly; otherwise it saves it in the browser queue.
// [EDGE CASE] Non-finite numbers or weights outside 10-300 kg return early without touching localStorage or the Android bridge.
// [OS SPECIFIC] Android Health Connect requires both UTC instant time and the local ZoneOffset string (e.g. -08:00).
export function syncWeightToHealthConnect(params: {
  weightKg: number;
  source: HealthConnectDeviceSource;
  isSimulated: boolean;
  overrideAllowSimulated?: boolean;
}): WeightSyncOutcome {
  const { weightKg, source, isSimulated, overrideAllowSimulated } = params;

  if (!Number.isFinite(weightKg) || weightKg < 10 || weightKg > 300) {
    return {
      ok: false,
      blockedReason: 'invalid_weight',
      message: 'Weight must be between 10.0 kg and 300.0 kg before syncing to Health Connect.',
    };
  }

  const settings = loadHealthConnectSettings();
  if (isSimulated && !settings.allowSimulatedTestSync && !overrideAllowSimulated) {
    return {
      ok: false,
      blockedReason: 'simulated_disabled',
      message:
        'Simulated readings are blocked from Health Connect sync by default. Pair a live device, log a manual weight, or enable "Allow simulated test records" in Device Hub.',
    };
  }

  const now = new Date();
  const roundedKg = Math.round(weightKg * 100) / 100;
  const roundedLbs = Math.round(roundedKg * 2.20462 * 10) / 10;
  const deviceMeta = getDeviceMetadata(source);
  const randomSuffix = Math.random().toString(36).slice(2, 8);

  const record: HealthConnectWeightRecord = {
    clientRecordId: `openfit-weight-${now.getTime()}-${randomSuffix}`,
    clientRecordVersion: 1,
    time: now.toISOString(),
    zoneOffset: getLocalZoneOffset(now),
    weightKg: roundedKg,
    weightLbs: roundedLbs,
    source,
    manufacturer: deviceMeta.manufacturer,
    model: deviceMeta.model,
    recordingMethod: deviceMeta.recordingMethod,
    isSimulated,
    status: 'queued',
  };

  const env = getHealthConnectEnvironment();

  if (env.mode === 'android_bridge' && window.OpenFitAndroidBridge?.insertWeightRecord) {
    if (!env.healthConnectAvailable) {
      return {
        ok: false,
        blockedReason: 'bridge_error',
        message: 'Health Connect is not installed or available on this Android device.',
      };
    }

    if (!env.hasWritePermission) {
      const perm = requestAndroidHealthConnectPermission();
      if (!perm.granted) {
        return {
          ok: false,
          blockedReason: 'permission_denied',
          message: 'Grant android.permission.health.WRITE_WEIGHT in Health Connect to sync weight.',
        };
      }
    }

    try {
      const rawRes = window.OpenFitAndroidBridge.insertWeightRecord(JSON.stringify(record));
      const parsed = JSON.parse(rawRes || '{}');
      if (parsed.success) {
        record.status = 'synced_bridge';
        record.healthConnectRecordId = parsed.recordId || undefined;
        record.syncedAt = new Date().toISOString();

        const queue = loadHealthConnectQueue();
        persistHealthConnectQueue([record, ...queue]);

        return {
          ok: true,
          message: `Synced ${roundedKg.toFixed(1)} kg to Android Health Connect.`,
          record,
        };
      }

      return {
        ok: false,
        blockedReason: 'bridge_error',
        message: parsed.error || 'Android Health Connect rejected the WeightRecord insert.',
      };
    } catch (err: any) {
      return {
        ok: false,
        blockedReason: 'bridge_error',
        message: err?.message || 'Error communicating with Android Health Connect bridge.',
      };
    }
  }

  const queue = loadHealthConnectQueue();
  persistHealthConnectQueue([record, ...queue]);

  return {
    ok: true,
    message: isSimulated
      ? `Queued ${roundedKg.toFixed(1)} kg (Simulated test record) for Health Connect export.`
      : `Queued ${roundedKg.toFixed(1)} kg (${deviceMeta.manufacturer} ${deviceMeta.model}) for Health Connect export.`,
    record,
  };
}

export function flushQueuedWeightsToAndroidBridge(): {
  syncedCount: number;
  failedCount: number;
  message: string;
} {
  const env = getHealthConnectEnvironment();
  if (env.mode !== 'android_bridge' || !window.OpenFitAndroidBridge?.insertWeightRecord) {
    return {
      syncedCount: 0,
      failedCount: 0,
      message:
        'No Android Health Connect bridge detected in this browser. Export the queue as JSON or CSV for Android import.',
    };
  }

  const queue = loadHealthConnectQueue();
  let syncedCount = 0;
  let failedCount = 0;

  const updated = queue.map((record) => {
    if (record.status === 'synced_bridge') return record;
    try {
      const rawRes = window.OpenFitAndroidBridge!.insertWeightRecord!(JSON.stringify(record));
      const parsed = JSON.parse(rawRes || '{}');
      if (parsed.success) {
        syncedCount += 1;
        return {
          ...record,
          status: 'synced_bridge' as const,
          healthConnectRecordId: parsed.recordId || undefined,
          syncedAt: new Date().toISOString(),
        };
      }
      failedCount += 1;
      return record;
    } catch {
      failedCount += 1;
      return record;
    }
  });

  persistHealthConnectQueue(updated);
  return {
    syncedCount,
    failedCount,
    message: `Synced ${syncedCount} WeightRecord(s) to Health Connect${failedCount > 0 ? ` (${failedCount} failed)` : ''}.`,
  };
}

export function removeQueuedWeightRecord(clientRecordId: string) {
  const queue = loadHealthConnectQueue().filter((r) => r.clientRecordId !== clientRecordId);
  persistHealthConnectQueue(queue);
}

export function clearHealthConnectQueue() {
  persistHealthConnectQueue([]);
}

export function exportHealthConnectQueueJson(): { count: number; message: string } {
  const queue = loadHealthConnectQueue();
  if (queue.length === 0) {
    return { count: 0, message: 'No queued weight records to export.' };
  }

  const payload = buildHealthConnectJsonPayload(queue);
  triggerFileDownload(
    JSON.stringify(payload, null, 2),
    `openfit-health-connect-weights-${new Date().toISOString().slice(0, 10)}.json`,
    'application/json'
  );

  const marked = queue.map((r) =>
    r.status === 'queued' ? { ...r, status: 'exported' as const } : r
  );
  persistHealthConnectQueue(marked);

  return {
    count: queue.length,
    message: `Exported ${queue.length} WeightRecord(s) as Health Connect JSON.`,
  };
}

export function exportHealthConnectQueueCsv(): { count: number; message: string } {
  const queue = loadHealthConnectQueue();
  if (queue.length === 0) {
    return { count: 0, message: 'No queued weight records to export.' };
  }

  const csv = buildHealthConnectCsvContent(queue);
  triggerFileDownload(
    csv,
    `openfit-health-connect-weights-${new Date().toISOString().slice(0, 10)}.csv`,
    'text/csv;charset=utf-8'
  );

  const marked = queue.map((r) =>
    r.status === 'queued' ? { ...r, status: 'exported' as const } : r
  );
  persistHealthConnectQueue(marked);

  return {
    count: queue.length,
    message: `Exported ${queue.length} WeightRecord(s) as CSV.`,
  };
}
