package com.dragonx.signal

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class DragonHudState(
    val isOpen: Boolean = true,
    val isCharging: Boolean = false,
    val isRevealed: Boolean = false,
    val revealKey: Int = 0,
    val displayedPeriod: String = "",
    val displayedNumber: Int? = null
)

class DragonSignalViewModel : ViewModel() {

    private val _uiState = MutableStateFlow(
        DragonHudState(
            displayedPeriod = SignalEngine.formatFullPeriod(
                SignalEngine.getPeriodAndResult().hashCode
            )
        )
    )
    val uiState: StateFlow<DragonHudState> = _uiState.asStateFlow()

    init {
        viewModelScope.launch {
            while (true) {
                delay(3000L)
                val result = SignalEngine.getPeriodAndResult()
                val fullPeriod = SignalEngine.formatFullPeriod(result.hashCode)
                _uiState.update { state ->
                    if (state.displayedNumber == null || state.displayedPeriod != fullPeriod) {
                        state.copy(displayedPeriod = fullPeriod)
                    } else {
                        state
                    }
                }
            }
        }
    }

    fun triggerGenerate() {
        if (_uiState.value.isCharging) return
        _uiState.update { it.copy(isCharging = true, isRevealed = false) }
        viewModelScope.launch {
            delay(660L)
            val result = SignalEngine.getPeriodAndResult()
            val fullPeriod = SignalEngine.formatFullPeriod(result.hashCode)
            _uiState.update { state ->
                state.copy(
                    isCharging = false,
                    isRevealed = true,
                    revealKey = state.revealKey + 1,
                    displayedPeriod = fullPeriod,
                    displayedNumber = result.singleNum
                )
            }
        }
    }

    fun closeHud() {
        _uiState.update { it.copy(isOpen = false) }
    }

    fun reopenHud() {
        _uiState.update { it.copy(isOpen = true) }
    }
}
