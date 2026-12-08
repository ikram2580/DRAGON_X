package com.dragonx.signal

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.ui.graphics.Color
import com.dragonx.signal.ui.DragonSignalScreen

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            MaterialTheme(
                colorScheme = darkColorScheme(
                    background = Color(0xFF09070A),
                    surface = Color(0xFF1A0B14),
                    primary = Color(0xFFF14E9B),
                    onPrimary = Color.White,
                    onBackground = Color(0xFFFFF6FA)
                )
            ) {
                DragonSignalScreen()
            }
        }
    }
}
