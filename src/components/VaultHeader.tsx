import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '../constants/theme';

interface VaultHeaderProps {
  title: string;
  subtitle?: string;
  onPanicLock: () => void;
}

export function VaultHeader({ title, subtitle, onPanicLock }: VaultHeaderProps) {
  return (
    <View style={styles.header}>
      <Pressable
        onPress={onPanicLock}
        style={({ pressed }) => [styles.lockBtn, pressed && { opacity: 0.75 }]}
        accessibilityLabel="قفل فوري والعودة للآلة الحاسبة"
      >
        <Ionicons name="calculator-outline" size={18} color={COLORS.text} />
        <Text style={styles.lockText}>قفل</Text>
      </Pressable>

      <View style={styles.titleWrap}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  titleWrap: {
    flex: 1,
    alignItems: 'flex-end',
    marginLeft: SPACING.md,
  },
  title: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: '700',
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  lockBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.dangerSoft,
    borderColor: 'rgba(255,90,110,0.35)',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
  },
  lockText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
  },
});
