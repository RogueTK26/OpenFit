/*
 * Module: nativeSnippets.ts | Role: Native Linux Rust and Android Kotlin reference drivers for OpenFit.
 * Constraints: Reference blueprints only; includes dynamic clientRecordVersion parsing in HealthConnectWeightBridge.kt.
 */

export const LINUX_RUST_CODE = `// Linux Rust Native Ingestion (using hidapi / hidraw)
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
        // Load c0, c17, c34 for TL, TR, BL, BR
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
            if total_mass < 1.0 {
                return Ok((0.0, 0.0, 0.0));
            }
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

export const ANDROID_KOTLIN_CODE = `// Android Kotlin Native Driver (Bluetooth L2CAP / HID Host)
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothSocket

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

export const HEALTH_CONNECT_WEIGHT_CODE = `// Android Kotlin: Health Connect WeightRecord Sync & WebView Bridge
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
            val clientRecordVersion = json.optLong("clientRecordVersion", 1L).coerceAtLeast(1L)
            val manufacturer = json.optString("manufacturer", "Nintendo")
            val model = json.optString("model", "RVL-WBC-01")
            val isManual = json.optString("recordingMethod") == "manual_entry"

            val metadata = if (isManual) {
                Metadata.manualEntry(
                    clientRecordId = clientRecordId,
                    clientRecordVersion = clientRecordVersion
                )
            } else {
                Metadata.autoRecorded(
                    clientRecordId = clientRecordId,
                    clientRecordVersion = clientRecordVersion,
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
