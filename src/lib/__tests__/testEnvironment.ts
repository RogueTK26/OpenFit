/*
 * Module: testEnvironment.ts | Role: Deterministic in-memory window/localStorage test harness.
 * Constraints: Zero side effects outside active test lifecycle; resets cleanly in teardown.
 */

export interface MockStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
  clear: () => void;
}

export function installMockWindow(): {
  storageMap: Map<string, string>;
  setBridge: (bridge: Record<string, unknown> | undefined) => void;
  restore: () => void;
} {
  const storageMap = new Map<string, string>();
  const storage: MockStorage = {
    getItem: (key: string) => (storageMap.has(key) ? storageMap.get(key)! : null),
    setItem: (key: string, value: string) => {
      storageMap.set(key, String(value));
    },
    removeItem: (key: string) => {
      storageMap.delete(key);
    },
    clear: () => {
      storageMap.clear();
    },
  };

  const mockWin: Record<string, unknown> = {
    localStorage: storage,
  };

  const prevWindow = (globalThis as Record<string, unknown>).window;
  (globalThis as Record<string, unknown>).window = mockWin;

  return {
    storageMap,
    setBridge: (bridge) => {
      mockWin.OpenFitAndroidBridge = bridge;
    },
    restore: () => {
      if (prevWindow === undefined) {
        delete (globalThis as Record<string, unknown>).window;
      } else {
        (globalThis as Record<string, unknown>).window = prevWindow;
      }
    },
  };
}
