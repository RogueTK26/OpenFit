export interface StrainGaugeReadings {
  topRight: number;
  bottomRight: number;
  topLeft: number;
  bottomLeft: number;
}

export interface CalibrationSensorPoints {
  c0: number; // Raw value at 0 kg
  c17: number; // Raw value at 17 kg
  c34: number; // Raw value at 34 kg
}

export interface BoardCalibrationData {
  topLeft: CalibrationSensorPoints;
  topRight: CalibrationSensorPoints;
  bottomLeft: CalibrationSensorPoints;
  bottomRight: CalibrationSensorPoints;
}

export interface BalanceBoardTelemetry {
  raw: StrainGaugeReadings;
  massKg: StrainGaugeReadings;
  massLbs: StrainGaugeReadings;
  totalWeightKg: number;
  totalWeightLbs: number;
  copX: number; // mm from center (-216.5 to +216.5)
  copY: number; // mm from center (-119.0 to +119.0)
  normX: number; // Normalized -1.0 to +1.0
  normY: number; // Normalized -1.0 to +1.0
  leftWeightKg: number;
  rightWeightKg: number;
  frontWeightKg: number;
  backWeightKg: number;
  leftPercent: number;
  rightPercent: number;
  batteryLevel: number;
  isConnected: boolean;
  isSimulated: boolean;
  deviceName: string;
}

export interface AmazfitTelemetry {
  heartRateBpm: number;
  cadenceRpm: number;
  stepCount: number;
  stressScore: number;
  vo2Max: number;
  batteryLevel: number;
  isConnected: boolean;
  isSimulated: boolean;
  deviceName: string;
}

export interface RenphoScaleTelemetry {
  weightKg: number;
  bodyFatPercent: number;
  muscleMassKg: number;
  skeletalMusclePercent: number;
  waterPercent: number;
  visceralFatRating: number;
  boneMassKg: number;
  bmrKcal: number;
  metabolicAge: number;
  dualImpedance50kHz: number;
  dualImpedance250kHz: number;
  isConnected: boolean;
  isSimulated: boolean;
  deviceName: string;
}

export interface EASportsActiveTelemetry {
  accelX: number;
  accelY: number;
  accelZ: number;
  squatDepthPercent: number;
  repCount: number;
  tempoRhythm: string;
  isConnected: boolean;
  isSimulated: boolean;
  deviceName: string;
}

export type BodyTestStage = 'intro' | 'weighing' | 'balance_check' | 'sway_test' | 'calculating' | 'results';

export interface SwayPoint {
  x: number; // mm
  y: number; // mm
  timestamp: number;
}

export interface BodyTestResult {
  date: string;
  chronologicalAge: number;
  wiiFitAge: number;
  weightKg: number;
  bmi: number;
  bmiCategory: 'Underweight' | 'Normal' | 'Overweight' | 'Obese';
  leftBalancePercent: number;
  rightBalancePercent: number;
  balanceScore: number; // 0-100
  swayAreaMm2: number;
  swayVelocityMmPerSec: number;
  postureAssessment: string;
  isSimulated: boolean;
}

export type HealthConnectDeviceSource =
  | 'wii_balance_board'
  | 'renpho_morphoscan_nova'
  | 'manual_entry';

export type HealthConnectSyncStatus = 'queued' | 'exported' | 'synced_bridge';

export interface HealthConnectWeightRecord {
  clientRecordId: string;
  clientRecordVersion: number;
  time: string; // ISO-8601 UTC timestamp
  zoneOffset: string; // e.g. "-08:00"
  weightKg: number;
  weightLbs: number;
  source: HealthConnectDeviceSource;
  manufacturer: string;
  model: string;
  recordingMethod: 'auto_recorded' | 'manual_entry';
  isSimulated: boolean;
  status: HealthConnectSyncStatus;
  healthConnectRecordId?: string;
  syncedAt?: string;
}

export interface HealthConnectSettings {
  autoSyncAfterBodyTest: boolean;
  preferredSource: 'wii_balance_board' | 'renpho_morphoscan_nova';
  allowSimulatedTestSync: boolean;
}

