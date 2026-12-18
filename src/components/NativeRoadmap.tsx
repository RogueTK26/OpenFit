import React, { useState } from 'react';
import {
  Terminal,
  Smartphone,
  Copy,
  Check,
  Layers,
  Zap,
} from 'lucide-react';

export const NativeRoadmap: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'linux' | 'android' | 'wearables' | 'matrix'>('linux');
  const [copiedIndex, setCopiedIndex] = useState<string | null>(null);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(id);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const linuxRustCode = `// Linux Rust Native Ingestion (using hidapi / hidraw)
use hidapi::{HidApi, HidDevice};

const VENDOR_ID: u16 = 0x057e;  // Nintendo
const PRODUCT_ID: u16 = 0x0306; // Wiimote / Balance Board

struct BalanceBoard {
    device: HidDevice,
    c0: [f32; 4],
    c17: [f32; 4],
    c34: [f32; 4],
}

impl BalanceBoard {
    pub fn new() -> Result<Self, Box<dyn std::error::Error>> {
        let api = HidApi::new()?;
        let device = api.open(VENDOR_ID, PRODUCT_ID)?;

        // Request continuous Report 0x32 (Core buttons + 8 extension bytes)
        // Report 0x12: Data Reporting Mode
        device.write(&[0x12, 0x00, 0x32])?;

        // Read EEPROM 0x0020 (Calibration constants)
        // ... Load c0, c17, c34 for TL, TR, BL, BR ...

        Ok(BalanceBoard { device, c0: [440.0; 4], c17: [2050.0; 4], c34: [3620.0; 4] })
    }

    pub fn read_packet(&mut self) -> Result<(f32, f32, f32), Box<dyn std::error::Error>> {
        let mut buf = [0u8; 32];
        let bytes_read = self.device.read(&mut buf)?;
        if bytes_read >= 11 && buf[0] == 0x32 {
            // Big-endian 16-bit raw strain gauge values
            let raw_tr = u16::from_be_bytes([buf[3], buf[4]]) as f32;
            let raw_br = u16::from_be_bytes([buf[5], buf[6]]) as f32;
            let raw_tl = u16::from_be_bytes([buf[7], buf[8]]) as f32;
            let raw_bl = u16::from_be_bytes([buf[9], buf[10]]) as f32;

            // Apply authentic Nintendo 3-point piecewise linear calibration
            let m_tr = Self::calc_mass(raw_tr, self.c0[1], self.c17[1], self.c34[1]);
            let m_br = Self::calc_mass(raw_br, self.c0[3], self.c17[3], self.c34[3]);
            let m_tl = Self::calc_mass(raw_tl, self.c0[0], self.c17[0], self.c34[0]);
            let m_bl = Self::calc_mass(raw_bl, self.c0[2], self.c17[2], self.c34[2]);

            let total_mass = m_tr + m_br + m_tl + m_bl;
            // CoP in mm (Board is 433mm wide by 238mm high)
            let cop_x = (433.0 / 2.0) * ((m_tr + m_br) - (m_tl + m_bl)) / total_mass;
            let cop_y = (238.0 / 2.0) * ((m_tl + m_tr) - (m_bl + m_br)) / total_mass;

            return Ok((total_mass, cop_x, cop_y));
        }
        Ok((0.0, 0.0, 0.0))
    }

    fn calc_mass(raw: f32, c0: f32, c17: f32, c34: f32) -> f32 {
        if raw <= c0 { 0.0 }
        else if raw <= c17 { 17.0 * (raw - c0) / (c17 - c0) }
        else { 17.0 + 17.0 * (raw - c17) / (c34 - c17) }
    }
}`;

  const androidKotlinCode = `// Android Kotlin Native Driver (Bluetooth L2CAP / HID Host)
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothSocket
import java.util.UUID

class WiiBalanceBoard(private val device: BluetoothDevice) {
    private var controlSocket: BluetoothSocket? = null
    private var interruptSocket: BluetoothSocket? = null

    // L2CAP Protocol Service Multiplexers (PSM)
    // PSM 0x11 = HID Control, PSM 0x13 = HID Interrupt
    fun connect() {
        // Reflection to invoke createL2capSocket or using BluetoothHidHost API (Android 9+)
        val createL2capMethod = device.javaClass.getMethod("createL2capSocket", Int::class.javaPrimitiveType)
        controlSocket = createL2capMethod.invoke(device, 0x11) as BluetoothSocket
        interruptSocket = createL2capMethod.invoke(device, 0x13) as BluetoothSocket

        controlSocket?.connect()
        interruptSocket?.connect()

        // Send Report Mode 0x12 -> continuous 0x32 streaming
        val outStream = interruptSocket?.outputStream
        outStream?.write(byteArrayOf(0xa2.toByte(), 0x12, 0x00, 0x32))

        // Start listening thread on interrupt stream
        Thread {
            val inStream = interruptSocket?.inputStream
            val buffer = ByteArray(32)
            while (true) {
                val bytes = inStream?.read(buffer) ?: break
                if (bytes >= 11 && buffer[1] == 0x32.toByte()) {
                    parseReport0x32(buffer)
                }
            }
        }.start()
    }

    private fun parseReport0x32(data: ByteArray) {
        val rawTR = ((data[4].toInt() and 0xFF) shl 8) or (data[5].toInt() and 0xFF)
        val rawBR = ((data[6].toInt() and 0xFF) shl 8) or (data[7].toInt() and 0xFF)
        val rawTL = ((data[8].toInt() and 0xFF) shl 8) or (data[9].toInt() and 0xFF)
        val rawBL = ((data[10].toInt() and 0xFF) shl 8) or (data[11].toInt() and 0xFF)
        // Dispatches to Jetpack Compose UI state
    }
}`;

  const healthConnectWeightCode = `// Android Kotlin: Health Connect WeightRecord Sync & WebView Bridge
// AndroidManifest.xml:
//   <uses-permission android:name="android.permission.health.WRITE_WEIGHT" />
//   <uses-permission android:name="android.permission.health.READ_WEIGHT" />
import android.content.Context
import android.webkit.JavascriptInterface
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.records.metadata.Device
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.units.Mass
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import java.time.Instant
import java.time.ZoneOffset

class HealthConnectWeightBridge(private val context: Context) {
    private val client: HealthConnectClient by lazy {
        HealthConnectClient.getOrCreate(context)
    }

    val requiredPermissions = setOf(
        HealthPermission.getWritePermission(WeightRecord::class),
        HealthPermission.getReadPermission(WeightRecord::class)
    )

    @JavascriptInterface
    fun isHealthConnectAvailable(): Boolean {
        return HealthConnectClient.getSdkStatus(context) == HealthConnectClient.SDK_AVAILABLE
    }

    @JavascriptInterface
    fun hasWeightWritePermission(): Boolean = runBlocking {
        val granted = client.permissionController.getGrantedPermissions()
        granted.contains(HealthPermission.getWritePermission(WeightRecord::class))
    }

    @JavascriptInterface
    fun insertWeightRecord(payloadJson: String): String = runBlocking {
        try {
            val json = JSONObject(payloadJson)
            val weightKg = json.getDouble("weightKg")
            val time = Instant.parse(json.getString("time"))
            val zoneOffset = ZoneOffset.of(json.getString("zoneOffset"))
            val clientRecordId = json.getString("clientRecordId")
            val manufacturer = json.optString("manufacturer", "Nintendo")
            val model = json.optString("model", "RVL-WBC-01")
            val isManual = json.optString("recordingMethod") == "manual_entry"

            val metadata = if (isManual) {
                Metadata.manualEntry(
                    clientRecordId = clientRecordId,
                    clientRecordVersion = 1L
                )
            } else {
                Metadata.autoRecorded(
                    clientRecordId = clientRecordId,
                    clientRecordVersion = 1L,
                    device = Device(
                        type = Device.TYPE_SCALE,
                        manufacturer = manufacturer,
                        model = model
                    )
                )
            }

            val record = WeightRecord(
                weight = Mass.kilograms(weightKg),
                time = time,
                zoneOffset = zoneOffset,
                metadata = metadata
            )

            val response = client.insertRecords(listOf(record))
            val id = response.recordIdsList.firstOrNull().orEmpty()
            JSONObject().put("success", true).put("recordId", id).toString()
        } catch (e: Exception) {
            JSONObject().put("success", false).put("error", e.message ?: "Insert failed").toString()
        }
    }
}
// Register on WebView: webView.addJavascriptInterface(HealthConnectWeightBridge(ctx), "OpenFitAndroidBridge")`;

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Native Architecture & Cross-Platform Roadmap
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Production engineering blueprints for running Wii Fit clones on Linux (Desktop/Steam Deck) and Android
          </p>
        </div>

        {/* Tab switch */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            onClick={() => setActiveTab('linux')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'linux'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Linux Native
          </button>
          <button
            onClick={() => setActiveTab('android')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'android'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Android Native
          </button>
          <button
            onClick={() => setActiveTab('wearables')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'wearables'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Wearables & Scale
          </button>
          <button
            onClick={() => setActiveTab('matrix')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'matrix'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Feasibility Matrix
          </button>
        </div>
      </div>

      {/* Linux Tab */}
      {activeTab === 'linux' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <Terminal className="h-5 w-5 text-cyan-500" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Linux Native Stack (Desktop & Steam Deck)
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Linux has the highest compatibility of any modern OS for the Nintendo Wii Balance Board.
              The Linux kernel has included the <code className="text-xs font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">hid-wiimote</code> driver
              since version 3.1, which automatically registers the board as an input and hardware monitor device.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1">
                <span className="text-xs font-bold text-cyan-600 dark:text-cyan-400 uppercase">1. Bluetooth Pairing</span>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Pair via standard <code className="font-mono">bluetoothctl</code> using the red sync button. No PIN prompt is required in BlueZ.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1">
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase">2. Direct HID Access</span>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Access <code className="font-mono">/dev/hidrawX</code> with user udev rules for zero-latency 50Hz report reading without root.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1">
                <span className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase">3. Engine Choices</span>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Recommended: <strong>Tauri + Rust</strong> for lightweight UI, or <strong>Godot Engine</strong> with C++ GDExtension for 3D physics minigames.
                </p>
              </div>
            </div>
          </div>

          {/* Linux Rust Code Sample */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-xs">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-800 bg-slate-900/60 text-xs font-mono text-slate-300">
              <span>wii_balance_board.rs (Rust hidapi / hidraw driver)</span>
              <button
                onClick={() => copyToClipboard(linuxRustCode, 'linux')}
                className="flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                {copiedIndex === 'linux' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedIndex === 'linux' ? 'Copied' : 'Copy Code'}</span>
              </button>
            </div>
            <pre className="p-5 text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed">
              <code>{linuxRustCode}</code>
            </pre>
          </div>
        </div>
      )}

      {/* Android Tab */}
      {activeTab === 'android' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-cyan-500" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Android Native Stack (Smartphones, Tablets & Android TV)
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              On Android, connecting to legacy Bluetooth HID devices requires either the official{' '}
              <code className="text-xs font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">BluetoothHidHost</code> profile
              (available in Android 9+ with system permissions) or direct raw L2CAP sockets using reflection on PSM 0x11 and 0x13.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-2">
                <span className="text-xs font-bold text-cyan-600 dark:text-cyan-400 uppercase">Bluetooth Socket Architecture</span>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  The Balance Board operates over standard Bluetooth 2.0+EDR. Opening an L2CAP socket directly to the device's MAC address connects the interrupt stream without requiring root or firmware modifications.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-2">
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase">Jetpack Compose UI & Health Connect</span>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Compose delivers high-performance 60-120fps hardware-accelerated canvas rendering for CoP trajectory plotting. Google Health Connect API provides seamless writing of daily weight, active calories, and heart rate history.
                </p>
              </div>
            </div>
          </div>

          {/* Android Kotlin Code Sample */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-xs">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-800 bg-slate-900/60 text-xs font-mono text-slate-300">
              <span>WiiBalanceBoard.kt (Android L2CAP socket driver)</span>
              <button
                onClick={() => copyToClipboard(androidKotlinCode, 'android')}
                className="flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                {copiedIndex === 'android' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedIndex === 'android' ? 'Copied' : 'Copy Code'}</span>
              </button>
            </div>
            <pre className="p-5 text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed">
              <code>{androidKotlinCode}</code>
            </pre>
          </div>

          {/* Android Health Connect WeightRecord Bridge Sample */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-xs">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-800 bg-slate-900/60 text-xs font-mono text-slate-300">
              <span>HealthConnectWeightBridge.kt (WeightRecord + WebView JavascriptInterface)</span>
              <button
                onClick={() => copyToClipboard(healthConnectWeightCode, 'hc-android')}
                className="flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                {copiedIndex === 'hc-android' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedIndex === 'hc-android' ? 'Copied' : 'Copy Code'}</span>
              </button>
            </div>
            <pre className="p-5 text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed">
              <code>{healthConnectWeightCode}</code>
            </pre>
          </div>
        </div>
      )}

      {/* Wearables Tab */}
      {activeTab === 'wearables' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Amazfit Balance 2 */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Zap className="h-4 w-4 text-cyan-500" />
                Amazfit Balance 2 Integration
              </h3>
              <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-3 leading-relaxed">
                <li>
                  <strong>Direct BLE GATT Heart Rate:</strong> Exposes standardized UUID <code className="font-mono text-slate-800 dark:text-slate-200">0x180D</code> (Characteristic <code className="font-mono">0x2A37</code>). Reads live pulse and RR intervals in both Linux (BlueZ) and Android.
                </li>
                <li>
                  <strong>Running Cadence Service:</strong> UUID <code className="font-mono text-slate-800 dark:text-slate-200">0x1814</code> provides real-time step cadence for Wii Fit aerobic step routines.
                </li>
                <li>
                  <strong>Zepp OS OpenAPI:</strong> Provides cloud and local companion app APIs for VO2 max, sleep recovery scores, and daily workout synchronization.
                </li>
              </ul>
            </div>

            {/* Renpho Morphoscan Nova */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Layers className="h-4 w-4 text-emerald-500" />
                Renpho Morphoscan Nova Scale
              </h3>
              <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-3 leading-relaxed">
                <li>
                  <strong>Multi-Frequency BIA (8-Electrode):</strong> Sends multi-frequency impedance (50 kHz & 250 kHz) across hands and feet via BLE GATT custom service (<code className="font-mono">0xFFF0</code>) or standard <code className="font-mono">0x181B</code>.
                </li>
                <li>
                  <strong>Segmental Body Composition:</strong> Provides visceral fat rating, skeletal muscle mass, extracellular water ratio, and bone mineral content.
                </li>
                <li>
                  <strong>Fusion with Wii Fit:</strong> Enriches the traditional "Body Test" from basic BMI into clinical-grade body composition tracking.
                </li>
              </ul>
            </div>
          </div>

          {/* EA Sports Active */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-3">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              EA Sports Active Straps & Monitors Reverse Engineering
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              The original EA Sports Active for Wii came in two hardware versions:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs text-slate-600 dark:text-slate-400">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                <span className="font-semibold text-slate-900 dark:text-white block mb-1">Version 1 (Wii Nunchuk Leg Strap)</span>
                Uses a neoprene thigh holster holding the standard Wii Nunchuk. Connects through the Wiimote's extension port and reads 3-axis accelerometer data via standard Wiimote extension registers (<code className="font-mono">0x00a40000</code>).
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                <span className="font-semibold text-slate-900 dark:text-white block mb-1">Version 2 (EA Sports Active 2 Wireless)</span>
                Uses 2.4GHz wireless arm/leg motion monitors and a heart rate strap connecting via a USB RF receiver (<code className="font-mono">VID 0x0e6f, PID 0x0013</code>). Standard USB HID reports send 6-axis IMU packets, fully readable via <code className="font-mono">libusb</code> on Linux and Android OTG.
              </div>
            </div>
          </div>

          {/* Health Connect WeightRecord Kotlin Sample */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-xs">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-800 bg-slate-900/60 text-xs font-mono text-slate-300">
              <span>HealthConnectWeightBridge.kt (Android Health Connect WeightRecord Sync)</span>
              <button
                onClick={() => copyToClipboard(healthConnectWeightCode, 'hc-wearables')}
                className="flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                {copiedIndex === 'hc-wearables' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedIndex === 'hc-wearables' ? 'Copied' : 'Copy Code'}</span>
              </button>
            </div>
            <pre className="p-5 text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed">
              <code>{healthConnectWeightCode}</code>
            </pre>
          </div>
        </div>
      )}

      {/* Feasibility Matrix Tab */}
      {activeTab === 'matrix' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="p-6 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Hardware Feasibility & Porting Comparison Matrix
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Technical breakdown of drivers, root requirements, connection interfaces, and engineering effort
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Device</th>
                  <th className="py-3 px-4">Linux Desktop</th>
                  <th className="py-3 px-4">Android Mobile</th>
                  <th className="py-3 px-4">Web / Chromium</th>
                  <th className="py-3 px-4">Root / Privileges</th>
                  <th className="py-3 px-4">Feasibility</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">Wii Balance Board</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">Native (hid-wiimote / hidraw)</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">L2CAP / BluetoothSocket</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">WebHID API (Chromium)</td>
                  <td className="py-3 px-4 text-slate-500">None (standard udev rule)</td>
                  <td className="py-3 px-4 font-bold text-emerald-600 dark:text-emerald-400">100% Feasible</td>
                </tr>
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">Amazfit Balance 2</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">BlueZ BLE GATT (0x180D)</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">BluetoothGatt / Health Connect</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">Web Bluetooth API</td>
                  <td className="py-3 px-4 text-slate-500">None</td>
                  <td className="py-3 px-4 font-bold text-emerald-600 dark:text-emerald-400">100% Feasible</td>
                </tr>
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">Renpho Morphoscan Nova</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">BlueZ BLE GATT (0x181B / 0xFFF0)</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">BluetoothGatt BIA decoding</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">Web Bluetooth API</td>
                  <td className="py-3 px-4 text-slate-500">None</td>
                  <td className="py-3 px-4 font-bold text-emerald-600 dark:text-emerald-400">100% Feasible</td>
                </tr>
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">EA Sports Active (USB Dongle)</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">libusb / hidraw</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium">UsbManager (OTG Adapter)</td>
                  <td className="py-3 px-4 text-amber-500 font-medium">WebUSB (requires dongle)</td>
                  <td className="py-3 px-4 text-slate-500">OTG permission prompt</td>
                  <td className="py-3 px-4 font-bold text-emerald-600 dark:text-emerald-400">High Feasibility</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
