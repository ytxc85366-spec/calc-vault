package com.calcvault.app

import android.app.admin.DeviceAdminReceiver
import android.content.Context
import android.content.Intent

/**
 * Android DeviceAdminReceiver enabling DevicePolicyManager.setApplicationHidden()
 * when provisioned as Device Owner or Work Profile Owner.
 *
 * ADB provisioning example (on a device without accounts):
 *   adb shell dpm set-device-owner com.calcvault.app/.VaultDeviceAdminReceiver
 */
class VaultDeviceAdminReceiver : DeviceAdminReceiver() {
    override fun onEnabled(context: Context, intent: Intent) {
        super.onEnabled(context, intent)
    }

    override fun onDisabled(context: Context, intent: Intent) {
        super.onDisabled(context, intent)
    }
}
