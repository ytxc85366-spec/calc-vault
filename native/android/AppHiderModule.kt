package com.calcvault.app

import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/**
 * React Native bridge exposing legitimate Android DevicePolicyManager APIs
 * to list installed apps, hide/unhide them from the launcher, and launch hidden apps.
 */
class AppHiderModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "AppHiderModule"

    private fun dpm(): DevicePolicyManager =
        reactContext.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager

    private fun adminComponent(): ComponentName =
        ComponentName(reactContext, VaultDeviceAdminReceiver::class.java)

    @ReactMethod
    fun getHiderStatus(promise: Promise) {
        try {
            val manager = dpm()
            val pkg = reactContext.packageName
            val isDeviceOwner = manager.isDeviceOwnerApp(pkg)
            val isProfileOwner = manager.isProfileOwnerApp(pkg)
            val isAdminActive = manager.isAdminActive(adminComponent())
            val map = Arguments.createMap().apply {
                putBoolean("isDeviceOwner", isDeviceOwner)
                putBoolean("isProfileOwner", isProfileOwner)
                putBoolean("isAdminActive", isAdminActive)
                putBoolean("canHideApps", isDeviceOwner || isProfileOwner)
            }
            promise.resolve(map)
        } catch (e: Exception) {
            promise.reject("STATUS_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getInstalledApps(promise: Promise) {
        try {
            val pm = reactContext.packageManager
            val manager = dpm()
            val canQueryHidden =
                manager.isDeviceOwnerApp(reactContext.packageName) ||
                manager.isProfileOwnerApp(reactContext.packageName)
            val admin = adminComponent()

            val apps = pm.getInstalledApplications(PackageManager.GET_META_DATA)
            val result = Arguments.createArray()

            for (info in apps) {
                if (info.packageName == reactContext.packageName) continue
                val isSystem = (info.flags and ApplicationInfo.FLAG_SYSTEM) != 0
                if (isSystem && pm.getLaunchIntentForPackage(info.packageName) == null) continue

                val isHidden = if (canQueryHidden) {
                    try {
                        manager.isApplicationHidden(admin, info.packageName)
                    } catch (_: Exception) {
                        false
                    }
                } else {
                    false
                }

                val item = Arguments.createMap().apply {
                    putString("packageName", info.packageName)
                    putString("appName", pm.getApplicationLabel(info).toString())
                    putBoolean("isHidden", isHidden)
                    putBoolean("isSystemApp", isSystem)
                }
                result.pushMap(item)
            }
            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("LIST_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun setApplicationHidden(packageName: String, hidden: Boolean, promise: Promise) {
        try {
            val manager = dpm()
            val admin = adminComponent()
            if (!manager.isDeviceOwnerApp(reactContext.packageName) &&
                !manager.isProfileOwnerApp(reactContext.packageName)
            ) {
                promise.reject(
                    "PERMISSION_DENIED",
                    "التطبيق ليس Device Owner أو Work Profile Owner."
                )
                return
            }
            val ok = manager.setApplicationHidden(admin, packageName, hidden)
            promise.resolve(ok)
        } catch (e: Exception) {
            promise.reject("HIDE_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun launchApp(packageName: String, promise: Promise) {
        try {
            val manager = dpm()
            val admin = adminComponent()
            // Unhide briefly if needed to launch, or rely on system intent
            val intent = reactContext.packageManager.getLaunchIntentForPackage(packageName)
            if (intent == null) {
                // If hidden by Device Owner, let the user know it must be unhidden first
                if (manager.isDeviceOwnerApp(reactContext.packageName) &&
                    manager.isApplicationHidden(admin, packageName)
                ) {
                    promise.reject("APP_HIDDEN", "أعد إظهار التطبيق مؤقتاً من القائمة لتشغيله.")
                    return
                }
                promise.resolve(false)
                return
            }
            intent.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
            reactContext.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("LAUNCH_ERROR", e.message, e)
        }
    }
}
