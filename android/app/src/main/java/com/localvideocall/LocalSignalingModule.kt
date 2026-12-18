package com.localvideocall

import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.net.ServerSocket
import java.net.Socket
import java.net.NetworkInterface
import java.util.UUID
import kotlin.concurrent.thread

class LocalSignalingModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  private var server: ServerSocket? = null
  private var client: Socket? = null
  private var roomId = ""
  private var serverPort = 0

  override fun getName() = "LocalSignaling"

  @ReactMethod fun startLocalServer(promise: Promise) {
    if (server != null) {
      promise.resolve(Arguments.createMap().apply { putString("roomId", roomId); putInt("port", serverPort); putString("ip", localIp()) })
      return
    }
    thread {
      try {
        server = ServerSocket(0)
        serverPort = server!!.localPort
        roomId = UUID.randomUUID().toString().substring(0, 6).uppercase()
        send("serverStarted", Arguments.createMap().apply { putString("roomId", roomId); putInt("port", serverPort) })
        promise.resolve(Arguments.createMap().apply { putString("roomId", roomId); putInt("port", serverPort); putString("ip", localIp()) })
        client = server!!.accept()
        send("peerConnected", Arguments.createMap())
        readLoop(client!!)
      } catch (e: Exception) { send("signalingError", Arguments.createMap().apply { putString("message", e.message ?: "Connection failed") }) }
    }
  }

  @ReactMethod fun connectToHost(ip: String, port: Int, promise: Promise) {
    thread {
      try { client = Socket(ip, port); send("peerConnected", Arguments.createMap()); thread { readLoop(client!!) }; promise.resolve(true) }
      catch (e: Exception) { promise.reject("CONNECT_FAILED", e.message, e) }
    }
  }

  private fun localIp(): String = try {
    NetworkInterface.getNetworkInterfaces().toList().flatMap { it.inetAddresses.toList() }.firstOrNull { !it.isLoopbackAddress && it.hostAddress?.contains(':') == false }?.hostAddress ?: "127.0.0.1"
  } catch (_: Exception) { "127.0.0.1" }
  private fun readLoop(socket: Socket) { try { socket.getInputStream().bufferedReader().forEachLine { line -> send("signalingMessage", Arguments.createMap().apply { putString("message", line) }) } } catch (_: Exception) { send("peerDisconnected", Arguments.createMap()) } }

  @ReactMethod fun sendSignalingMessage(message: String, promise: Promise) {
    try { client?.getOutputStream()?.bufferedWriter()?.apply { write(message); newLine(); flush() }; promise.resolve(true) }
    catch (e: Exception) { promise.reject("SEND_FAILED", e.message, e) }
  }

  @ReactMethod fun stopLocalServer(promise: Promise) { try { client?.close(); server?.close(); client = null; server = null; roomId = ""; serverPort = 0; promise.resolve(true) } catch (e: Exception) { promise.reject("STOP_FAILED", e.message, e) } }
  private fun send(name: String, params: WritableMap) { context.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java).emit(name, params) }
}
