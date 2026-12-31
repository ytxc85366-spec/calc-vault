import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING } from '../constants/theme';
import type { VaultMode, VaultSettings, VaultTab } from '../types';
import { FilesVaultScreen } from './FilesVaultScreen';
import { SecretsScreen } from './SecretsScreen';
import { PrivateBrowserScreen } from './PrivateBrowserScreen';
import { GamesAppsScreen } from './GamesAppsScreen';
import { VaultSettingsScreen } from './VaultSettingsScreen';

interface VaultHomeScreenProps {
  mode: VaultMode;
  settings: VaultSettings;
  onUpdateSettings: (next: VaultSettings) => void;
  onPanicLock: () => void;
}

const TABS: {
  id: VaultTab;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}[] = [
  { id: 'files', label: 'الملفات', icon: 'folder-outline', activeIcon: 'folder' },
  { id: 'secrets', label: 'الأسرار', icon: 'key-outline', activeIcon: 'key' },
  { id: 'browser', label: 'المتصفح', icon: 'globe-outline', activeIcon: 'globe' },
  { id: 'games', label: 'الألعاب', icon: 'game-controller-outline', activeIcon: 'game-controller' },
  { id: 'settings', label: 'الإعدادات', icon: 'settings-outline', activeIcon: 'settings' },
];

export function VaultHomeScreen({
  mode,
  settings,
  onUpdateSettings,
  onPanicLock,
}: VaultHomeScreenProps) {
  const [activeTab, setActiveTab] = useState<VaultTab>('files');

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.content}>
        {activeTab === 'files' && <FilesVaultScreen mode={mode} onPanicLock={onPanicLock} />}
        {activeTab === 'secrets' && <SecretsScreen mode={mode} onPanicLock={onPanicLock} />}
        {activeTab === 'browser' && <PrivateBrowserScreen onPanicLock={onPanicLock} />}
        {activeTab === 'games' && <GamesAppsScreen mode={mode} onPanicLock={onPanicLock} />}
        {activeTab === 'settings' && (
          <VaultSettingsScreen
            mode={mode}
            settings={settings}
            onUpdateSettings={onUpdateSettings}
            onPanicLock={onPanicLock}
          />
        )}
      </View>

      {/* Bottom Tab Bar (RTL visual order) */}
      <View style={styles.tabBar}>
        {[...TABS].reverse().map((tab) => {
          const active = activeTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => setActiveTab(tab.id)}
              style={styles.tabItem}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <Ionicons
                name={active ? tab.activeIcon : tab.icon}
                size={22}
                color={active ? COLORS.primary : COLORS.textMuted}
              />
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xs,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 4,
  },
  tabLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: COLORS.primary,
  },
});
