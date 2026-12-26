/*
 * Module: Minigames.tsx | Role: Hosts Balance Minigame tabs (Table Tilt and Ski Slalom).
 * Constraints: Delegates animation loops cleanly to game subcomponents so each file stays focused and compact.
 */

import React, { useState } from 'react';
import { AmazfitTelemetry, BalanceBoardTelemetry } from '../types/fitness';
import { SkiSlalomGame } from './games/SkiSlalomGame';
import { TableTiltGame } from './games/TableTiltGame';

interface MinigamesProps {
  balanceData: BalanceBoardTelemetry;
  amazfitData: AmazfitTelemetry;
}

export const Minigames: React.FC<MinigamesProps> = ({ balanceData, amazfitData }) => {
  const [selectedGame, setSelectedGame] = useState<'table_tilt' | 'ski_slalom'>('table_tilt');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Wii Fit Balance Minigames
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time physics engines driven by Balance Board CoP tilt and weight shifting
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            onClick={() => setSelectedGame('table_tilt')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              selectedGame === 'table_tilt'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Table Tilt (Marble)
          </button>
          <button
            onClick={() => setSelectedGame('ski_slalom')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              selectedGame === 'ski_slalom'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Ski Slalom (Downhill)
          </button>
        </div>
      </div>

      {selectedGame === 'table_tilt' ? (
        <TableTiltGame balanceData={balanceData} amazfitData={amazfitData} />
      ) : (
        <SkiSlalomGame balanceData={balanceData} amazfitData={amazfitData} />
      )}
    </div>
  );
};
