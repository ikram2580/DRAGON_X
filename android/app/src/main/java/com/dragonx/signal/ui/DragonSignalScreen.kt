package com.dragonx.signal.ui

import android.annotation.SuppressLint
import android.view.ViewGroup
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.viewmodel.compose.viewModel
import com.dragonx.signal.DragonSignalViewModel
import com.dragonx.signal.R
import com.dragonx.signal.SignalEngine
import kotlinx.coroutines.delay
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.random.Random

private data class FloatingBubble(
    var xRatio: Float,
    var yRatio: Float,
    val radius: Float,
    val speed: Float,
    val phase: Float
)

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun DragonSignalScreen(
    vm: DragonSignalViewModel = viewModel()
) {
    val state by vm.uiState.collectAsState()
    val density = LocalDensity.current

    BoxWithConstraints(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF09070A))
    ) {
        val screenWidthPx = with(density) { maxWidth.toPx() }
        val screenHeightPx = with(density) { maxHeight.toPx() }

        // 1. Embedded Background Website WebView
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { context ->
                WebView(context).apply {
                    layoutParams = ViewGroup.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    )
                    webViewClient = WebViewClient()
                    settings.javaScriptEnabled = true
                    settings.domStorageEnabled = true
                    setBackgroundColor(android.graphics.Color.parseColor("#09070A"))
                    loadUrl(SignalEngine.SITE_BACKGROUND_URL)
                }
            }
        )

        // 2. Atmospheric Rose Vignette + Animated Bubble Overlay
        AtmosphericBubblesOverlay()

        // 3. Draggable Rose Quartz Dragon HUD Panel
        val cardWidthDp = (maxWidth * 0.62f).coerceIn(240.dp, 290.dp)
        val cardWidthPx = with(density) { cardWidthDp.toPx() }
        val cardHeightPx = cardWidthPx * (970f / 800f)

        var hudOffsetX by remember(screenWidthPx) {
            mutableFloatStateOf(((screenWidthPx - cardWidthPx) / 2f).coerceAtLeast(8f))
        }
        var hudOffsetY by remember(screenHeightPx) {
            mutableFloatStateOf(((screenHeightPx - cardHeightPx) / 2f).coerceAtLeast(24f))
        }

        AnimatedVisibility(
            visible = state.isOpen,
            enter = fadeIn(tween(240)) + scaleIn(initialScale = 0.72f, animationSpec = tween(280)),
            exit = fadeOut(tween(200)) + scaleOut(targetScale = 0.55f, animationSpec = tween(200)),
            modifier = Modifier
                .offset { IntOffset(hudOffsetX.roundToInt(), hudOffsetY.roundToInt()) }
                .pointerInput(screenWidthPx, screenHeightPx) {
                    detectDragGestures { change, dragAmount ->
                        change.consume()
                        hudOffsetX = (hudOffsetX + dragAmount.x).coerceIn(
                            8f,
                            (screenWidthPx - cardWidthPx - 8f).coerceAtLeast(8f)
                        )
                        hudOffsetY = (hudOffsetY + dragAmount.y).coerceIn(
                            24f,
                            (screenHeightPx - cardHeightPx - 8f).coerceAtLeast(24f)
                        )
                    }
                }
        ) {
            DragonHudCard(
                cardWidthDp = cardWidthDp,
                displayedPeriod = state.displayedPeriod,
                displayedNumber = state.displayedNumber,
                isCharging = state.isCharging,
                revealKey = state.revealKey,
                onGenerate = { vm.triggerGenerate() },
                onClose = { vm.closeHud() }
            )
        }

        // 4. Draggable Floating Mascot Orb when minimized
        val orbSizePx = with(density) { 56.dp.toPx() }
        var orbOffsetX by remember(screenWidthPx) {
            mutableFloatStateOf((screenWidthPx - orbSizePx - 16f).coerceAtLeast(8f))
        }
        var orbOffsetY by remember(screenHeightPx) {
            mutableFloatStateOf((screenHeightPx - orbSizePx - 36f).coerceAtLeast(24f))
        }

        if (!state.isOpen) {
            DraggableReopenOrb(
                displayedNumber = state.displayedNumber,
                modifier = Modifier
                    .offset { IntOffset(orbOffsetX.roundToInt(), orbOffsetY.roundToInt()) }
                    .pointerInput(screenWidthPx, screenHeightPx) {
                        detectDragGestures { change, dragAmount ->
                            change.consume()
                            orbOffsetX = (orbOffsetX + dragAmount.x).coerceIn(
                                8f,
                                (screenWidthPx - orbSizePx - 8f).coerceAtLeast(8f)
                            )
                            orbOffsetY = (orbOffsetY + dragAmount.y).coerceIn(
                                24f,
                                (screenHeightPx - orbSizePx - 8f).coerceAtLeast(24f)
                            )
                        }
                    },
                onClick = { vm.reopenHud() }
            )
        }
    }
}

@Composable
private fun AtmosphericBubblesOverlay() {
    val bubbles = remember {
        List(26) {
            FloatingBubble(
                xRatio = Random.nextFloat(),
                yRatio = Random.nextFloat(),
                radius = Random.nextFloat() * 8f + 4f,
                speed = Random.nextFloat() * 0.0025f + 0.0012f,
                phase = Random.nextFloat() * 6.28f
            )
        }
    }
    var tick by remember { mutableStateOf(0f) }

    LaunchedEffect(Unit) {
        while (true) {
            delay(32L)
            tick += 0.08f
            bubbles.forEach { b ->
                b.yRatio -= b.speed
                if (b.yRatio < -0.05f) {
                    b.yRatio = 1.05f
                    b.xRatio = Random.nextFloat()
                }
            }
        }
    }

    Canvas(modifier = Modifier.fillMaxSize()) {
        drawRect(
            brush = Brush.radialGradient(
                colors = listOf(Color.Transparent, Color(0x8009070A)),
                center = Offset(size.width / 2f, size.height / 2f),
                radius = size.maxDimension * 0.72f
            )
        )
        bubbles.forEach { b ->
            val cx = (b.xRatio * size.width) + sin(tick + b.phase) * 14f
            val cy = b.yRatio * size.height
            drawCircle(
                color = Color(0x33FF74B8),
                radius = b.radius,
                center = Offset(cx, cy)
            )
            drawCircle(
                color = Color(0x99FF9ED0),
                radius = b.radius,
                center = Offset(cx, cy),
                style = Stroke(width = 1.2f)
            )
        }
    }
}

@Composable
private fun DragonHudCard(
    cardWidthDp: androidx.compose.ui.unit.Dp,
    displayedPeriod: String,
    displayedNumber: Int?,
    isCharging: Boolean,
    revealKey: Int,
    onGenerate: () -> Unit,
    onClose: () -> Unit
) {
    val infinite = rememberInfiniteTransition(label = "hudFloat")
    val floatY by infinite.animateFloat(
        initialValue = 0f,
        targetValue = -5f,
        animationSpec = infiniteRepeatable(
            animation = tween(2750),
            repeatMode = RepeatMode.Reverse
        ),
        label = "floatY"
    )
    val ringRotation by infinite.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(
            animation = tween(if (isCharging) 500 else 2000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "ringSpin"
    )

    Box(
        modifier = Modifier
            .width(cardWidthDp)
            .aspectRatio(800f / 970f)
            .offset(y = floatY.dp)
    ) {
        // Inner aperture HUD controls (placed neatly inside the dragon's open center window)
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(
                    start = cardWidthDp * 0.225f,
                    end = cardWidthDp * 0.215f,
                    top = cardWidthDp * (970f / 800f) * 0.185f,
                    bottom = cardWidthDp * (970f / 800f) * 0.165f
                ),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // Compact Upper-Left Period Tag
            val shortPeriod = if (displayedPeriod.length >= 4) displayedPeriod.takeLast(4) else "READY…"
            Row(
                modifier = Modifier
                    .align(Alignment.Start)
                    .clip(RoundedCornerShape(6.dp))
                    .background(
                        Brush.linearGradient(
                            listOf(Color(0xB82D1024), Color(0x9E5F1D46))
                        )
                    )
                    .border(1.dp, Color(0xA6F7B3D5), RoundedCornerShape(6.dp))
                    .padding(horizontal = 6.dp, vertical = 2.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Text(
                    text = "PERIOD",
                    fontSize = 6.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = 0.8.sp,
                    color = Color(0xFFFFD6E9)
                )
                Text(
                    text = shortPeriod,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.ExtraBold,
                    fontFamily = FontFamily.Monospace,
                    color = Color(0xFFFFF8F2)
                )
            }

            // Lighter, Smaller Center Signal Box (no top text, no direction badge)
            Box(
                modifier = Modifier
                    .fillMaxWidth(0.84f)
                    .height(88.dp)
                    .clip(RoundedCornerShape(13.dp))
                    .background(
                        Brush.radialGradient(
                            listOf(
                                Color(0x2EFFA8D7),
                                Color(0x57260F20),
                                Color(0x85100710)
                            )
                        )
                    )
                    .border(1.dp, Color(0x73FFCCE9), RoundedCornerShape(13.dp)),
                contentAlignment = Alignment.Center
            ) {
                // Rotating Rose Portal Ring
                Canvas(
                    modifier = Modifier
                        .size(66.dp)
                        .rotate(ringRotation)
                        .scale(if (isCharging) 1.08f else 1f)
                ) {
                    drawArc(
                        brush = Brush.sweepGradient(
                            listOf(Color.Transparent, Color(0xCCFF86CA), Color.White)
                        ),
                        startAngle = 0f,
                        sweepAngle = 140f,
                        useCenter = false,
                        style = Stroke(width = 2.2.dp.toPx())
                    )
                }

                // Result Ball or Idle Orb
                SignalBallGraphic(digit = displayedNumber, key = revealKey)
            }

            // Compact Lower Action Dock
            Row(
                modifier = Modifier.fillMaxWidth(0.9f),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Button(
                    onClick = onGenerate,
                    enabled = !isCharging,
                    contentPadding = PaddingValues(0.dp),
                    shape = CircleShape,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Color.Transparent,
                        disabledContainerColor = Color.Transparent
                    ),
                    modifier = Modifier
                        .weight(1f)
                        .height(30.dp)
                        .clip(CircleShape)
                        .background(
                            if (isCharging) {
                                Brush.verticalGradient(listOf(Color(0xFF52183A), Color(0xFF24091A)))
                            } else {
                                Brush.linearGradient(
                                    listOf(Color(0xFFFFD7EC), Color(0xFFF14E9B), Color(0xFF871C58))
                                )
                            }
                        )
                        .border(1.dp, Color(0xE6FFE5F2), CircleShape)
                ) {
                    Text(
                        text = when {
                            isCharging -> "✦ ..."
                            displayedNumber == null -> "✦ START »"
                            else -> "› NEXT »"
                        },
                        fontSize = 8.5.sp,
                        fontWeight = FontWeight.Black,
                        color = Color.White,
                        maxLines = 1
                    )
                }

                Button(
                    onClick = onClose,
                    contentPadding = PaddingValues(0.dp),
                    shape = CircleShape,
                    colors = ButtonDefaults.buttonColors(containerColor = Color.Transparent),
                    modifier = Modifier
                        .weight(1f)
                        .height(30.dp)
                        .clip(CircleShape)
                        .background(
                            Brush.linearGradient(listOf(Color(0xFF48203B), Color(0xFF170A19)))
                        )
                        .border(1.dp, Color(0xD9E8A5CC), CircleShape)
                ) {
                    Text(
                        text = "× CLOSE",
                        fontSize = 8.5.sp,
                        fontWeight = FontWeight.Black,
                        color = Color(0xFFFFF2F8),
                        maxLines = 1
                    )
                }
            }
        }

        // Rose Quartz Dragon Frame Overlay (non-clickable artwork layer)
        Image(
            painter = painterResource(id = R.drawable.rose_dragon),
            contentDescription = "Rose Quartz Dragon frame",
            contentScale = ContentScale.Fit,
            modifier = Modifier.fillMaxSize()
        )
    }
}

@Composable
private fun SignalBallGraphic(digit: Int?, key: Int) {
    val isGreen = digit != null && digit in listOf(1, 3, 7, 9)
    val isViolet = digit != null && digit in listOf(0, 5)
    val primaryColor = when {
        digit == null -> Color(0xFFBE2672)
        isGreen -> Color(0xFF20D694)
        isViolet -> Color(0xFFC350EF)
        else -> Color(0xFFFF4C61)
    }
    val darkColor = when {
        digit == null -> Color(0xFF380C26)
        isGreen -> Color(0xFF087C5C)
        isViolet -> Color(0xFF6920A7)
        else -> Color(0xFF9C102D)
    }

    var scale by remember(key) { mutableFloatStateOf(0.75f) }
    LaunchedEffect(key) {
        scale = 1.06f
        delay(120L)
        scale = 1f
    }

    Box(
        modifier = Modifier
            .size(48.dp)
            .scale(scale)
            .clip(CircleShape)
            .background(
                Brush.radialGradient(
                    colors = listOf(Color.White, primaryColor, darkColor)
                )
            )
            .border(1.5.dp, Color(0xCCFFE0F0), CircleShape),
        contentAlignment = Alignment.Center
    ) {
        if (digit != null) {
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .clip(CircleShape)
                    .background(Color(0xFFF7F8FB)),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = digit.toString(),
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Black,
                    color = primaryColor
                )
            }
        } else {
            Text(
                text = "₹",
                fontSize = 22.sp,
                fontWeight = FontWeight.Black,
                color = Color(0xFFFFF7FB)
            )
        }
    }
}

@Composable
private fun DraggableReopenOrb(
    displayedNumber: Int?,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    val infinite = rememberInfiniteTransition(label = "orbSpin")
    val spin by infinite.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(
            animation = tween(1800, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "spin"
    )
    val bob by infinite.animateFloat(
        initialValue = 0f,
        targetValue = -4f,
        animationSpec = infiniteRepeatable(
            animation = tween(1500),
            repeatMode = RepeatMode.Reverse
        ),
        label = "bob"
    )

    Box(
        modifier = modifier
            .size(56.dp)
            .offset(y = bob.dp)
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Canvas(
            modifier = Modifier
                .fillMaxSize()
                .rotate(spin)
        ) {
            drawCircle(
                brush = Brush.sweepGradient(
                    listOf(
                        Color.Transparent,
                        Color(0xFFFF5CA8),
                        Color(0xFFFFB8DC),
                        Color(0xFFFFF0F8),
                        Color.Transparent
                    )
                ),
                style = Stroke(width = 3.dp.toPx())
            )
        }

        Image(
            painter = painterResource(id = R.drawable.mascot),
            contentDescription = "DRAGON X Mascot",
            contentScale = ContentScale.Crop,
            modifier = Modifier
                .size(44.dp)
                .clip(CircleShape)
                .border(2.dp, Color(0xE6FFE0F0), CircleShape)
        )

        Box(
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .size(20.dp)
                .clip(CircleShape)
                .background(Brush.linearGradient(listOf(Color(0xFFFF86CA), Color(0xFFC41C6C))))
                .border(1.5.dp, Color(0xFFFFF0F8), CircleShape),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = displayedNumber?.toString() ?: "₹",
                fontSize = 11.sp,
                fontWeight = FontWeight.Black,
                color = Color.White
            )
        }
    }
}
