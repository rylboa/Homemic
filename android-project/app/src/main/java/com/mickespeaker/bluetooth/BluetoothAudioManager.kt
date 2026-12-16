package com.mickespeaker.bluetooth

import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothClass
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import android.os.Build
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlin.math.abs

data class PairedSpeaker(
    val name: String,
    val address: String,
    val device: BluetoothDevice
)

data class NearbySpeaker(
    val name: String,
    val address: String,
    val rssi: Int,
    val isBonded: Boolean,
    val device: BluetoothDevice
)

class BluetoothAudioManager(private val context: Context) {

    private val audioManager =
        context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    private val bluetoothManager =
        context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
    private val bluetoothAdapter: BluetoothAdapter? = bluetoothManager?.adapter

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    private var audioRecord: AudioRecord? = null
    private var audioTrack: AudioTrack? = null
    private var streamingJob: Job? = null
    private var scoReceiverRegistered = false
    private var scanReceiverRegistered = false
    private var pendingBondTarget: BluetoothDevice? = null

    private val _pairedSpeakers = MutableStateFlow<List<PairedSpeaker>>(emptyList())
    val pairedSpeakers: StateFlow<List<PairedSpeaker>> = _pairedSpeakers.asStateFlow()

    private val _nearbySpeakers = MutableStateFlow<List<NearbySpeaker>>(emptyList())
    val nearbySpeakers: StateFlow<List<NearbySpeaker>> = _nearbySpeakers.asStateFlow()

    private val _isScanning = MutableStateFlow(false)
    val isScanning: StateFlow<Boolean> = _isScanning.asStateFlow()

    private val _connectedSpeaker = MutableStateFlow<PairedSpeaker?>(null)
    val connectedSpeaker: StateFlow<PairedSpeaker?> = _connectedSpeaker.asStateFlow()

    private val _isScoActive = MutableStateFlow(false)
    val isScoActive: StateFlow<Boolean> = _isScoActive.asStateFlow()

    private val _isTalking = MutableStateFlow(false)
    val isTalking: StateFlow<Boolean> = _isTalking.asStateFlow()

    private val _micLevel = MutableStateFlow(0f)
    val micLevel: StateFlow<Float> = _micLevel.asStateFlow()

    private val _volume = MutableStateFlow(0.85f)
    val volume: StateFlow<Float> = _volume.asStateFlow()

    private val _statusMessage = MutableStateFlow("Belum terhubung ke speaker Bluetooth")
    val statusMessage: StateFlow<String> = _statusMessage.asStateFlow()

    private val scoStateReceiver = object : BroadcastReceiver() {
        override fun onReceive(ctx: Context?, intent: Intent?) {
            if (intent?.action == AudioManager.ACTION_SCO_AUDIO_STATE_UPDATED) {
                val state = intent.getIntExtra(
                    AudioManager.EXTRA_SCO_AUDIO_STATE,
                    AudioManager.SCO_AUDIO_STATE_ERROR
                )
                when (state) {
                    AudioManager.SCO_AUDIO_STATE_CONNECTED -> {
                        _isScoActive.value = true
                        _statusMessage.value = "Bluetooth SCO aktif"
                    }
                    AudioManager.SCO_AUDIO_STATE_DISCONNECTED -> {
                        _isScoActive.value = false
                    }
                    AudioManager.SCO_AUDIO_STATE_ERROR -> {
                        _isScoActive.value = false
                        _statusMessage.value = "Gagal mengaktifkan jalur Bluetooth SCO"
                    }
                }
            }
        }
    }

    private val bluetoothScanReceiver = object : BroadcastReceiver() {
        @SuppressLint("MissingPermission")
        override fun onReceive(ctx: Context?, intent: Intent?) {
            when (intent?.action) {
                BluetoothAdapter.ACTION_DISCOVERY_STARTED -> {
                    _isScanning.value = true
                    _statusMessage.value = "Memindai Bluetooth terdekat..."
                }
                BluetoothAdapter.ACTION_DISCOVERY_FINISHED -> {
                    _isScanning.value = false
                    if (_connectedSpeaker.value == null) {
                        _statusMessage.value =
                            "Scan selesai (${_nearbySpeakers.value.size} perangkat ditemukan)"
                    }
                }
                BluetoothDevice.ACTION_FOUND -> {
                    val device: BluetoothDevice? =
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                            intent.getParcelableExtra(
                                BluetoothDevice.EXTRA_DEVICE,
                                BluetoothDevice::class.java
                            )
                        } else {
                            @Suppress("DEPRECATION")
                            intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE)
                        }
                    if (device == null) return

                    val rssi = intent.getShortExtra(
                        BluetoothDevice.EXTRA_RSSI,
                        Short.MIN_VALUE
                    ).toInt()
                    val deviceName = device.name ?: "Perangkat (${device.address.takeLast(5)})"
                    val isBonded = device.bondState == BluetoothDevice.BOND_BONDED

                    val item = NearbySpeaker(
                        name = deviceName,
                        address = device.address,
                        rssi = rssi,
                        isBonded = isBonded,
                        device = device
                    )

                    val current = _nearbySpeakers.value.toMutableList()
                    val existingIdx = current.indexOfFirst { it.address == item.address }
                    if (existingIdx >= 0) {
                        current[existingIdx] = item
                    } else {
                        current.add(item)
                    }
                    _nearbySpeakers.value = current.sortedByDescending { it.rssi }
                }
                BluetoothDevice.ACTION_BOND_STATE_CHANGED -> {
                    val device: BluetoothDevice? =
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                            intent.getParcelableExtra(
                                BluetoothDevice.EXTRA_DEVICE,
                                BluetoothDevice::class.java
                            )
                        } else {
                            @Suppress("DEPRECATION")
                            intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE)
                        }
                    val bondState = intent.getIntExtra(
                        BluetoothDevice.EXTRA_BOND_STATE,
                        BluetoothDevice.BOND_NONE
                    )
                    if (device != null && device.address == pendingBondTarget?.address) {
                        if (bondState == BluetoothDevice.BOND_BONDED) {
                            pendingBondTarget = null
                            val speaker = PairedSpeaker(
                                name = device.name ?: "Speaker Bluetooth",
                                address = device.address,
                                device = device
                            )
                            refreshPairedSpeakers()
                            connectToPairedSpeaker(speaker)
                        } else if (bondState == BluetoothDevice.BOND_NONE) {
                            pendingBondTarget = null
                            _statusMessage.value = "Pairing dibatalkan atau gagal"
                        }
                    }
                }
            }
        }
    }

    init {
        val scoFilter = IntentFilter(AudioManager.ACTION_SCO_AUDIO_STATE_UPDATED)
        val scanFilter = IntentFilter().apply {
            addAction(BluetoothAdapter.ACTION_DISCOVERY_STARTED)
            addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED)
            addAction(BluetoothDevice.ACTION_FOUND)
            addAction(BluetoothDevice.ACTION_BOND_STATE_CHANGED)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            context.registerReceiver(scoStateReceiver, scoFilter, Context.RECEIVER_NOT_EXPORTED)
            context.registerReceiver(bluetoothScanReceiver, scanFilter, Context.RECEIVER_EXPORTED)
        } else {
            @Suppress("UnspecifiedRegisterReceiverFlag")
            context.registerReceiver(scoStateReceiver, scoFilter)
            @Suppress("UnspecifiedRegisterReceiverFlag")
            context.registerReceiver(bluetoothScanReceiver, scanFilter)
        }
        scoReceiverRegistered = true
        scanReceiverRegistered = true
    }

    @SuppressLint("MissingPermission")
    fun refreshPairedSpeakers(): List<PairedSpeaker> {
        val adapter = bluetoothAdapter
        if (adapter == null || !adapter.isEnabled) {
            _pairedSpeakers.value = emptyList()
            _statusMessage.value = "Aktifkan Bluetooth di perangkat terlebih dahulu"
            return emptyList()
        }

        val bonded = adapter.bondedDevices
            ?.filter { device ->
                val majorClass = device.bluetoothClass?.majorDeviceClass
                majorClass == BluetoothClass.Device.Major.AUDIO_VIDEO ||
                    majorClass == BluetoothClass.Device.Major.UNCATEGORIZED
            }
            ?.map { device ->
                PairedSpeaker(
                    name = device.name ?: "Speaker Bluetooth",
                    address = device.address,
                    device = device
                )
            }
            ?: emptyList()

        _pairedSpeakers.value = bonded
        return bonded
    }

    /**
     * Memindai perangkat Bluetooth terdekat menggunakan BluetoothAdapter.startDiscovery().
     */
    @SuppressLint("MissingPermission")
    fun startNearbyScan() {
        val adapter = bluetoothAdapter
        if (adapter == null || !adapter.isEnabled) {
            _statusMessage.value = "Aktifkan Bluetooth di perangkat terlebih dahulu"
            return
        }

        if (adapter.isDiscovering) {
            adapter.cancelDiscovery()
        }

        _nearbySpeakers.value = emptyList()
        _isScanning.value = true
        _statusMessage.value = "Memindai Bluetooth terdekat..."
        val started = adapter.startDiscovery()
        if (!started) {
            _isScanning.value = false
            _statusMessage.value = "Gagal memulai scan Bluetooth"
        }
    }

    @SuppressLint("MissingPermission")
    fun stopNearbyScan() {
        val adapter = bluetoothAdapter ?: return
        if (adapter.isDiscovering) {
            adapter.cancelDiscovery()
        }
        _isScanning.value = false
    }

    /**
     * Pair jika belum di-pair, lalu hubungkan sebagai speaker aktif.
     */
    @SuppressLint("MissingPermission")
    fun pairAndConnect(nearby: NearbySpeaker) {
        stopNearbyScan()
        if (nearby.isBonded || nearby.device.bondState == BluetoothDevice.BOND_BONDED) {
            connectToPairedSpeaker(
                PairedSpeaker(
                    name = nearby.name,
                    address = nearby.address,
                    device = nearby.device
                )
            )
        } else {
            pendingBondTarget = nearby.device
            _statusMessage.value = "Menyandingkan (pairing) dengan ${nearby.name}..."
            nearby.device.createBond()
        }
    }

    /**
     * Menghubungkan ke speaker Bluetooth yang sudah di-pair dan aktif.
     * Menggunakan BluetoothAdapter.getProfileProxy untuk memastikan speaker aktif,
     * lalu menyimpan status CONNECTED.
     */
    @SuppressLint("MissingPermission")
    fun connectToPairedSpeaker(targetSpeaker: PairedSpeaker? = null) {
        stopNearbyScan()
        val speakers = refreshPairedSpeakers()
        if (speakers.isEmpty() && targetSpeaker == null) {
            _statusMessage.value = "Tidak ada speaker Bluetooth yang sudah di-pair"
            return
        }

        val adapter = bluetoothAdapter ?: return
        _statusMessage.value = "Memeriksa speaker aktif..."

        adapter.getProfileProxy(context, object : BluetoothProfile.ServiceListener {
            override fun onServiceConnected(profile: Int, proxy: BluetoothProfile) {
                val activeDevice = proxy.connectedDevices.firstOrNull()
                val chosen = when {
                    targetSpeaker != null -> targetSpeaker
                    activeDevice != null -> speakers.find { it.address == activeDevice.address }
                        ?: PairedSpeaker(
                            name = activeDevice.name ?: "Speaker Bluetooth",
                            address = activeDevice.address,
                            device = activeDevice
                        )
                    else -> speakers.first()
                }

                _connectedSpeaker.value = chosen
                _statusMessage.value = "CONNECTED ke ${chosen.name}"
                adapter.closeProfileProxy(profile, proxy)
            }

            override fun onServiceDisconnected(profile: Int) {
                // Abaikan saat proxy ditutup
            }
        }, BluetoothProfile.HEADSET)
    }

    fun disconnectSpeaker() {
        stopTalking()
        _connectedSpeaker.value = null
        _statusMessage.value = "Koneksi speaker diputus"
    }

    fun setVolume(newVolume: Float) {
        val clamped = newVolume.coerceIn(0f, 1f)
        _volume.value = clamped
        audioTrack?.setVolume(clamped)

        val maxVol = audioManager.getStreamMaxVolume(AudioManager.STREAM_VOICE_CALL)
        val targetStep = (clamped * maxVol).toInt().coerceIn(0, maxVol)
        try {
            audioManager.setStreamVolume(AudioManager.STREAM_VOICE_CALL, targetStep, 0)
        } catch (_: SecurityException) {
            // Abaikan jika perangkat membatasi ubah volume sistem
        }
    }

    /**
     * Dipanggil saat tombol TAHAN UNTUK BICARA ditekan:
     * 1. Set AudioManager.MODE_IN_COMMUNICATION
     * 2. Jalankan startBluetoothSco() & isBluetoothScoOn = true
     * 3. Mulai AudioRecord dari mic dan kirim ke AudioTrack ke Bluetooth
     */
    @SuppressLint("MissingPermission")
    fun startTalking() {
        if (_connectedSpeaker.value == null) {
            _statusMessage.value = "Hubungkan speaker Bluetooth terlebih dahulu"
            return
        }
        if (_isTalking.value) return

        _isTalking.value = true
        _statusMessage.value = "Mic aktif · Mengarahkan ke Bluetooth SCO"

        // 1. Atur mode komunikasi & aktifkan Bluetooth SCO
        audioManager.mode = AudioManager.MODE_IN_COMMUNICATION
        @Suppress("DEPRECATION")
        audioManager.startBluetoothSco()
        @Suppress("DEPRECATION")
        audioManager.isBluetoothScoOn = true

        // Tambahan dukungan Android 12+ (API 31) communication device routing
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val scoDevice = audioManager.availableCommunicationDevices.firstOrNull {
                it.type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO
            }
            if (scoDevice != null) {
                audioManager.setCommunicationDevice(scoDevice)
            }
        }

        val sampleRate = 16000
        val channelIn = AudioFormat.CHANNEL_IN_MONO
        val channelOut = AudioFormat.CHANNEL_OUT_MONO
        val encoding = AudioFormat.ENCODING_PCM_16BIT

        val minRecordBuffer = AudioRecord.getMinBufferSize(sampleRate, channelIn, encoding)
        val minTrackBuffer = AudioTrack.getMinBufferSize(sampleRate, channelOut, encoding)
        val bufferSize = maxOf(minRecordBuffer, minTrackBuffer, 2048)

        val record = AudioRecord(
            MediaRecorder.AudioSource.VOICE_COMMUNICATION,
            sampleRate,
            channelIn,
            encoding,
            bufferSize
        )

        val track = AudioTrack.Builder()
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()
            )
            .setAudioFormat(
                AudioFormat.Builder()
                    .setEncoding(encoding)
                    .setSampleRate(sampleRate)
                    .setChannelMask(channelOut)
                    .build()
            )
            .setBufferSizeInBytes(bufferSize)
            .setTransferMode(AudioTrack.MODE_STREAM)
            .build()

        track.setVolume(_volume.value)

        audioRecord = record
        audioTrack = track

        record.startRecording()
        track.play()

        streamingJob = scope.launch {
            val buffer = ShortArray(bufferSize / 2)
            while (isActive && _isTalking.value) {
                val readCount = record.read(buffer, 0, buffer.size)
                if (readCount > 0) {
                    var peak = 0
                    val gain = _volume.value
                    for (i in 0 until readCount) {
                        val sample = buffer[i].toInt()
                        if (abs(sample) > peak) peak = abs(sample)
                        val amplified = (sample * gain).toInt()
                            .coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt())
                        buffer[i] = amplified.toShort()
                    }
                    _micLevel.value = (peak / 32768f).coerceIn(0f, 1f)
                    track.write(buffer, 0, readCount)
                }
            }
        }
    }

    /**
     * Dipanggil saat tombol TAHAN UNTUK BICARA dilepas.
     */
    fun stopTalking() {
        if (!_isTalking.value) return
        _isTalking.value = false
        _micLevel.value = 0f

        streamingJob?.cancel()
        streamingJob = null

        try {
            audioRecord?.stop()
            audioRecord?.release()
        } catch (_: IllegalStateException) {
        } finally {
            audioRecord = null
        }

        try {
            audioTrack?.stop()
            audioTrack?.release()
        } catch (_: IllegalStateException) {
        } finally {
            audioTrack = null
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            audioManager.clearCommunicationDevice()
        }

        @Suppress("DEPRECATION")
        audioManager.isBluetoothScoOn = false
        @Suppress("DEPRECATION")
        audioManager.stopBluetoothSco()
        audioManager.mode = AudioManager.MODE_NORMAL

        _isScoActive.value = false
        _connectedSpeaker.value?.let {
            _statusMessage.value = "CONNECTED ke ${it.name}"
        }
    }

    fun release() {
        stopNearbyScan()
        stopTalking()
        if (scoReceiverRegistered) {
            try {
                context.unregisterReceiver(scoStateReceiver)
            } catch (_: IllegalArgumentException) {
            }
            scoReceiverRegistered = false
        }
        if (scanReceiverRegistered) {
            try {
                context.unregisterReceiver(bluetoothScanReceiver)
            } catch (_: IllegalArgumentException) {
            }
            scanReceiverRegistered = false
        }
    }
}
