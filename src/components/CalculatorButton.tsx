import React from 'react';
import { Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { COLORS } from '../constants/theme';

export type CalcButtonVariant = 'num' | 'fn' | 'op' | 'sci';

interface CalculatorButtonProps {
  label: string;
  onPress: () => void;
  onLongPress?: () => void;
  variant?: CalcButtonVariant;
  active?: boolean;
  wide?: boolean;
  hapticsEnabled?: boolean;
  style?: ViewStyle;
}

export function CalculatorButton({
  label,
  onPress,
  onLongPress,
  variant = 'num',
  active = false,
  wide = false,
  hapticsEnabled = true,
  style,
}: CalculatorButtonProps) {
  const handlePress = () => {
    if (hapticsEnabled) {
      Haptics.impactAsync(
        variant === 'op' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light,
      ).catch(() => {});
    }
    onPress();
  };

  const getBg = (pressed: boolean): string => {
    if (variant === 'op') {
      if (active) return COLORS.calcOpKeyActive;
      return pressed ? '#FFB84D' : COLORS.calcOpKey;
    }
    if (variant === 'fn') {
      return pressed ? '#C8C8C8' : COLORS.calcFnKey;
    }
    if (variant === 'sci') {
      return pressed ? '#25252D' : COLORS.calcSciKey;
    }
    return pressed ? COLORS.calcNumKeyPressed : COLORS.calcNumKey;
  };

  const textColor =
    variant === 'op' && active
      ? COLORS.calcOpKeyTextActive
      : variant === 'fn'
        ? COLORS.calcFnKeyText
        : COLORS.calcDisplayText;

  return (
    <Pressable
      onPress={handlePress}
      onLongPress={onLongPress}
      delayLongPress={450}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.base,
        variant === 'sci' && styles.sci,
        wide && styles.wide,
        { backgroundColor: getBg(pressed) },
        style,
      ]}
    >
      <Text
        style={[
          styles.label,
          variant === 'fn' && styles.fnLabel,
          variant === 'op' && styles.opLabel,
          variant === 'sci' && styles.sciLabel,
          { color: textColor },
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    margin: 5,
  },
  wide: {
    flex: 2.15,
    aspectRatio: undefined,
    alignItems: 'flex-start',
    paddingLeft: 28,
  },
  sci: {
    aspectRatio: undefined,
    height: 44,
    borderRadius: 14,
  },
  label: {
    fontSize: 30,
    fontWeight: '400',
    includeFontPadding: false,
  },
  fnLabel: {
    fontSize: 23,
    fontWeight: '500',
  },
  opLabel: {
    fontSize: 34,
    fontWeight: '400',
  },
  sciLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: COLORS.calcSubtleText,
  },
});
