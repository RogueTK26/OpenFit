/*
 * Module: healthConnectExport.ts | Role: Boundary validation and JSON/CSV export for Health Connect WeightRecords.
 * Constraints: Browser-only download trigger guarded against SSR; strict runtime validation with zero PII.
 */

import {
  HealthConnectDeviceSource,
  HealthConnectSyncStatus,
  HealthConnectWeightRecord,
} from '../types/fitness';

const VALID_SOURCES: ReadonlySet<HealthConnectDeviceSource> = new Set([
  'wii_balance_board',
  'renpho_morphoscan_nova',
  'manual_entry',
]);

const VALID_RECORDING_METHODS: ReadonlySet<'auto_recorded' | 'manual_entry'> = new Set([
  'auto_recorded',
  'manual_entry',
]);

const VALID_STATUSES: ReadonlySet<HealthConnectSyncStatus> = new Set([
  'queued',
  'exported',
  'synced_bridge',
]);

const ZONE_OFFSET_REGEX = /^[+-]\d{2}:\d{2}$/;

// [L1 Advanced] WHY: Untrusted localStorage or imported JSON payloads must be validated field-by-field before UI formatting.
// [L2 Intermediate] Runtime type guard verifying every required WeightRecord property, enum value, and numeric bound.
// [L3 Basic] This function checks whether a saved weight record has valid numbers, dates, and text fields.
// If any required piece is missing or corrupted (for example, weightKg is NaN or out of the 10-300 kg range),
// it returns false so the app can safely discard the broken record instead of crashing while displaying it.
// [EDGE CASE] Rejects non-finite numbers and malformed timezone offsets such as empty strings or invalid dates.
export function isValidHealthConnectWeightRecord(
  candidate: unknown
): candidate is HealthConnectWeightRecord {
  if (!candidate || typeof candidate !== 'object') return false;
  const r = candidate as Record<string, unknown>;

  if (typeof r.clientRecordId !== 'string' || r.clientRecordId.trim().length === 0) return false;
  if (typeof r.clientRecordVersion !== 'number' || !Number.isInteger(r.clientRecordVersion) || r.clientRecordVersion < 1) {
    return false;
  }
  if (typeof r.time !== 'string' || Number.isNaN(Date.parse(r.time))) return false;
  if (typeof r.zoneOffset !== 'string' || !ZONE_OFFSET_REGEX.test(r.zoneOffset)) return false;
  if (typeof r.weightKg !== 'number' || !Number.isFinite(r.weightKg) || r.weightKg < 10 || r.weightKg > 300) {
    return false;
  }
  if (typeof r.weightLbs !== 'number' || !Number.isFinite(r.weightLbs) || r.weightLbs <= 0) {
    return false;
  }
  if (typeof r.source !== 'string' || !VALID_SOURCES.has(r.source as HealthConnectDeviceSource)) {
    return false;
  }
  if (typeof r.manufacturer !== 'string' || r.manufacturer.trim().length === 0) return false;
  if (typeof r.model !== 'string' || r.model.trim().length === 0) return false;
  if (
    typeof r.recordingMethod !== 'string' ||
    !VALID_RECORDING_METHODS.has(r.recordingMethod as 'auto_recorded' | 'manual_entry')
  ) {
    return false;
  }
  if (typeof r.isSimulated !== 'boolean') return false;
  if (typeof r.status !== 'string' || !VALID_STATUSES.has(r.status as HealthConnectSyncStatus)) {
    return false;
  }

  return true;
}

export function buildHealthConnectJsonPayload(queue: HealthConnectWeightRecord[]) {
  return {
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
}

export function buildHealthConnectCsvContent(queue: HealthConnectWeightRecord[]): string {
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

  return [header, ...rows].join('\n');
}

export function triggerFileDownload(content: string, filename: string, mimeType: string) {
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
