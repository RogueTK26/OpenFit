import {
  HealthConnectDeviceSource,
  HealthConnectSettings,
  HealthConnectWeightRecord,
} from '../types/fitness';

const QUEUE_STORAGE_KEY = 'openfit_health_connect_weight_queue_v1';
const SETTINGS_STORAGE_KEY = 'openfit_health_connect_settings_v1';

const DEFAULT_SETTINGS: HealthConnectSettings = {
  autoSyncAfterBodyTest: false,
  preferredSource: 'wii_balance_board',
  allowSimulatedTestSync: false,
};

/**
 * Optional native Android WebView / Capacitor bridge contract.
 * Implemented in Kotlin via @JavascriptInterface("OpenFitAndroidBridge")
 * when OpenFit runs inside an Android host with androidx.health.connect.
 */
interface OpenFitAndroidHealthBridge {
  isHealthConnectAvailable?: () => boolean;
  hasWeightWritePermission?: () => boolean;
  requestWeightWritePermission?: () => boolean;
  insertWeightRecord?: (payloadJson: string) => string; // Returns JSON: { success, recordId?, error? }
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

/**
 * Formats the local system timezone offset into ISO-8601 ZoneOffset format (e.g. "-08:00", "+05:30").
 */
export function getLocalZoneOffset(date: Date = new Date()): string {
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const hours = String(Math.floor(abs / 60)).padStart(2, '0');
  const mins = String(abs % 60).padStart(2, '0');
  return `${sign}${hours}:${mins}`;
}

/**
 * Inspects runtime environment honestly. Standard web browsers cannot write directly
 * to Android Health Connect; direct writes require the native Android host bridge.
 */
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
      autoSyncAfterBodyTest: Boolean(parsed.autoSyncAfterBodyTest),
      preferredSource:
        parsed.preferredSource === 'renpho_morphoscan_nova'
          ? 'renpho_morphoscan_nova'
          : 'wii_balance_board',
      allowSimulatedTestSync: Boolean(parsed.allowSimulatedTestSync),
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
    return parsed.filter(
      (item): item is HealthConnectWeightRecord =>
        item &&
        typeof item.clientRecordId === 'string' &&
        typeof item.weightKg === 'number' &&
        Number.isFinite(item.weightKg)
    );
  } catch {
    return [];
  }
}

function persistHealthConnectQueue(records: HealthConnectWeightRecord[]) {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(records.slice(0, 100)));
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
    return {
      manufacturer: 'Nintendo',
      model: 'RVL-WBC-01',
      recordingMethod: 'auto_recorded',
    };
  }
  if (source === 'renpho_morphoscan_nova') {
    return {
      manufacturer: 'Renpho',
      model: 'MorphoScan Nova',
      recordingMethod: 'auto_recorded',
    };
  }
  return {
    manufacturer: 'OpenFit',
    model: 'Manual Weight Entry',
    recordingMethod: 'manual_entry',
  };
}

/**
 * Syncs a weight measurement directly to Android Health Connect when the native Android
 * bridge is present, or queues a schema-compliant WeightRecord locally in browser mode.
 */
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

  // Direct write path when running inside Android WebView / Capacitor host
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

  // Standard web browser path: queue locally for Android companion import / export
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

/**
 * Attempts to flush all locally queued records through the Android bridge when available.
 */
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

/**
 * Builds a structured Android Health Connect WeightRecord export bundle (zero PII).
 */
export function exportHealthConnectQueueJson(): { count: number; message: string } {
  const queue = loadHealthConnectQueue();
  if (queue.length === 0) {
    return { count: 0, message: 'No queued weight records to export.' };
  }

  const payload = {
    schema: 'androidx.health.connect.client.records.WeightRecord',
    schemaVersion: '1.0',
    exportedAt: new Date().toISOString(),
    records: queue.map((r) => ({
      clientRecordId: r.clientRecordId,
      clientRecordVersion: r.clientRecordVersion,
      time: r.time,
      zoneOffset: r.zoneOffset,
      weight: {
        inKilograms: r.weightKg,
        inPounds: r.weightLbs,
      },
      metadata: {
        recordingMethod:
          r.recordingMethod === 'auto_recorded'
            ? 'RECORDING_METHOD_AUTOMATICALLY_RECORDED'
            : 'RECORDING_METHOD_MANUAL_ENTRY',
        device: {
          type: 'TYPE_SCALE',
          manufacturer: r.manufacturer,
          model: r.model,
        },
        simulatedData: r.isSimulated,
      },
    })),
  };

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

  const header = [
    'clientRecordId',
    'time',
    'zoneOffset',
    'weightKg',
    'weightLbs',
    'manufacturer',
    'model',
    'recordingMethod',
    'isSimulated',
    'status',
  ].join(',');

  const rows = queue.map((r) =>
    [
      r.clientRecordId,
      r.time,
      r.zoneOffset,
      r.weightKg.toFixed(2),
      r.weightLbs.toFixed(1),
      r.manufacturer,
      r.model,
      r.recordingMethod,
      String(r.isSimulated),
      r.status,
    ]
      .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
      .join(',')
  );

  triggerFileDownload(
    [header, ...rows].join('\n'),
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

function triggerFileDownload(content: string, filename: string, mimeType: string) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
