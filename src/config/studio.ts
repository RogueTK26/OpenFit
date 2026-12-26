/*
 * Module: studio.ts | Role: Centralized studio branding and project metadata constants.
 * Constraints: Zero PII or hardcoded personal contact details; single source of truth for UI and exports.
 */

export const STUDIO_CONFIG = {
  studioName: 'Rogue TK Systems™',
  appName: 'OpenFit',
  appSubtitle: 'Modern Wii Fit & Multi-Sensor Companion',
  appVersion: '0.1.0',
  projectTier: 'TIER_2_STANDARD',
  supportEmail: 'support@roguetksystems.example',
  repositoryUrl: 'https://github.com/roguetksystems/openfit',
  maxSupportMessageChars: 5000,
  backupSchemaVersion: 1,
} as const;
