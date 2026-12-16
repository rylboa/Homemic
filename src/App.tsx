import { Download } from 'lucide-react';
import { AndroidPhonePreview } from './components/AndroidPhonePreview';
import { CodeStudio } from './components/CodeStudio';
import { ANDROID_PROJECT_FILES } from './data/projectFiles';
import { createZipBlob } from './utils/zipBuilder';

const API_SPECIFICATIONS = [
  {
    feature: 'Mode & Routing SCO',
    api: 'AudioManager.MODE_IN_COMMUNICATION + startBluetoothSco()',
    detail:
      'Mengaktifkan jalur suara dua arah (HFP/SCO) ke speaker Bluetooth saat tombol TAHAN UNTUK BICARA ditekan, lalu mengembalikan ke MODE_NORMAL saat dilepas.',
  },
  {
    feature: 'Capture & Playback Real-time',
    api: 'AudioRecord -> ShortArray -> AudioTrack (MODE_STREAM)',
    detail:
      'Menangkap audio PCM 16-bit mono 16kHz dari VOICE_COMMUNICATION dan langsung mengalirkannya ke AudioTrack dengan kontrol gain volume.',
  },
  {
    feature: 'Scan & Koneksi Speaker Bluetooth',
    api: 'BluetoothAdapter.startDiscovery() + ACTION_FOUND + createBond()',
    detail:
      'Memindai speaker Bluetooth terdekat dengan kekuatan sinyal RSSI, menyandingkan perangkat baru (pairing), serta memeriksa speaker aktif yang sudah di-pair.',
  },
  {
    feature: 'Izin Runtime Android',
    api: 'BLUETOOTH_CONNECT · BLUETOOTH_SCAN · RECORD_AUDIO · MODIFY_AUDIO_SETTINGS',
    detail:
      'Dideklarasikan di AndroidManifest.xml dan diminta otomatis menggunakan ActivityResultContracts.RequestMultiplePermissions.',
  },
];

export default function App() {
  const handleDownloadZip = () => {
    const blob = createZipBlob(
      ANDROID_PROJECT_FILES.map((file) => ({
        path: `MicKeSpeakerBluetooth/${file.path}`,
        content: file.content,
      }))
    );

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'MicKeSpeakerBluetooth-Android.zip';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#0B0D12] text-zinc-100 flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/90 bg-[#0B0D12]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-base font-bold tracking-tight text-zinc-100 whitespace-nowrap shrink-0"
          >
            Mic ke Speaker Bluetooth
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-400">
            <a
              href="#preview-interaktif"
              className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
            >
              Preview Interaktif
            </a>
            <a
              href="#kode-kotlin"
              className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
            >
              Kode Kotlin
            </a>
            <a
              href="#spesifikasi-api"
              className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
            >
              Izin &amp; API
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleDownloadZip}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh Proyek ZIP</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 space-y-12">
        {/* Intro Strip */}
        <section className="max-w-3xl">
          <p className="text-xs font-medium text-zinc-400 mb-2">
            Kotlin · Jetpack Compose · Material 3 Dark · Android Studio Project
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-zinc-100 text-balance">
            Aplikasi Android Mic ke Speaker Bluetooth
          </h1>
          <p className="mt-3 text-sm sm:text-base text-zinc-400 leading-relaxed">
            Uji langsung simulasi antarmuka dark mode di sebelah kiri atau ekspor seluruh kode
            sumber Kotlin dan Jetpack Compose di sebelah kanan ke Android Studio.
          </p>
        </section>

        {/* Primary 2-Column Workspace */}
        <section
          id="preview-interaktif"
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
        >
          <div className="lg:col-span-5">
            <AndroidPhonePreview />
          </div>

          <div className="lg:col-span-7">
            <CodeStudio />
          </div>
        </section>

        {/* API & Permission Architecture Summary */}
        <section
          id="spesifikasi-api"
          className="border-t border-zinc-800/80 pt-10 pb-6"
        >
          <div className="mb-6">
            <h2 className="text-xl font-bold text-zinc-100">
              Implementasi API Audio &amp; Izin Android
            </h2>
            <p className="text-sm text-zinc-400 mt-1">
              Seluruh komponen inti yang diterapkan di dalam file Kotlin dan AndroidManifest.xml.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {API_SPECIFICATIONS.map((item) => (
              <div
                key={item.feature}
                className="rounded-xl bg-[#11141B] border border-zinc-800 p-5"
              >
                <h3 className="text-sm font-bold text-zinc-100">{item.feature}</h3>
                <div className="mt-1.5 text-xs font-mono text-blue-400 break-words">
                  {item.api}
                </div>
                <p className="mt-2.5 text-sm text-zinc-400 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* GitHub Actions APK Build Guide */}
        <section className="border-t border-zinc-800/80 pt-10 pb-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="text-xl font-bold text-zinc-100">
                Build APK Otomatis di GitHub Actions
              </h2>
              <p className="text-sm text-zinc-400 mt-1">
                Paket ZIP sudah menyertakan workflow{' '}
                <span className="font-mono text-zinc-300">.github/workflows/build-apk.yml</span>{' '}
                siap compile tanpa perlu Android Studio.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadZip}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh Source Code + Workflow ZIP</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="rounded-xl bg-[#11141B] border border-zinc-800 p-5">
              <div className="text-xs font-mono text-blue-400 mb-1.5">01. Ekstrak &amp; Push</div>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Unduh file ZIP lalu upload seluruh isi folder{' '}
                <span className="font-mono text-zinc-300">MicKeSpeakerBluetooth/</span> ke root
                repository GitHub Anda di branch{' '}
                <span className="font-mono text-zinc-300">main</span>.
              </p>
            </div>
            <div className="rounded-xl bg-[#11141B] border border-zinc-800 p-5">
              <div className="text-xs font-mono text-blue-400 mb-1.5">02. Jalankan Actions</div>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Buka tab <span className="text-zinc-200 font-medium">Actions</span> di GitHub.
                Workflow <span className="text-zinc-200 font-medium">Build Android APK</span>{' '}
                otomatis menyiapkan JDK 17, Android SDK, dan Gradle 8.10.2.
              </p>
            </div>
            <div className="rounded-xl bg-[#11141B] border border-zinc-800 p-5">
              <div className="text-xs font-mono text-blue-400 mb-1.5">03. Unduh File APK</div>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Setelah selesai, unduh{' '}
                <span className="font-mono text-zinc-300">MicKeSpeakerBluetooth-debug-apk</span>{' '}
                di bagian <span className="text-zinc-200 font-medium">Artifacts</span> dan instal{' '}
                <span className="font-mono text-zinc-300">app-debug.apk</span> ke HP Android.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
