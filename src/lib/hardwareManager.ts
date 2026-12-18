import {
  BOARD_LENGTH_MM,
  BOARD_WIDTH_MM,
  DEFAULT_CALIBRATION,
  calculateCornerMasses,
} from './balanceBoardMath';
import {
  AmazfitTelemetry,
  BalanceBoardTelemetry,
  EASportsActiveTelemetry,
  RenphoScaleTelemetry,
  StrainGaugeReadings,
} from '../types/fitness';

export class HardwareManager {
  // HID device for Wii Balance Board
  private hidDevice: any = null;

  // Bluetooth devices
  private hrmDevice: any = null;
  private scaleDevice: any = null;

  // Simulated control variables (user-adjustable via UI)
  public simTargetWeightKg = 68.5;
  public simTargetBalanceX = 0.0; // -1 (full left) to +1 (full right)
  public simTargetBalanceY = 0.0; // -1 (full back) to +1 (full front)
  public simWobbleAmount = 0.04; // Natural involuntary postural tremor
  public simHeartRateTarget = 74; // BPM
  public simExerciseMode = false;

  // Listeners
  private balanceListeners: Array<(telemetry: BalanceBoardTelemetry) => void> = [];
  private amazfitListeners: Array<(telemetry: AmazfitTelemetry) => void> = [];
  private renphoListeners: Array<(telemetry: RenphoScaleTelemetry) => void> = [];
  private eaActiveListeners: Array<(telemetry: EASportsActiveTelemetry) => void> = [];

  // Internal simulation state
  private simTime = 0;
  private simIntervalId: any = null;
  private rawPacketBuffer: number[] = [0x32, 0x00, 0x00, 0x08, 0x22, 0x08, 0x44, 0x07, 0xfa, 0x08, 0x18];

  constructor() {
    this.startSimulationLoop();
  }

  // -------------------------------------------------------------
  // Subscription handlers
  // -------------------------------------------------------------
  public onBalanceUpdate(cb: (t: BalanceBoardTelemetry) => void): () => void {
    this.balanceListeners.push(cb);
    return () => {
      this.balanceListeners = this.balanceListeners.filter((l) => l !== cb);
    };
  }

  public onAmazfitUpdate(cb: (t: AmazfitTelemetry) => void): () => void {
    this.amazfitListeners.push(cb);
    return () => {
      this.amazfitListeners = this.amazfitListeners.filter((l) => l !== cb);
    };
  }

  public onRenphoUpdate(cb: (t: RenphoScaleTelemetry) => void): () => void {
    this.renphoListeners.push(cb);
    return () => {
      this.renphoListeners = this.renphoListeners.filter((l) => l !== cb);
    };
  }

  public onEAActiveUpdate(cb: (t: EASportsActiveTelemetry) => void): () => void {
    this.eaActiveListeners.push(cb);
    return () => {
      this.eaActiveListeners = this.eaActiveListeners.filter((l) => l !== cb);
    };
  }

  public getLatestRawPacket(): number[] {
    return [...this.rawPacketBuffer];
  }

  // -------------------------------------------------------------
  // WebHID: Wii Balance Board
  // -------------------------------------------------------------
  public async connectWiiBalanceBoard(): Promise<{ success: boolean; message: string }> {
    if (typeof navigator === 'undefined' || !('hid' in navigator)) {
      return {
        success: false,
        message: 'WebHID is not supported on this browser. Try Chrome/Edge on Linux or Windows, or use the Simulator mode.',
      };
    }

    try {
      // Request device with Nintendo Vendor ID (0x057e) or allow generic user selection
      const devices = await (navigator as any).hid.requestDevice({
        filters: [
          { vendorId: 0x057e, productId: 0x0306 }, // Wiimote / Balance Board
          { vendorId: 0x057e }, // All Nintendo Bluetooth peripherals
        ],
      });

      if (!devices || devices.length === 0) {
        return { success: false, message: 'No Wii Balance Board selected.' };
      }

      this.hidDevice = devices[0];
      await this.hidDevice.open();

      this.hidDevice.addEventListener('inputreport', (event: any) => {
        this.handleHidInputReport(event);
      });

      if (typeof (navigator as any).hid?.addEventListener === 'function') {
        (navigator as any).hid.addEventListener('disconnect', (event: any) => {
          if (event.device === this.hidDevice) {
            this.hidDevice = null;
          }
        });
      }

      // Request continuous reporting mode 0x32 (buttons + 8 extension bytes)
      try {
        // Report 0x12: Data reporting mode (Continuous report 0x32)
        await this.hidDevice.sendReport(0x12, new Uint8Array([0x00, 0x32]));
        // Set LED (Report 0x11)
        await this.hidDevice.sendReport(0x11, new Uint8Array([0x10]));
      } catch (cmdErr) {
        console.warn('Initial WBB command handshake note:', cmdErr);
      }

      return {
        success: true,
        message: `Connected to ${this.hidDevice.productName || 'Nintendo Wii Balance Board'}`,
      };
    } catch (err: any) {
      console.error('WebHID connection error:', err);
      return { success: false, message: err.message || 'Failed to connect via WebHID.' };
    }
  }

  public disconnectWiiBalanceBoard() {
    if (this.hidDevice) {
      try {
        this.hidDevice.close();
      } catch {}
      this.hidDevice = null;
    }
  }

  private handleHidInputReport(event: any) {
    const { reportId, data } = event;
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);

    // If report is 0x32 or 0x34
    if (reportId === 0x32 || reportId === 0x34) {
      // Extension bytes start at byte offset 2 for 0x32
      if (view.byteLength >= 10) {
        const rawTR = view.getUint16(2, false);
        const rawBR = view.getUint16(4, false);
        const rawTL = view.getUint16(6, false);
        const rawBL = view.getUint16(8, false);

        this.rawPacketBuffer = [
          reportId,
          view.getUint8(0),
          view.getUint8(1),
          view.getUint8(2),
          view.getUint8(3),
          view.getUint8(4),
          view.getUint8(5),
          view.getUint8(6),
          view.getUint8(7),
          view.getUint8(8),
          view.getUint8(9),
        ];

        this.dispatchBalanceTelemetry(
          { topLeft: rawTL, topRight: rawTR, bottomLeft: rawBL, bottomRight: rawBR },
          false,
          this.hidDevice?.productName || 'Nintendo RVL-WBC-01'
        );
      }
    }
  }

  // -------------------------------------------------------------
  // Web Bluetooth: Amazfit Balance 2 (Standard Heart Rate 0x180D)
  // -------------------------------------------------------------
  public async connectAmazfit(): Promise<{ success: boolean; message: string }> {
    if (typeof navigator === 'undefined' || !('bluetooth' in navigator)) {
      return {
        success: false,
        message: 'Web Bluetooth is not supported on this browser or requires HTTPS/Chrome flags. Simulator mode is active.',
      };
    }

    try {
      const device = await (navigator as any).bluetooth.requestDevice({
        filters: [{ services: ['heart_rate'] }, { namePrefix: 'Amazfit' }],
        optionalServices: ['battery_service', 'device_information'],
      });

      this.hrmDevice = device;
      device.addEventListener('gattserverdisconnected', () => {
        if (this.hrmDevice === device) {
          this.hrmDevice = null;
        }
      });

      const server = await device.gatt.connect();
      const service = await server.getPrimaryService('heart_rate');
      const characteristic = await service.getCharacteristic('heart_rate_measurement');

      await characteristic.startNotifications();
      characteristic.addEventListener('characteristicvaluechanged', (event: any) => {
        const val = event.target.value;
        const flags = val.getUint8(0);
        let hr = 0;
        if ((flags & 0x01) === 0) {
          hr = val.getUint8(1);
        } else {
          hr = val.getUint16(1, true);
        }

        this.dispatchAmazfitTelemetry(hr, false, device.name || 'Amazfit Balance 2');
      });

      return {
        success: true,
        message: `Paired with ${device.name || 'Amazfit Balance 2'} (Live HR Streaming)`,
      };
    } catch (err: any) {
      this.hrmDevice = null;
      console.warn('Amazfit BLE note:', err);
      return { success: false, message: err.message || 'Web Bluetooth request was cancelled.' };
    }
  }

  public disconnectAmazfit() {
    if (this.hrmDevice && this.hrmDevice.gatt) {
      try {
        this.hrmDevice.gatt.disconnect();
      } catch {}
      this.hrmDevice = null;
    }
  }

  // -------------------------------------------------------------
  // Web Bluetooth: Renpho Scale (Weight Scale 0x181D / 0xFFF0)
  // -------------------------------------------------------------
  public async connectRenphoScale(): Promise<{ success: boolean; message: string }> {
    if (typeof navigator === 'undefined' || !('bluetooth' in navigator)) {
      return {
        success: false,
        message: 'Web Bluetooth is not supported on this browser. Simulator mode is active.',
      };
    }

    try {
      const device = await (navigator as any).bluetooth.requestDevice({
        filters: [
          { services: ['weight_scale'] },
          { services: ['body_composition'] },
          { namePrefix: 'Renpho' },
          { namePrefix: 'MorphoScan' },
        ],
        optionalServices: ['battery_service', 0xfff0],
      });

      this.scaleDevice = device;
      device.addEventListener('gattserverdisconnected', () => {
        if (this.scaleDevice === device) {
          this.scaleDevice = null;
        }
      });

      return {
        success: true,
        message: `Paired with ${device.name || 'Renpho MorphoScan Nova'}. Live BIA GATT packet decoding is pending; BIA simulation remains active.`,
      };
    } catch (err: any) {
      console.warn('Renpho BLE note:', err);
      return { success: false, message: err.message || 'Scale Bluetooth pairing cancelled.' };
    }
  }

  public disconnectRenpho() {
    if (this.scaleDevice && this.scaleDevice.gatt) {
      try {
        this.scaleDevice.gatt.disconnect();
      } catch {}
      this.scaleDevice = null;
    }
  }

  // -------------------------------------------------------------
  // Simulation Loop
  // -------------------------------------------------------------
  private startSimulationLoop() {
    if (this.simIntervalId) return;

    // Run at ~50Hz (20ms interval), matching official Wii Balance Board poll rate
    this.simIntervalId = setInterval(() => {
      this.simTime += 0.02;

      // Only simulate balance if hardware is not connected
      if (!this.hidDevice) {
        this.stepSimulatedBalance();
      }

      // Simulate wearables
      if (!this.hrmDevice) {
        this.stepSimulatedAmazfit();
      }

      // Keep BIA scale simulation running honestly until live GATT decoding is attached
      this.stepSimulatedRenpho();

      this.stepSimulatedEAActive();
    }, 20);
  }

  private stepSimulatedBalance() {
    const t = this.simTime;

    // Physiological micro-sway: combination of respiratory (0.3Hz) and tremor (1.0-1.5Hz) oscillations
    const swayNoiseX =
      Math.sin(t * 1.8) * 0.015 +
      Math.sin(t * 4.2) * 0.008 +
      (Math.random() - 0.5) * 0.005;
    const swayNoiseY =
      Math.cos(t * 1.2) * 0.012 +
      Math.cos(t * 3.6) * 0.007 +
      (Math.random() - 0.5) * 0.005;

    const currentX = Math.max(-0.95, Math.min(0.95, this.simTargetBalanceX + swayNoiseX * (this.simWobbleAmount / 0.04)));
    const currentY = Math.max(-0.95, Math.min(0.95, this.simTargetBalanceY + swayNoiseY * (this.simWobbleAmount / 0.04)));

    // Weight distribution factors:
    // left = (1 - currentX)/2, right = (1 + currentX)/2
    // back = (1 - currentY)/2, front = (1 + currentY)/2
    const leftRatio = (1 - currentX) * 0.5;
    const rightRatio = (1 + currentX) * 0.5;
    const frontRatio = (1 + currentY) * 0.5;
    const backRatio = (1 - currentY) * 0.5;

    const baseMass = this.simTargetWeightKg;
    const massTL = baseMass * leftRatio * frontRatio;
    const massTR = baseMass * rightRatio * frontRatio;
    const massBL = baseMass * leftRatio * backRatio;
    const massBR = baseMass * rightRatio * backRatio;

    // Invert piecewise formula to generate realistic raw 16-bit ADC ticks
    const cal = DEFAULT_CALIBRATION;
    const rawTL = this.massToRawTicks(massTL, cal.topLeft);
    const rawTR = this.massToRawTicks(massTR, cal.topRight);
    const rawBL = this.massToRawTicks(massBL, cal.bottomLeft);
    const rawBR = this.massToRawTicks(massBR, cal.bottomRight);

    // Update raw mock packet
    this.rawPacketBuffer = [
      0x32,
      0x00,
      0x00,
      (rawTR >> 8) & 0xff,
      rawTR & 0xff,
      (rawBR >> 8) & 0xff,
      rawBR & 0xff,
      (rawTL >> 8) & 0xff,
      rawTL & 0xff,
      (rawBL >> 8) & 0xff,
      rawBL & 0xff,
    ];

    this.dispatchBalanceTelemetry(
      { topLeft: rawTL, topRight: rawTR, bottomLeft: rawBL, bottomRight: rawBR },
      true,
      'Wii Balance Board (Simulated 50Hz)'
    );
  }

  private massToRawTicks(mass: number, cal: { c0: number; c17: number; c34: number }): number {
    if (mass <= 0) return cal.c0;
    if (mass <= 17.0) {
      return Math.round(cal.c0 + (mass / 17.0) * (cal.c17 - cal.c0));
    }
    return Math.round(cal.c17 + ((mass - 17.0) / 17.0) * (cal.c34 - cal.c17));
  }

  private stepSimulatedAmazfit() {
    const t = this.simTime;
    const target = this.simExerciseMode ? 138 : this.simHeartRateTarget;
    // Heart rate variability (sinus arrhythmia)
    const hrv = Math.sin(t * 0.4) * 2.5 + (Math.random() - 0.5) * 1.5;
    const currentHr = Math.round(target + hrv);

    const cadence = this.simExerciseMode ? 162 + Math.round(Math.sin(t * 2) * 5) : 0;
    const steps = Math.floor(6420 + (this.simExerciseMode ? t * 2.8 : 0));

    for (const listener of this.amazfitListeners) {
      listener({
        heartRateBpm: Math.max(50, Math.min(200, currentHr)),
        cadenceRpm: cadence,
        stepCount: steps,
        stressScore: this.simExerciseMode ? 68 : 24,
        vo2Max: 48.2,
        batteryLevel: 88,
        isConnected: true,
        isSimulated: true,
        deviceName: 'Amazfit Balance 2 (BLE Sim)',
      });
    }
  }

  private stepSimulatedRenpho() {
    const weight = this.simTargetWeightKg;
    const bodyFatPercent = 16.8;
    const muscleMassKg = Math.round(weight * 0.42 * 10) / 10;
    const waterPercent = 59.2;
    const visceralFat = 4;
    const boneMassKg = 3.2;

    for (const listener of this.renphoListeners) {
      listener({
        weightKg: weight,
        bodyFatPercent,
        muscleMassKg,
        skeletalMusclePercent: 37.4,
        waterPercent,
        visceralFatRating: visceralFat,
        boneMassKg,
        bmrKcal: 1640,
        metabolicAge: 24,
        dualImpedance50kHz: 498.2,
        dualImpedance250kHz: 442.8,
        isConnected: true,
        isSimulated: true,
        deviceName: 'Renpho MorphoScan Nova (BIA Sim)',
      });
    }
  }

  private stepSimulatedEAActive() {
    const t = this.simTime;
    // Accelerometer squat oscillation if exercising
    const accelY = this.simExerciseMode ? Math.sin(t * 1.5) * 1.2 : 0.05;
    const squatDepth = this.simExerciseMode ? Math.max(0, Math.round((Math.sin(t * 1.5) + 1) * 48)) : 0;
    const repCount = this.simExerciseMode ? Math.floor(t / 4.18) : 12;

    for (const listener of this.eaActiveListeners) {
      listener({
        accelX: 0.02 + (Math.random() - 0.5) * 0.02,
        accelY,
        accelZ: 0.98 + (Math.random() - 0.5) * 0.03,
        squatDepthPercent: squatDepth,
        repCount,
        tempoRhythm: this.simExerciseMode ? 'Optimal (1.2s cadence)' : 'Ready for Exercise',
        isConnected: true,
        isSimulated: true,
        deviceName: 'EA Sports Active Strap (Sim)',
      });
    }
  }

  private dispatchBalanceTelemetry(raw: StrainGaugeReadings, isSimulated: boolean, deviceName: string) {
    const masses = calculateCornerMasses(raw, DEFAULT_CALIBRATION);
    const totalWeightKg = masses.topLeft + masses.topRight + masses.bottomLeft + masses.bottomRight;
    const totalWeightLbs = totalWeightKg * 2.20462;

    const leftWeightKg = masses.topLeft + masses.bottomLeft;
    const rightWeightKg = masses.topRight + masses.bottomRight;
    const frontWeightKg = masses.topLeft + masses.topRight;
    const backWeightKg = masses.bottomLeft + masses.bottomRight;

    let leftPercent = 50;
    let rightPercent = 50;
    if (totalWeightKg > 1.0) {
      leftPercent = Math.round((leftWeightKg / totalWeightKg) * 1000) / 10;
      rightPercent = Math.round((rightWeightKg / totalWeightKg) * 1000) / 10;
    }

    let copX = 0;
    let copY = 0;
    let normX = 0;
    let normY = 0;

    if (totalWeightKg > 1.0) {
      copX = (BOARD_WIDTH_MM / 2) * ((rightWeightKg - leftWeightKg) / totalWeightKg);
      copY = (BOARD_LENGTH_MM / 2) * ((frontWeightKg - backWeightKg) / totalWeightKg);
      normX = Math.max(-1.0, Math.min(1.0, copX / (BOARD_WIDTH_MM / 2)));
      normY = Math.max(-1.0, Math.min(1.0, copY / (BOARD_LENGTH_MM / 2)));
    }

    const telemetry: BalanceBoardTelemetry = {
      raw,
      massKg: masses,
      massLbs: {
        topLeft: masses.topLeft * 2.20462,
        topRight: masses.topRight * 2.20462,
        bottomLeft: masses.bottomLeft * 2.20462,
        bottomRight: masses.bottomRight * 2.20462,
      },
      totalWeightKg: Math.round(totalWeightKg * 10) / 10,
      totalWeightLbs: Math.round(totalWeightLbs * 10) / 10,
      copX: Math.round(copX * 10) / 10,
      copY: Math.round(copY * 10) / 10,
      normX,
      normY,
      leftWeightKg: Math.round(leftWeightKg * 10) / 10,
      rightWeightKg: Math.round(rightWeightKg * 10) / 10,
      frontWeightKg: Math.round(frontWeightKg * 10) / 10,
      backWeightKg: Math.round(backWeightKg * 10) / 10,
      leftPercent,
      rightPercent,
      batteryLevel: isSimulated ? 92 : 0,
      isConnected: true,
      isSimulated,
      deviceName,
    };

    for (const listener of this.balanceListeners) {
      listener(telemetry);
    }
  }

  private dispatchAmazfitTelemetry(hr: number, isSimulated: boolean, deviceName: string) {
    for (const listener of this.amazfitListeners) {
      listener({
        heartRateBpm: hr,
        cadenceRpm: 0,
        stepCount: 7120,
        stressScore: 32,
        vo2Max: 48.5,
        batteryLevel: 85,
        isConnected: true,
        isSimulated,
        deviceName,
      });
    }
  }
}

// Global singleton instance
export const hardwareManager = new HardwareManager();
