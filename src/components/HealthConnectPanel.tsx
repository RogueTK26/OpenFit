/*
 * Module: HealthConnectPanel.tsx | Role: Manages Health Connect WeightRecord settings, manual entry, bridge flush, and exports.
 * Constraints: Subscribes to healthConnectSync store so queue/settings updates reflect immediately across tabs and imports.
 */

import React, { useEffect, useState } from 'react';
import {
  Download,
  Plus,
  Smartphone,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  clearHealthConnectQueue,
  exportHealthConnectQueueCsv,
  exportHealthConnectQueueJson,
  flushQueuedWeightsToAndroidBridge,
  getHealthConnectEnvironment,
  loadHealthConnectQueue,
  loadHealthConnectSettings,
  removeQueuedWeightRecord,
  requestAndroidHealthConnectPermission,
  saveHealthConnectSettings,
  subscribeHealthConnectChanges,
  syncWeightToHealthConnect,
} from '../lib/healthConnectSync';
import {
  BalanceBoardTelemetry,
  HealthConnectSettings,
  HealthConnectWeightRecord,
  RenphoScaleTelemetry,
} from '../types/fitness';

interface HealthConnectPanelProps {
  balanceData: BalanceBoardTelemetry;
  renphoData: RenphoScaleTelemetry;
}

export const HealthConnectPanel: React.FC<HealthConnectPanelProps> = ({
  balanceData,
  renphoData,
}) => {
  const [hcEnv, setHcEnv] = useState(() => getHealthConnectEnvironment());
  const [hcSettings, setHcSettings] = useState<HealthConnectSettings>(() =>
    loadHealthConnectSettings()
  );
  const [hcQueue, setHcQueue] = useState<HealthConnectWeightRecord[]>(() =>
    loadHealthConnectQueue()
  );
  const [hcStatus, setHcStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [manualWeightInput, setManualWeightInput] = useState<string>('');

  useEffect(() => {
    const syncState = () => {
      setHcEnv(getHealthConnectEnvironment());
      setHcSettings(loadHealthConnectSettings());
      setHcQueue(loadHealthConnectQueue());
    };
    return subscribeHealthConnectChanges(syncState);
  }, []);

  const updateHcSettings = (patch: Partial<HealthConnectSettings>) => {
    const next = saveHealthConnectSettings({ ...hcSettings, ...patch });
    setHcSettings(next);
  };

  const handleSyncCurrentWeight = () => {
    const useRenpho = hcSettings.preferredSource === 'renpho_morphoscan_nova';
    const weightKg = useRenpho ? renphoData.weightKg : balanceData.totalWeightKg;
    const isSimulated = useRenpho ? renphoData.isSimulated : balanceData.isSimulated;

    const outcome = syncWeightToHealthConnect({
      weightKg,
      source: hcSettings.preferredSource,
      isSimulated,
    });
    setHcStatus({ ok: outcome.ok, text: outcome.message });
  };

  const handleLogManualWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedKg = parseFloat(manualWeightInput);
    const outcome = syncWeightToHealthConnect({
      weightKg: parsedKg,
      source: 'manual_entry',
      isSimulated: false,
    });
    setHcStatus({ ok: outcome.ok, text: outcome.message });
    if (outcome.ok) {
      setManualWeightInput('');
    }
  };

  const handleExportJson = () => {
    const res = exportHealthConnectQueueJson();
    setHcStatus({ ok: res.count > 0, text: res.message });
  };

  const handleExportCsv = () => {
    const res = exportHealthConnectQueueCsv();
    setHcStatus({ ok: res.count > 0, text: res.message });
  };

  const handleRequestBridgePermission = () => {
    const res = requestAndroidHealthConnectPermission();
    setHcStatus({ ok: res.granted, text: res.message });
  };

  const handleFlushBridge = () => {
    const res = flushQueuedWeightsToAndroidBridge();
    setHcStatus({ ok: res.syncedCount > 0, text: res.message });
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 shrink-0">
            <UploadCloud className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Health Connect Weight Sync
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {hcEnv.mode === 'android_bridge'
                ? 'Android Health Connect bridge detected. WeightRecord writes go directly to androidx.health.connect.'
                : 'Running in Web Companion mode. Standard browsers cannot write directly to Android Health Connect—stage WeightRecord payloads locally for Android bridge flush or JSON/CSV import.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
          <span className="text-slate-500 dark:text-slate-400">
            {hcEnv.mode === 'android_bridge'
              ? hcEnv.hasWritePermission
                ? 'Android Bridge · WRITE_WEIGHT Granted'
                : 'Android Bridge · Permission Required'
              : 'Web Companion · Local Queue Ready'}
          </span>
          {hcEnv.mode === 'android_bridge' && !hcEnv.hasWritePermission && (
            <button
              onClick={handleRequestBridgePermission}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              Grant WRITE_WEIGHT
            </button>
          )}
          {hcEnv.mode === 'android_bridge' && hcQueue.some((r) => r.status !== 'synced_bridge') && (
            <button
              onClick={handleFlushBridge}
              className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              Flush Queue to Android
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Preferred Scale Source
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Sets Health Connect Device(TYPE_SCALE) manufacturer and model metadata
              </div>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
              <button
                onClick={() => updateHcSettings({ preferredSource: 'wii_balance_board' })}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  hcSettings.preferredSource === 'wii_balance_board'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Wii Board
              </button>
              <button
                onClick={() => updateHcSettings({ preferredSource: 'renpho_morphoscan_nova' })}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  hcSettings.preferredSource === 'renpho_morphoscan_nova'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Renpho Scale
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Auto-Sync After Daily Body Test
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Automatically writes or queues a WeightRecord when the Body Test completes
              </div>
            </div>
            <button
              onClick={() =>
                updateHcSettings({ autoSyncAfterBodyTest: !hcSettings.autoSyncAfterBodyTest })
              }
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                hcSettings.autoSyncAfterBodyTest
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {hcSettings.autoSyncAfterBodyTest ? 'Enabled' : 'Disabled'}
            </button>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Allow Simulated Test Records
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Off by default so simulated weights never pollute real Health Connect history
              </div>
            </div>
            <button
              onClick={() =>
                updateHcSettings({ allowSimulatedTestSync: !hcSettings.allowSimulatedTestSync })
              }
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                hcSettings.allowSimulatedTestSync
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {hcSettings.allowSimulatedTestSync ? 'Allowed (Test)' : 'Blocked'}
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 space-y-4 lg:pl-6 lg:border-l border-slate-100 dark:border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Capture Active Scale Weight
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-numbers mt-0.5">
                {hcSettings.preferredSource === 'renpho_morphoscan_nova'
                  ? `${renphoData.weightKg.toFixed(1)} kg · Renpho (${renphoData.isSimulated ? 'Simulated' : 'Live BLE'})`
                  : `${balanceData.totalWeightKg.toFixed(1)} kg · Wii Board (${balanceData.isSimulated ? 'Simulated' : 'Live WebHID'})`}
              </div>
            </div>
            <button
              onClick={handleSyncCurrentWeight}
              className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              <span>
                {hcEnv.mode === 'android_bridge' ? 'Sync Weight Now' : 'Queue WeightRecord'}
              </span>
            </button>
          </div>

          <form
            onSubmit={handleLogManualWeight}
            className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2"
          >
            <label
              htmlFor="manual-hc-weight"
              className="block text-xs font-semibold text-slate-900 dark:text-white"
            >
              Log Real Manual Weight (Metadata.manualEntry)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="manual-hc-weight"
                type="number"
                step="0.1"
                min={10}
                max={300}
                placeholder="e.g. 72.4"
                value={manualWeightInput}
                onChange={(e) => setManualWeightInput(e.target.value)}
                className="flex-1 px-3 py-2 text-xs font-mono-numbers rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-hidden focus:border-cyan-500"
              />
              <span className="text-xs text-slate-400 font-mono-numbers">kg</span>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Log Weight</span>
              </button>
            </div>
          </form>

          {hcStatus && (
            <div
              className={`p-3 rounded-xl text-xs border ${
                hcStatus.ok
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
                  : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300'
              }`}
            >
              {hcStatus.text}
            </div>
          )}
        </div>
      </div>

      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <Smartphone className="h-4 w-4 text-slate-400" />
            <span className="font-semibold text-slate-900 dark:text-white">
              Health Connect WeightRecord Queue
            </span>
            <span className="text-slate-400">·</span>
            <span className="font-mono-numbers text-slate-500 dark:text-slate-400">
              {hcQueue.length} {hcQueue.length === 1 ? 'record' : 'records'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleExportJson}
              disabled={hcQueue.length === 0}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Health Connect JSON</span>
            </button>
            <button
              onClick={handleExportCsv}
              disabled={hcQueue.length === 0}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
            {hcQueue.length > 0 && (
              <button
                onClick={() => {
                  clearHealthConnectQueue();
                  setHcStatus({ ok: true, text: 'Cleared Health Connect sync queue.' });
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer whitespace-nowrap"
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        {hcQueue.length === 0 ? (
          <div className="py-8 px-4 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            No weight records queued yet. Complete a Daily Body Test, log a manual weight above, or capture a live scale reading to stage an Android Health Connect WeightRecord.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3 text-right">Weight</th>
                  <th className="py-2.5 px-3">Device Origin</th>
                  <th className="py-2.5 px-3">Recording Method</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {hcQueue.map((rec) => (
                  <tr
                    key={rec.clientRecordId}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-2.5 px-3 font-mono-numbers text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {new Date(rec.time).toLocaleString()} ({rec.zoneOffset})
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-numbers font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {rec.weightKg.toFixed(1)} kg{' '}
                      <span className="font-normal text-slate-400">
                        ({rec.weightLbs.toFixed(1)} lbs)
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {rec.manufacturer} {rec.model}
                      {rec.isSimulated ? ' · Simulated' : ''}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {rec.recordingMethod === 'auto_recorded' ? 'Auto Recorded' : 'Manual Entry'}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`font-medium ${
                          rec.status === 'synced_bridge'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : rec.status === 'exported'
                            ? 'text-cyan-600 dark:text-cyan-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {rec.status === 'synced_bridge'
                          ? 'Synced to Health Connect'
                          : rec.status === 'exported'
                          ? 'Exported'
                          : 'Queued Locally'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        onClick={() => removeQueuedWeightRecord(rec.clientRecordId)}
                        aria-label={`Remove weight record ${rec.clientRecordId}`}
                        className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
