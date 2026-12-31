import { NativeModules, Platform } from 'react-native';
import type { AndroidHiderStatus, AndroidInstalledApp } from '../types';

/**
 * Safe bridge to the optional Android native AppHiderModule (included in native/android
 * and registered automatically via plugins/withAppHider.js during `expo prebuild`).
 *
 * Uses Android DevicePolicyManager.setApplicationHidden() which legitimately works
 * when the app is provisioned as Device Owner or Work Profile Owner.
 * On iOS, Expo Go, or non-provisioned Android devices, it gracefully returns status details.
 */
interface NativeAppHider {
  getHiderStatus(): Promise<{
    isDeviceOwner: boolean;
    isProfileOwner: boolean;
    isAdminActive: boolean;
    canHideApps: boolean;
  }>;
  getInstalledApps(): Promise<AndroidInstalledApp[]>;
  setApplicationHidden(packageName: string, hidden: boolean): Promise<boolean>;
  launchApp(packageName: string): Promise<boolean>;
}

const nativeModule: NativeAppHider | undefined = NativeModules.AppHiderModule;

export async function getAndroidHiderStatus(): Promise<AndroidHiderStatus> {
  if (Platform.OS !== 'android') {
    return {
      supported: false,
      platform: Platform.OS === 'ios' ? 'ios' : 'web',
      isDeviceOwner: false,
      isProfileOwner: false,
      isAdminActive: false,
      canHideApps: false,
      reason:
        'نظام iOS لا يسمح للتطبيقات الخارجية بإخفاء تطبيقات أخرى من الشاشة الرئيسية. يمكنك استخدام الألعاب المدمجة وحفظ الروابط المشفرة هنا.',
    };
  }

  if (!nativeModule) {
    return {
      supported: false,
      platform: 'android',
      isDeviceOwner: false,
      isProfileOwner: false,
      isAdminActive: false,
      canHideApps: false,
      reason:
        'يعمل التطبيق حالياً داخل Expo Go أو بدون الوحدة البرمجية الأصلية. لإتاحة إخفاء تطبيقات Android، قم ببناء التطبيق باستخدام Development Build / APK بعد تفعيل الإضافة المضمنة.',
    };
  }

  try {
    const status = await nativeModule.getHiderStatus();
    return {
      supported: true,
      platform: 'android',
      ...status,
      reason: status.canHideApps
        ? 'صلاحيات إخفاء التطبيقات مفعّلة عبر DevicePolicyManager.'
        : 'التطبيق مثبّت، لكنه يحتاج تفعيل صلاحية Device Owner أو Work Profile Owner لإخفاء تطبيقات أخرى من المشغّل.',
    };
  } catch (err) {
    return {
      supported: false,
      platform: 'android',
      isDeviceOwner: false,
      isProfileOwner: false,
      isAdminActive: false,
      canHideApps: false,
      reason: `تعذّر فحص صلاحيات النظام: ${err instanceof Error ? err.message : 'خطأ غير معروف'}`,
    };
  }
}

export async function listAndroidApps(): Promise<AndroidInstalledApp[]> {
  if (Platform.OS !== 'android' || !nativeModule) return [];
  try {
    return await nativeModule.getInstalledApps();
  } catch {
    return [];
  }
}

export async function toggleAndroidAppHidden(
  packageName: string,
  hidden: boolean,
): Promise<{ ok: boolean; error?: string }> {
  if (Platform.OS !== 'android' || !nativeModule) {
    return {
      ok: false,
      error: 'ميزة إخفاء تطبيقات النظام متاحة فقط على نسخة Android المبنية بصلاحية Device Owner / Work Profile.',
    };
  }
  try {
    const success = await nativeModule.setApplicationHidden(packageName, hidden);
    return success ? { ok: true } : { ok: false, error: 'رفض النظام تغيير حالة التطبيق.' };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذّر تعديل حالة إخفاء التطبيق.',
    };
  }
}

export async function launchAndroidApp(packageName: string): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeModule) return false;
  try {
    return await nativeModule.launchApp(packageName);
  } catch {
    return false;
  }
}
