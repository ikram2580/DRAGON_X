package com.dragonx.signal

import java.util.Calendar
import java.util.TimeZone

enum class SignalPrediction {
    BIG,
    SMALL
}

data class SignalResult(
    val hashCode: String,
    val periodSuffix: Int,
    val pred: SignalPrediction,
    val singleNum: Int
)

object SignalEngine {
    const val SITE_BACKGROUND_URL = "https://neoxclub12.com/register?inviteCode=YJBB5BN"

    private val bigPool = intArrayOf(5, 6, 7, 8, 9)
    private val smallPool = intArrayOf(0, 1, 2, 3, 4)

    fun getPeriodAndResult(calendar: Calendar = Calendar.getInstance(TimeZone.getTimeZone("UTC"))): SignalResult {
        val utcHours = calendar.get(Calendar.HOUR_OF_DAY)
        val utcMinutes = calendar.get(Calendar.MINUTE) + 1
        val totalMinutes = utcHours * 60 + utcMinutes
        val periodSuffix = 10000 + totalMinutes
        val hashCode = periodSuffix.toString().padStart(6, '0')
        val seed = periodSuffix * 9301L + 49297L
        val rnd = (seed % 233280L) / 233280.0
        val pred = if (rnd < 0.5) SignalPrediction.BIG else SignalPrediction.SMALL
        val pool = if (pred == SignalPrediction.BIG) bigPool else smallPool
        val singleNum = pool[(periodSuffix * 13) % pool.size]
        return SignalResult(
            hashCode = hashCode,
            periodSuffix = periodSuffix,
            pred = pred,
            singleNum = singleNum
        )
    }

    fun formatFullPeriod(
        hashCode: String,
        calendar: Calendar = Calendar.getInstance(TimeZone.getTimeZone("UTC"))
    ): String {
        val yyyy = calendar.get(Calendar.YEAR)
        val mm = (calendar.get(Calendar.MONTH) + 1).toString().padStart(2, '0')
        val dd = calendar.get(Calendar.DAY_OF_MONTH).toString().padStart(2, '0')
        return "${yyyy}${mm}${dd}100${hashCode}"
    }
}
