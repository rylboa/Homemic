import mainActivityRaw from '../../android-project/app/src/main/java/com/mickespeaker/bluetooth/MainActivity.kt?raw';
import audioManagerRaw from '../../android-project/app/src/main/java/com/mickespeaker/bluetooth/BluetoothAudioManager.kt?raw';
import themeRaw from '../../android-project/app/src/main/java/com/mickespeaker/bluetooth/ui/theme/Theme.kt?raw';
import manifestRaw from '../../android-project/app/src/main/AndroidManifest.xml?raw';
import appGradleRaw from '../../android-project/app/build.gradle.kts?raw';
import proguardRaw from '../../android-project/app/proguard-rules.pro?raw';
import rootGradleRaw from '../../android-project/build.gradle.kts?raw';
import settingsGradleRaw from '../../android-project/settings.gradle.kts?raw';
import gradlePropsRaw from '../../android-project/gradle.properties?raw';
import gradleWrapperPropsRaw from '../../android-project/gradle/wrapper/gradle-wrapper.properties?raw';
import githubWorkflowRaw from '../../android-project/.github/workflows/build-apk.yml?raw';
import gitignoreRaw from '../../android-project/.gitignore?raw';
import readmeRaw from '../../android-project/README.md?raw';

export interface ProjectFile {
  id: string;
  label: string;
  path: string;
  language: 'kotlin' | 'xml' | 'gradle' | 'yaml' | 'markdown' | 'config';
  summary: string;
  content: string;
}

export const ANDROID_PROJECT_FILES: ProjectFile[] = [
  {
    id: 'github-workflow',
    label: 'build-apk.yml',
    path: '.github/workflows/build-apk.yml',
    language: 'yaml',
    summary:
      'Workflow GitHub Actions untuk build APK debug & release otomatis menggunakan JDK 17, Android SDK, dan Gradle 8.10.2.',
    content: githubWorkflowRaw,
  },
  {
    id: 'main-activity',
    label: 'MainActivity.kt',
    path: 'app/src/main/java/com/mickespeaker/bluetooth/MainActivity.kt',
    language: 'kotlin',
    summary:
      'UI Jetpack Compose dark mode: permission launcher, CONNECT BLUETOOTH, SCAN BLUETOOTH TERDEKAT, status CONNECTED, indikator mic merah berkedip, TAHAN UNTUK BICARA, dan slider volume.',
    content: mainActivityRaw,
  },
  {
    id: 'audio-manager',
    label: 'BluetoothAudioManager.kt',
    path: 'app/src/main/java/com/mickespeaker/bluetooth/BluetoothAudioManager.kt',
    language: 'kotlin',
    summary:
      'Engine audio & Bluetooth Android: startDiscovery(), ACTION_FOUND, createBond(), MODE_IN_COMMUNICATION, startBluetoothSco(), AudioRecord, dan AudioTrack.',
    content: audioManagerRaw,
  },
  {
    id: 'manifest',
    label: 'AndroidManifest.xml',
    path: 'app/src/main/AndroidManifest.xml',
    language: 'xml',
    summary:
      'Deklarasi izin BLUETOOTH_CONNECT, BLUETOOTH_SCAN, RECORD_AUDIO, MODIFY_AUDIO_SETTINGS, serta ACCESS_FINE_LOCATION untuk Android 11 ke bawah.',
    content: manifestRaw,
  },
  {
    id: 'theme',
    label: 'Theme.kt',
    path: 'app/src/main/java/com/mickespeaker/bluetooth/ui/theme/Theme.kt',
    language: 'kotlin',
    summary: 'Material 3 darkColorScheme dengan kontras tinggi dan warna aksen biru serta merah indikator.',
    content: themeRaw,
  },
  {
    id: 'app-gradle',
    label: 'app/build.gradle.kts',
    path: 'app/build.gradle.kts',
    language: 'gradle',
    summary: 'Konfigurasi modul aplikasi Android dengan Jetpack Compose BOM, Material 3, dan Coroutines.',
    content: appGradleRaw,
  },
  {
    id: 'root-gradle',
    label: 'build.gradle.kts',
    path: 'build.gradle.kts',
    language: 'gradle',
    summary: 'Plugin Android Gradle & Kotlin Compose Compiler tingkat root.',
    content: rootGradleRaw,
  },
  {
    id: 'settings-gradle',
    label: 'settings.gradle.kts',
    path: 'settings.gradle.kts',
    language: 'gradle',
    summary: 'Konfigurasi repositori dan nama proyek MicKeSpeakerBluetooth.',
    content: settingsGradleRaw,
  },
  {
    id: 'gradle-props',
    label: 'gradle.properties',
    path: 'gradle.properties',
    language: 'gradle',
    summary: 'Properti AndroidX dan alokasi JVM Gradle.',
    content: gradlePropsRaw,
  },
  {
    id: 'gradle-wrapper',
    label: 'gradle-wrapper.properties',
    path: 'gradle/wrapper/gradle-wrapper.properties',
    language: 'config',
    summary: 'Konfigurasi distribusi Gradle 8.10.2 untuk Android Studio dan CI.',
    content: gradleWrapperPropsRaw,
  },
  {
    id: 'proguard',
    label: 'proguard-rules.pro',
    path: 'app/proguard-rules.pro',
    language: 'config',
    summary: 'Aturan R8/ProGuard untuk build APK release.',
    content: proguardRaw,
  },
  {
    id: 'gitignore',
    label: '.gitignore',
    path: '.gitignore',
    language: 'config',
    summary: 'Pengecualian direktori build dan cache Gradle untuk repository GitHub.',
    content: gitignoreRaw,
  },
  {
    id: 'readme',
    label: 'README.md',
    path: 'README.md',
    language: 'markdown',
    summary: 'Panduan lengkap upload ke GitHub dan unduh hasil build APK dari GitHub Actions.',
    content: readmeRaw,
  },
];
