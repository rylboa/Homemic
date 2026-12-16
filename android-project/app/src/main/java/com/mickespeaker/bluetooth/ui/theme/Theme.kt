package com.mickespeaker.bluetooth.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val DarkColors = darkColorScheme(
    primary = Color(0xFF3B82F6),
    onPrimary = Color.White,
    secondary = Color(0xFF10B981),
    onSecondary = Color.White,
    error = Color(0xFFEF4444),
    onError = Color.White,
    background = Color(0xFF0D0F14),
    onBackground = Color(0xFFF3F4F6),
    surface = Color(0xFF161A22),
    onSurface = Color(0xFFF3F4F6),
    surfaceVariant = Color(0xFF1F2530),
    onSurfaceVariant = Color(0xFF9CA3AF),
    outline = Color(0xFF2D3442)
)

@Composable
fun MicKeSpeakerTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = DarkColors,
        content = content
    )
}
