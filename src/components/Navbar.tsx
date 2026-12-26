import React from 'react';
import { Activity, Info, Moon, Sun } from 'lucide-react';

interface NavbarProps {
  activeTab: 'test' | 'minigames' | 'devices' | 'roadmap' | 'protocol';
  setActiveTab: (tab: 'test' | 'minigames' | 'devices' | 'roadmap' | 'protocol') => void;
  isDark: boolean;
  toggleTheme: () => void;
  onOpenSupport: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  isDark,
  toggleTheme,
  onOpenSupport,
}) => {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90 transition-colors">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single text wordmark with subtle brand icon */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500 text-white shadow-sm shadow-cyan-500/20">
            <Activity className="h-5 w-5" />
          </div>
          <span className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            OpenFit
          </span>
        </div>

        {/* Zone 2: 4-5 single-line clean navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          <button
            onClick={() => setActiveTab('test')}
            className={`whitespace-nowrap transition-colors py-1 cursor-pointer ${
              activeTab === 'test'
                ? 'text-cyan-600 font-semibold border-b-2 border-cyan-500 dark:text-cyan-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Daily Body Test
          </button>
          <button
            onClick={() => setActiveTab('minigames')}
            className={`whitespace-nowrap transition-colors py-1 cursor-pointer ${
              activeTab === 'minigames'
                ? 'text-cyan-600 font-semibold border-b-2 border-cyan-500 dark:text-cyan-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Balance Minigames
          </button>
          <button
            onClick={() => setActiveTab('devices')}
            className={`whitespace-nowrap transition-colors py-1 cursor-pointer ${
              activeTab === 'devices'
                ? 'text-cyan-600 font-semibold border-b-2 border-cyan-500 dark:text-cyan-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Device Hub
          </button>
          <button
            onClick={() => setActiveTab('roadmap')}
            className={`whitespace-nowrap transition-colors py-1 cursor-pointer ${
              activeTab === 'roadmap'
                ? 'text-cyan-600 font-semibold border-b-2 border-cyan-500 dark:text-cyan-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Native Roadmap
          </button>
          <button
            onClick={() => setActiveTab('protocol')}
            className={`whitespace-nowrap transition-colors py-1 cursor-pointer ${
              activeTab === 'protocol'
                ? 'text-cyan-600 font-semibold border-b-2 border-cyan-500 dark:text-cyan-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Protocol Lab
          </button>
        </nav>

        {/* Zone 3: Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onOpenSupport}
            className="flex h-9 items-center gap-1.5 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Info className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Support & Backup</span>
          </button>
          <button
            onClick={toggleTheme}
            aria-label="Toggle visual theme"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 transition-colors cursor-pointer shrink-0"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation row */}
      <div className="flex md:hidden border-t border-slate-200 dark:border-slate-800 px-4 py-2 gap-3 overflow-x-auto text-xs font-medium">
        <button
          onClick={() => setActiveTab('test')}
          className={`px-2.5 py-1 rounded whitespace-nowrap ${
            activeTab === 'test' ? 'bg-cyan-500 text-white' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Body Test
        </button>
        <button
          onClick={() => setActiveTab('minigames')}
          className={`px-2.5 py-1 rounded whitespace-nowrap ${
            activeTab === 'minigames' ? 'bg-cyan-500 text-white' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Minigames
        </button>
        <button
          onClick={() => setActiveTab('devices')}
          className={`px-2.5 py-1 rounded whitespace-nowrap ${
            activeTab === 'devices' ? 'bg-cyan-500 text-white' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Devices
        </button>
        <button
          onClick={() => setActiveTab('roadmap')}
          className={`px-2.5 py-1 rounded whitespace-nowrap ${
            activeTab === 'roadmap' ? 'bg-cyan-500 text-white' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Roadmap
        </button>
        <button
          onClick={() => setActiveTab('protocol')}
          className={`px-2.5 py-1 rounded whitespace-nowrap ${
            activeTab === 'protocol' ? 'bg-cyan-500 text-white' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Protocol Lab
        </button>
      </div>
    </header>
  );
};
