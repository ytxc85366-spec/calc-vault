const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withDangerousMod,
  withMainApplication,
} = require('expo/config-plugins');

/**
 * Expo Config Plugin that automatically copies the Android AppHider Kotlin module,
 * registers VaultDeviceAdminReceiver in AndroidManifest.xml, adds QUERY_ALL_PACKAGES
 * permission (for listing apps inside the vault), and registers AppHiderPackage in MainApplication.
 */
function withAppHider(config) {
  // 1. Add AndroidManifest receiver + permission
  config = withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults;
    const app = manifest.manifest.application?.[0];
    if (!app) return cfg;

    // Ensure QUERY_ALL_PACKAGES permission (needed on Android 11+ to list installed apps)
    const permissions = manifest.manifest['uses-permission'] || [];
    const hasQuery = permissions.some(
      (p) => p.$?.['android:name'] === 'android.permission.QUERY_ALL_PACKAGES',
    );
    if (!hasQuery) {
      permissions.push({
        $: { 'android:name': 'android.permission.QUERY_ALL_PACKAGES' },
      });
      manifest.manifest['uses-permission'] = permissions;
    }

    // Register VaultDeviceAdminReceiver
    const receivers = app.receiver || [];
    const alreadyAdded = receivers.some(
      (r) => r.$?.['android:name'] === '.VaultDeviceAdminReceiver',
    );
    if (!alreadyAdded) {
      receivers.push({
        $: {
          'android:name': '.VaultDeviceAdminReceiver',
          'android:permission': 'android.permission.BIND_DEVICE_ADMIN',
          'android:exported': 'true',
        },
        'meta-data': [
          {
            $: {
              'android:name': 'android.app.device_admin',
              'android:resource': '@xml/device_admin_policies',
            },
          },
        ],
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.app.action.DEVICE_ADMIN_ENABLED' } },
            ],
          },
        ],
      });
      app.receiver = receivers;
    }

    return cfg;
  });

  // 2. Register AppHiderPackage in MainApplication.kt
  config = withMainApplication(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (!src.includes('AppHiderPackage()')) {
      src = src.replace(
        'PackageList(this).packages.apply {',
        'PackageList(this).packages.apply {\n              add(AppHiderPackage())',
      );
      cfg.modResults.contents = src;
    }
    return cfg;
  });

  // 3. Copy Kotlin sources & XML policy into android/app/src/main/
  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const projectRoot = cfg.modRequest.projectRoot;
      const srcDir = path.join(projectRoot, 'native', 'android');
      const androidMain = path.join(projectRoot, 'android', 'app', 'src', 'main');
      const ktDest = path.join(androidMain, 'java', 'com', 'calcvault', 'app');
      const xmlDest = path.join(androidMain, 'res', 'xml');

      fs.mkdirSync(ktDest, { recursive: true });
      fs.mkdirSync(xmlDest, { recursive: true });

      for (const file of [
        'VaultDeviceAdminReceiver.kt',
        'AppHiderModule.kt',
        'AppHiderPackage.kt',
      ]) {
        const from = path.join(srcDir, file);
        if (fs.existsSync(from)) {
          fs.copyFileSync(from, path.join(ktDest, file));
        }
      }

      const xmlFrom = path.join(srcDir, 'device_admin_policies.xml');
      if (fs.existsSync(xmlFrom)) {
        fs.copyFileSync(xmlFrom, path.join(xmlDest, 'device_admin_policies.xml'));
      }

      return cfg;
    },
  ]);

  return config;
}

module.exports = withAppHider;
