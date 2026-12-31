import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/theme';

/**
 * Rendered whenever the app leaves `active` state (background / app switcher)
 * while the vault is unlocked so private contents never appear in OS snapshots.
 */
export function PrivacyShield() {
  return (
    <View style={StyleSheet.absoluteFill}>
      <BlurView intensity={95} tint="dark" style={styles.container}>
        <View style={styles.badge}>
          <Ionicons name="calculator" size={38} color={COLORS.calcOpKey} />
        </View>
        <Text style={styles.title}>الحاسبة+</Text>
      </BlurView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.92)',
  },
  badge: {
    width: 78,
    height: 78,
    borderRadius: 22,
    backgroundColor: '#19191E',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#2E2E36',
  },
  title: {
    color: COLORS.calcDisplayText,
    fontSize: 18,
    fontWeight: '600',
  },
});
