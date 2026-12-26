/*
 * Module: bun-test.d.ts | Role: Type declarations for bun:test so tsc --noEmit validates unit test files.
 * Constraints: Matches Bun's built-in test runner assertions used in src/lib/__tests__.
 */

declare module 'bun:test' {
  export function describe(name: string, fn: () => void): void;
  export function it(name: string, fn: () => void | Promise<void>): void;
  export function test(name: string, fn: () => void | Promise<void>): void;
  export function beforeEach(fn: () => void | Promise<void>): void;
  export function afterEach(fn: () => void | Promise<void>): void;

  export interface Matchers<T> {
    toBe(expected: T): void;
    toEqual(expected: unknown): void;
    toBeCloseTo(expected: number, precision?: number): void;
    toBeGreaterThan(expected: number): void;
    toBeGreaterThanOrEqual(expected: number): void;
    toBeLessThanOrEqual(expected: number): void;
    toBeDefined(): void;
    toBeUndefined(): void;
    toContain(expected: string): void;
  }

  export function expect<T>(actual: T): Matchers<T>;
}
