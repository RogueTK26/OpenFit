import React from 'react';
import { BalanceBoardTelemetry, AmazfitTelemetry, RenphoScaleTelemetry } from '../types/fitness';
import { DEFAULT_CALIBRATION } from '../lib/balanceBoardMath';
import { hardwareManager } from '../lib/hardwareManager';
import { Terminal, Binary, Cpu, Layers } from 'lucide-react';

interface ProtocolLabProps {
  balanceData: BalanceBoardTelemetry;
  amazfitData: AmazfitTelemetry;
  renphoData: RenphoScaleTelemetry;
}

export const ProtocolLab: React.FC<ProtocolLabProps> = ({
  balanceData,
}) => {
  const rawPacket = hardwareManager.getLatestRawPacket();

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Hardware Protocol & Packet Inspector
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Live byte dissection for Wii Balance Board Report 0x32, EEPROM calibration tables, and BLE GATT payloads
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
          <Binary className="h-4 w-4 text-cyan-500" />
          <span>Polling Rate: 50.0 Hz (20ms interval)</span>
        </div>
      </div>

      {/* Report 0x32 Live Hex Inspector */}
      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-bold font-mono text-white">
              Nintendo RVL-WBC-01: Input Report 0x32 (Extension Payload)
            </h2>
          </div>
          <span
            className={`text-xs font-mono px-2.5 py-0.5 rounded border ${
              balanceData.isSimulated
                ? 'text-cyan-300 bg-cyan-950/60 border-cyan-800'
                : 'text-emerald-400 bg-emerald-950/60 border-emerald-800'
            }`}
          >
            {balanceData.isSimulated ? 'SIMULATED 50HZ' : 'LIVE WEBHID STREAM'}
          </span>
        </div>

        {/* Byte Stream Blocks */}
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-11 gap-2 text-center font-mono">
          {rawPacket.map((byte, idx) => {
            let label = 'Payload';
            let color = 'border-slate-700 bg-slate-900 text-slate-300';

            if (idx === 0) {
              label = 'Report ID';
              color = 'border-cyan-700 bg-cyan-950/80 text-cyan-300';
            } else if (idx === 1 || idx === 2) {
              label = `Btn ${idx}`;
              color = 'border-slate-700 bg-slate-900 text-slate-400';
            } else if (idx === 3 || idx === 4) {
              label = idx === 3 ? 'TR (MSB)' : 'TR (LSB)';
              color = 'border-emerald-700 bg-emerald-950/80 text-emerald-300';
            } else if (idx === 5 || idx === 6) {
              label = idx === 5 ? 'BR (MSB)' : 'BR (LSB)';
              color = 'border-amber-700 bg-amber-950/80 text-amber-300';
            } else if (idx === 7 || idx === 8) {
              label = idx === 7 ? 'TL (MSB)' : 'TL (LSB)';
              color = 'border-purple-700 bg-purple-950/80 text-purple-300';
            } else if (idx === 9 || idx === 10) {
              label = idx === 9 ? 'BL (MSB)' : 'BL (LSB)';
              color = 'border-rose-700 bg-rose-950/80 text-rose-300';
            }

            return (
              <div key={idx} className={`p-2 rounded-lg border ${color} space-y-1`}>
                <span className="text-[10px] text-slate-400 block truncate">{label}</span>
                <span className="text-sm font-bold block">
                  0x{byte.toString(16).padStart(2, '0').toUpperCase()}
                </span>
                <span className="text-[9px] text-slate-500 block">byte [{idx}]</span>
              </div>
            );
          })}
        </div>

        <div className="pt-2 text-xs font-mono text-slate-400 leading-relaxed">
          Decoded 16-bit raw values:{' '}
          <span className="text-purple-300">TL: {balanceData.raw.topLeft}</span> ·{' '}
          <span className="text-emerald-300">TR: {balanceData.raw.topRight}</span> ·{' '}
          <span className="text-rose-300">BL: {balanceData.raw.bottomLeft}</span> ·{' '}
          <span className="text-amber-300">BR: {balanceData.raw.bottomRight}</span>
        </div>
      </div>

      {/* EEPROM Calibration Memory & Piecewise Formula */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* EEPROM Constants */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <Cpu className="h-5 w-5 text-cyan-500" />
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              EEPROM Address 0x0020: Factory Calibration Table
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            The balance board stores 24 bytes in internal EEPROM memory during factory assembly. Each of the 4 strain gauge load cells has individual calibration constants for 0kg, 17kg, and 34kg:
          </p>

          <div className="space-y-2.5 font-mono text-xs">
            {Object.entries(DEFAULT_CALIBRATION).map(([sensor, pts]) => (
              <div
                key={sensor}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex justify-between items-center"
              >
                <span className="font-semibold capitalize text-slate-900 dark:text-white">{sensor}:</span>
                <div className="flex gap-4 text-slate-500 dark:text-slate-400">
                  <span>C0: <strong className="text-slate-800 dark:text-slate-200">{pts.c0}</strong></span>
                  <span>C17: <strong className="text-slate-800 dark:text-slate-200">{pts.c17}</strong></span>
                  <span>C34: <strong className="text-slate-800 dark:text-slate-200">{pts.c34}</strong></span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Piecewise Mathematical Interpolation */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-emerald-500" />
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Piecewise Linear Mass & CoP Formulas
            </h3>
          </div>

          <div className="space-y-3 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            <p>
              Rather than applying a single gain multiplier, Nintendo uses two linear segment spans to correct for non-linear gauge deflection:
            </p>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 font-mono text-[11px] text-slate-800 dark:text-slate-200 space-y-1">
              <div>// If raw &le; C17:</div>
              <div className="text-cyan-600 dark:text-cyan-400 font-bold">Mass = 17.0 * (raw - C0) / (C17 - C0)</div>
              <div className="pt-1">// If raw &gt; C17:</div>
              <div className="text-emerald-600 dark:text-emerald-400 font-bold">Mass = 17.0 + 17.0 * (raw - C17) / (C34 - C17)</div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 font-mono text-[11px] text-slate-800 dark:text-slate-200 space-y-1">
              <div>// Center of Pressure (mm from center, Lx=433, Ly=238):</div>
              <div className="text-purple-600 dark:text-purple-400 font-bold">
                CoP_x = (433 / 2) * ((TR + BR) - (TL + BL)) / TotalWeight
              </div>
              <div className="text-rose-600 dark:text-rose-400 font-bold">
                CoP_y = (238 / 2) * ((TL + TR) - (BL + BR)) / TotalWeight
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
