# Pertahankan kelas aplikasi dan coroutine saat R8 aktif
-keep class com.mickespeaker.bluetooth.** { *; }
-dontwarn kotlinx.coroutines.**
