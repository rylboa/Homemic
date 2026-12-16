# Mic ke Speaker Bluetooth

Aplikasi Android **Kotlin & Jetpack Compose** untuk mengirim audio mikrofon HP ke speaker Bluetooth secara real-time melalui **Bluetooth SCO** (`AudioManager.MODE_IN_COMMUNICATION`, `startBluetoothSco()`, `AudioRecord`, dan `AudioTrack`).

## Fitur Utama

- **Connect Bluetooth** ke speaker aktif yang sudah di-pair dan menampilkan status **CONNECTED**.
- **Scan Bluetooth Terdekat** (`BluetoothAdapter.startDiscovery()` + RSSI `dBm` + pairing otomatis).
- **Tombol Besar `TAHAN UNTUK BICARA`** untuk mengaktifkan mic dan routing suara ke Bluetooth SCO.
- **Indikator Mic Hidup** (warna merah berkedip saat aktif) dan **Slider Volume Output**.
- Meminta izin runtime `BLUETOOTH_CONNECT`, `BLUETOOTH_SCAN`, `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS` (serta `ACCESS_FINE_LOCATION` pada Android 11 ke bawah).

## Cara Build APK Otomatis di GitHub Actions

1. Buat repository baru di GitHub.
2. Ekstrak file ZIP ini dan upload seluruh isi folder `MicKeSpeakerBluetooth/` (termasuk folder `.github/workflows/build-apk.yml`) ke branch `main` atau `master`.
3. Buka tab **Actions** di repository GitHub Anda.
4. Workflow **Build Android APK** akan berjalan otomatis (atau klik **Run workflow** untuk menjalankan manual).
5. Setelah selesai (status centang hijau), buka hasil run tersebut lalu unduh **MicKeSpeakerBluetooth-debug-apk** di bagian **Artifacts**.
6. Ekstrak artifact untuk mendapatkan file `app-debug.apk` dan instal di perangkat Android Anda.
