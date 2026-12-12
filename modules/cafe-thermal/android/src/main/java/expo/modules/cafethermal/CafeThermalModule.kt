package expo.modules.cafethermal

import android.Manifest
import android.app.Activity
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

/** Classic Bluetooth SPP / ESC-POS. No discovery or location access required. */
class CafeThermalModule : Module() {
  private val busy = AtomicBoolean(false)
  private val worker = Executors.newSingleThreadExecutor()
  private val timer = Executors.newSingleThreadScheduledExecutor()

  private var pendingEnable: Promise? = null
  private val enableRequestCode = 4827

  private fun adapter(requireEnabled: Boolean = true): BluetoothAdapter {
    val context = appContext.reactContext ?: error("App is not ready.")
    if (Build.VERSION.SDK_INT >= 31 && context.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) {
      error("Allow Nearby devices permission in app settings to connect your printer.")
    }
    val adapter = (context.getSystemService(android.content.Context.BLUETOOTH_SERVICE) as BluetoothManager).adapter
      ?: error("This device does not support Bluetooth.")
    if (requireEnabled && !adapter.isEnabled) error("Bluetooth is off. Turn it on in Bluetooth settings.")
    return adapter
  }

  private val serialPortUuid = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")

  override fun definition() = ModuleDefinition {
    Name("CafeThermal")
    AsyncFunction("openSettings") {
      val context = appContext.reactContext ?: error("App is not ready.")
      context.startActivity(Intent(Settings.ACTION_BLUETOOTH_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
    AsyncFunction("requestEnableBluetooth") { promise: Promise ->
      if (pendingEnable != null) {
        promise.reject("BLUETOOTH_PROMPT_OPEN", "Bluetooth is already being requested.", null)
      } else if (adapter(requireEnabled = false).isEnabled) {
        promise.resolve(true)
      } else {
        pendingEnable = promise
        try {
          appContext.throwingActivity.startActivityForResult(
            Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE), enableRequestCode
          )
        } catch (error: Exception) {
          pendingEnable = null
          promise.reject("BLUETOOTH_PROMPT_FAILED", "Could not open the Bluetooth prompt.", error)
        }
      }
    }.runOnQueue(Queues.MAIN)
    OnActivityResult { _, result ->
      if (result.requestCode == enableRequestCode) {
        val promise = pendingEnable
        pendingEnable = null
        promise?.resolve(result.resultCode == Activity.RESULT_OK)
      }
    }
    AsyncFunction("listPairedPrinters") {
      adapter().bondedDevices.sortedBy { it.name ?: it.address }.map {
        mapOf("name" to (it.name ?: "Bluetooth device"), "address" to it.address)
      }
    }
    AsyncFunction("checkConnection") { address: String, promise: Promise ->
      if (!busy.compareAndSet(false, true)) {
        promise.reject("PRINT_BUSY", "A print job is in progress. Check again after it finishes.", null)
      } else {
        worker.execute {
          try {
            val device = adapter().bondedDevices.firstOrNull { it.address == address }
              ?: error("Printer is no longer paired.")
            device.createRfcommSocketToServiceRecord(serialPortUuid).use { socket ->
              val timeout = timer.schedule({ runCatching { socket.close() } }, 4, TimeUnit.SECONDS)
              try {
                socket.connect()
              } finally {
                timeout.cancel(false)
              }
            }
            busy.set(false)
            promise.resolve(null)
          } catch (error: Exception) {
            busy.set(false)
            promise.reject("CONNECTION_FAILED", error.message ?: "Could not connect to the printer.", error)
          }
        }
      }
    }
    AsyncFunction("printReceipt") { address: String, text: String, paperWidth: Int, promise: Promise ->
      if (!busy.compareAndSet(false, true)) {
        promise.reject("PRINT_BUSY", "A receipt is already being sent. Wait before retrying.", null)
      } else {
        worker.execute {
          var startedWriting = false
          try {
            require(paperWidth == 58 || paperWidth == 80) { "Choose 58 mm or 80 mm paper." }
            require(text.length in 1..60000) { "Receipt is empty or too large. Use PDF for very large orders." }
            require(BluetoothAdapter.checkBluetoothAddress(address)) { "Invalid printer address. Choose the printer again." }
            val device = adapter().bondedDevices.firstOrNull { it.address == address }
              ?: error("Printer is no longer paired. Pair it in Bluetooth settings, then select it again.")
            device.createRfcommSocketToServiceRecord(serialPortUuid).use { socket ->
              val timedOut = AtomicBoolean(false)
              val timeout = timer.schedule({ timedOut.set(true); runCatching { socket.close() } }, 45, TimeUnit.SECONDS)
              try {
                socket.connect()
                val output = socket.outputStream
                startedWriting = true
                output.write(byteArrayOf(0x1b, 0x40)) // Initialize ESC/POS.
                // Raster bands preserve Unicode names without assuming printer code pages.
                val dots = if (paperWidth == 58) 384 else 576
                val paint = Paint().apply {
                  color = Color.BLACK; textSize = 20f; typeface = Typeface.MONOSPACE; isAntiAlias = false
                }
                val lines = text.replace(Regex("[\\x00-\\x09\\x0B-\\x1F\\x7F]"), " ").split('\n')
                for (band in lines.chunked(16)) {
                  if (timedOut.get()) error("Print connection timed out.")
                  val height = band.size * 26
                  val bitmap = Bitmap.createBitmap(dots, height, Bitmap.Config.ARGB_8888)
                  try {
                    val canvas = Canvas(bitmap); canvas.drawColor(Color.WHITE)
                    band.forEachIndexed { index, line -> canvas.drawText(line, 0f, index * 26f + 20f, paint) }
                    val bytesPerRow = dots / 8
                    val raster = ByteArray(bytesPerRow * height)
                    for (y in 0 until height) for (x in 0 until dots) {
                      if (Color.red(bitmap.getPixel(x, y)) < 128) {
                        val offset = y * bytesPerRow + x / 8
                        raster[offset] = (raster[offset].toInt() or (0x80 shr (x % 8))).toByte()
                      }
                    }
                    output.write(byteArrayOf(0x1d, 0x76, 0x30, 0, (bytesPerRow % 256).toByte(), (bytesPerRow / 256).toByte(), (height % 256).toByte(), (height / 256).toByte()))
                    for (chunk in raster.asList().chunked(512)) { output.write(chunk.toByteArray()); output.flush(); Thread.sleep(20) }
                  } finally { bitmap.recycle() }
                }
                output.write(byteArrayOf(0x0a, 0x0a, 0x0a)); output.flush()
                Thread.sleep(300)
                if (timedOut.get()) error("Print connection timed out.")
                promise.resolve(null)
              } finally { timeout.cancel(false) }
            }
          } catch (error: Exception) {
            val instruction = if (startedWriting) "Some of the receipt may have printed. Check the paper before retrying to avoid duplicates."
              else "Check power, pairing and Bluetooth. Close other apps using the printer, then retry."
            promise.reject("PRINT_FAILED", "${error.message ?: "Printer connection failed."} $instruction", error)
          } finally { busy.set(false) }
        }
      }
    }
  }
}
