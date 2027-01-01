package com.zoidan.progreso.connect

import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.BloodPressureRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.HeartRateVariabilityRmssdRecord
import androidx.health.connect.client.records.OxygenSaturationRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.RestingHeartRateRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.TotalCaloriesBurnedRecord
import kotlin.reflect.KClass

/** 79.0 · Un permiso de lectura por tipo de dato. Solo se piden los que la persona elige. */
class WearablePermissionManager {
    companion object {
        val TYPES: Map<String, KClass<out Record>> = linkedMapOf(
            "sleep" to SleepSessionRecord::class, "rhr" to RestingHeartRateRecord::class, "steps" to StepsRecord::class,
            "kcal" to TotalCaloriesBurnedRecord::class, "akcal" to ActiveCaloriesBurnedRecord::class,
            "ex" to ExerciseSessionRecord::class, "hr" to HeartRateRecord::class, "hrv" to HeartRateVariabilityRmssdRecord::class,
            "spo2" to OxygenSaturationRecord::class, "bp" to BloodPressureRecord::class
        )
        fun permission(key: String): String = HealthPermission.getReadPermission(TYPES.getValue(key))
        fun permissions(keys: Collection<String>): Set<String> = keys.filter { it in TYPES }.map { permission(it) }.toSet()
    }

    suspend fun granted(client: HealthConnectClient): Map<String, Boolean> {
        val g = client.permissionController.getGrantedPermissions()
        return TYPES.keys.associateWith { permission(it) in g }
    }

    suspend fun revokeAll(client: HealthConnectClient) = client.permissionController.revokeAllPermissions()
}
