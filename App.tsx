import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, type AppStateStatus, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as ScreenCapture from 'expo-screen-capture';
import { CalculatorScreen } from './src/components/CalculatorScreen';
import { PrivacyShield } from './src/components/PrivacyShield';
import { VaultHomeScreen } from './src/screens/VaultHomeScreen';
import { getAuthState, getVaultSettings, saveVaultSettings } from './src/services/authService';
import { clearTemporaryPreviews } from './src/services/vaultStorage';
import { COLORS } from './src/constants/theme';
import { DEFAULT_VAULT_SETTINGS, type VaultMode, type VaultSettings } from './src/types';

export default function App() {
  const [ready, setReady] = useState(false);
  const [isPinConfigured, setIsPinConfigured] = useState(false);
  const [unlockedMode, setUnlockedMode] = useState<VaultMode | null>(null);
  const [settings, setSettings] = useState<VaultSettings>(DEFAULT_VAULT_SETTINGS);
  const [showPrivacyShield, setShowPrivacyShield] = useState(false);

  const backgroundTimestampRef = useRef<number | null>(null);

  useEffect(() => {
    Promise.all([getAuthState(), getVaultSettings()])
      .then(([auth, savedSettings]) => {
        setIsPinConfigured(auth.isConfigured);
        setSettings(savedSettings);
      })
      .finally(() => setReady(true));
  }, []);

  // Block screenshots / screen recording whenever the vault is unlocked and setting is enabled
  useEffect(() => {
    if (unlockedMode && settings.blockScreenshots) {
      ScreenCapture.preventScreenCaptureAsync('calc-vault-shield').catch(() => {});
    } else {
      ScreenCapture.allowScreenCaptureAsync('calc-vault-shield').catch(() => {});
    }
    return () => {
      ScreenCapture.allowScreenCaptureAsync('calc-vault-shield').catch(() => {});
    };
  }, [unlockedMode, settings.blockScreenshots]);

  const handlePanicLock = useCallback(() => {
    clearTemporaryPreviews();
    setUnlockedMode(null);
    setShowPrivacyShield(false);
  }, []);

  // Privacy Shield + Auto-lock on backgrounding
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'inactive' || nextState === 'background') {
        if (unlockedMode) {
          setShowPrivacyShield(true);
          if (settings.autoLockSeconds === 0) {
            handlePanicLock();
          } else {
            backgroundTimestampRef.current = Date.now();
          }
        }
      } else if (nextState === 'active') {
        setShowPrivacyShield(false);
        if (unlockedMode && backgroundTimestampRef.current !== null && settings.autoLockSeconds > 0) {
          const elapsedSec = (Date.now() - backgroundTimestampRef.current) / 1000;
          if (elapsedSec >= settings.autoLockSeconds) {
            handlePanicLock();
          }
        }
        backgroundTimestampRef.current = null;
      }
    });

    return () => subscription.remove();
  }, [unlockedMode, settings.autoLockSeconds, handlePanicLock]);

  const handleUpdateSettings = async (next: VaultSettings) => {
    setSettings(next);
    await saveVaultSettings(next);
  };

  if (!ready) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color={COLORS.calcOpKey} />
        <StatusBar style="light" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <View style={styles.root}>
        <StatusBar style="light" />
        {unlockedMode ? (
          <VaultHomeScreen
            mode={unlockedMode}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onPanicLock={handlePanicLock}
          />
        ) : (
          <CalculatorScreen
            isPinConfigured={isPinConfigured}
            hapticsEnabled={settings.hapticsEnabled}
            showPreview={settings.showCalculatorPreview}
            onPinConfigured={() => setIsPinConfigured(true)}
            onUnlock={(mode) => setUnlockedMode(mode)}
          />
        )}
        {showPrivacyShield && unlockedMode && <PrivacyShield />}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.calcBg },
  splash: {
    flex: 1,
    backgroundColor: COLORS.calcBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
