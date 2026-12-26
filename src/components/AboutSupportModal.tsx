/*
 * Module: AboutSupportModal.tsx | Role: Tier 2 About attribution, Support diagnostics/mailto composer, and Universal Backup UI.
 * Constraints: Zero PII defaults; enforces 5,000-char support limit; never uses window.open or window.alert.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Info,
  LifeBuoy,
  Mail,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { STUDIO_CONFIG } from '../config/studio';
import { getHealthConnectEnvironment, loadHealthConnectQueue } from '../lib/healthConnectSync';
import {
  BackupImportResult,
  downloadUniversalBackupJson,
  importUniversalBackupJson,
  loadPreservedFutureData,
} from '../lib/universalBackup';

interface AboutSupportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AboutSupportModal: React.FC<AboutSupportModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'about' | 'support' | 'backup'>('about');
  const [supportMessage, setSupportMessage] = useState('');
  const [copiedDiagnostics, setCopiedDiagnostics] = useState(false);
  const [backupStatus, setBackupStatus] = useState<BackupImportResult | null>(null);
  const [exportNote, setExportNote] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const diagnosticsSnapshot = useMemo(() => {
    if (!isOpen || typeof navigator === 'undefined') return '';
    const hcEnv = getHealthConnectEnvironment();
    const queueCount = loadHealthConnectQueue().length;
    const preservedKeys = Object.keys(loadPreservedFutureData()).length;
    return [
      `App: ${STUDIO_CONFIG.appName} v${STUDIO_CONFIG.appVersion} (${STUDIO_CONFIG.projectTier})`,
      `Studio: ${STUDIO_CONFIG.studioName}`,
      `WebHID: ${'hid' in navigator ? 'Supported' : 'Unavailable'}`,
      `Web Bluetooth: ${'bluetooth' in navigator ? 'Supported' : 'Unavailable'}`,
      `Health Connect Mode: ${hcEnv.mode} (Bridge=${hcEnv.bridgeDetected}, Perm=${hcEnv.hasWritePermission})`,
      `Queued WeightRecords: ${queueCount}`,
      `Preserved Future Keys: ${preservedKeys}`,
      `User Agent: ${navigator.userAgent}`,
    ].join('\n');
  }, [isOpen, backupStatus, exportNote]);

  if (!isOpen) return null;

  const mailtoHref = `mailto:${STUDIO_CONFIG.supportEmail}?subject=${encodeURIComponent(
    `${STUDIO_CONFIG.appName} v${STUDIO_CONFIG.appVersion} Support Request`
  )}&body=${encodeURIComponent(
    `${supportMessage.trim() || '[Describe your issue or hardware setup here]'}\n\n--- Diagnostics ---\n${diagnosticsSnapshot}`
  )}`;

  const handleCopyDiagnostics = async () => {
    try {
      await navigator.clipboard.writeText(diagnosticsSnapshot);
      setCopiedDiagnostics(true);
      setTimeout(() => setCopiedDiagnostics(false), 2000);
    } catch {
      // Clipboard write unavailable in restricted context
    }
  };

  const handleExportBackup = () => {
    const payload = downloadUniversalBackupJson();
    const preservedCount = payload._preserved_future_data
      ? Object.keys(payload._preserved_future_data).length
      : 0;
    setExportNote(
      `Exported universal backup JSON (${payload.healthConnectQueue.length} weight record(s), ${preservedCount} preserved key(s)).`
    );
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = importUniversalBackupJson(text);
      setBackupStatus(result);
    } catch {
      setBackupStatus({
        ok: false,
        message: 'Could not read the selected file.',
        importedRecordCount: 0,
        purgedRecordCount: 0,
        preservedFieldCount: 0,
        isNewerSchemaDowngrade: false,
      });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="openfit-modal-title"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2
              id="openfit-modal-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              {STUDIO_CONFIG.appName} · Studio Info, Support & Backup
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {STUDIO_CONFIG.studioName} · v{STUDIO_CONFIG.appVersion} ({STUDIO_CONFIG.projectTier})
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 px-6 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
          <button
            onClick={() => setActiveTab('about')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'about'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Info className="h-3.5 w-3.5" />
            <span>About</span>
          </button>
          <button
            onClick={() => setActiveTab('support')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'support'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <LifeBuoy className="h-3.5 w-3.5" />
            <span>Support & Diagnostics</span>
          </button>
          <button
            onClick={() => setActiveTab('backup')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'backup'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Universal Backup</span>
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-xs">
          {activeTab === 'about' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {STUDIO_CONFIG.appName} — {STUDIO_CONFIG.appSubtitle}
                  </span>
                  <span className="font-mono-numbers text-slate-500 dark:text-slate-400">
                    v{STUDIO_CONFIG.appVersion}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  Published under <strong>{STUDIO_CONFIG.studioName}</strong>. OpenFit is an open hardware
                  companion and Linux/Android porting architecture for balance boards, BLE heart rate straps,
                  and smart BIA scales with honest 50Hz simulation and Android Health Connect WeightRecord staging.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  Trademark & Non-Affiliation Notice
                </h3>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  Nintendo, Wii, Wii Fit, Wii Balance Board, EA Sports Active, Amazfit, Zepp OS, Renpho,
                  MorphoScan, and Android Health Connect are trademarks of their respective owners. OpenFit is
                  an independent technical architecture and is not affiliated with or endorsed by any hardware manufacturer.
                  Full trademark details are documented in <code className="font-mono">TRADEMARKS.md</code>.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'support' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    Prefilled Environment Diagnostics
                  </span>
                  <button
                    onClick={handleCopyDiagnostics}
                    className="flex items-center gap-1.5 text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                  >
                    {copiedDiagnostics ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedDiagnostics ? 'Copied' : 'Copy Diagnostics'}</span>
                  </button>
                </div>
                <pre className="p-3 rounded-xl bg-slate-950 text-slate-300 font-mono text-[11px] overflow-x-auto leading-relaxed">
                  {diagnosticsSnapshot}
                </pre>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="support-message-input"
                    className="font-semibold text-slate-900 dark:text-white"
                  >
                    Describe Your Issue or Hardware Observation
                  </label>
                  <span className="font-mono-numbers text-slate-400">
                    {supportMessage.length} / {STUDIO_CONFIG.maxSupportMessageChars}
                  </span>
                </div>
                <textarea
                  id="support-message-input"
                  rows={4}
                  maxLength={STUDIO_CONFIG.maxSupportMessageChars}
                  value={supportMessage}
                  onChange={(e) => setSupportMessage(e.target.value)}
                  placeholder="Include your Linux kernel / Android version, pairing behavior, or Health Connect sync notes..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs text-slate-900 dark:text-white focus:outline-hidden focus:border-cyan-500"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                <span className="text-slate-500 dark:text-slate-400">
                  Target mailbox: <code className="font-mono">{STUDIO_CONFIG.supportEmail}</code>
                </span>
                <a
                  href={mailtoHref}
                  className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>Open Email Support Draft</span>
                </a>
              </div>
            </div>
          )}

          {activeTab === 'backup' && (
            <div className="space-y-4">
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                Export or restore your OpenFit Body Test profile, Health Connect preferences, and queued{' '}
                <code className="font-mono">WeightRecord</code> entries as a versioned JSON snapshot.
                Unrecognized fields from newer app versions are automatically preserved in{' '}
                <code className="font-mono">_preserved_future_data</code>.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={handleExportBackup}
                  className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export Universal Backup JSON</span>
                </button>

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Import Backup JSON</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportFile}
                  className="hidden"
                />
              </div>

              {exportNote && (
                <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300">
                  {exportNote}
                </div>
              )}

              {backupStatus && (
                <div
                  className={`p-3.5 rounded-xl border space-y-1.5 ${
                    backupStatus.ok
                      ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                      : 'border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300'
                  }`}
                >
                  <div className="font-semibold">{backupStatus.message}</div>
                  {backupStatus.isNewerSchemaDowngrade && (
                    <div className="flex items-start gap-2 text-amber-700 dark:text-amber-300 pt-1">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>
                        Downgrade notice: This backup originated from a newer OpenFit schema.{' '}
                        {backupStatus.preservedFieldCount} unrecognized key(s) are safely retained for future re-export.
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
