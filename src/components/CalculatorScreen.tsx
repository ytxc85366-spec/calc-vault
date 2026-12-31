import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '../constants/theme';
import type { CalculatorHistoryEntry, VaultMode } from '../types';
import {
  INITIAL_CALC_STATE,
  applyPercent,
  applyUnary,
  clearCalculator,
  evaluateEquals,
  getLivePreview,
  inputBackspace,
  inputDecimal,
  inputDigit,
  inputOperator,
  toggleSign,
  type CalculatorState,
  type Operator,
} from '../utils/calculatorEngine';
import { setupRealPin, validatePinFormat, verifySecretPin } from '../services/authService';
import { CalculatorButton } from './CalculatorButton';

interface CalculatorScreenProps {
  isPinConfigured: boolean;
  hapticsEnabled: boolean;
  showPreview: boolean;
  onPinConfigured: () => void;
  onUnlock: (mode: VaultMode) => void;
}

type SetupStep = 'none' | 'choose' | 'confirm';

export function CalculatorScreen({
  isPinConfigured,
  hapticsEnabled,
  showPreview,
  onPinConfigured,
  onUnlock,
}: CalculatorScreenProps) {
  const [calc, setCalc] = useState<CalculatorState>(INITIAL_CALC_STATE);
  const [history, setHistory] = useState<CalculatorHistoryEntry[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [showScientific, setShowScientific] = useState(false);

  // Discreet first-time PIN setup directly inside the calculator
  const [setupStep, setSetupStep] = useState<SetupStep>(isPinConfigured ? 'none' : 'choose');
  const [pendingPin, setPendingPin] = useState<string>('');
  const [setupError, setSetupError] = useState<string | null>(null);

  const livePreview = useMemo(() => (showPreview ? getLivePreview(calc) : null), [calc, showPreview]);

  const isSetupActive = setupStep !== 'none';

  const handleDigit = (d: string) => {
    setSetupError(null);
    setCalc((prev) => inputDigit(prev, d));
  };

  const handleOperator = (op: Operator) => {
    setSetupError(null);
    setCalc((prev) => inputOperator(prev, op));
  };

  const handleEquals = async () => {
    // First-time setup flow
    if (isSetupActive) {
      const entered = calc.pinBuffer || calc.display;
      if (setupStep === 'choose') {
        const validationErr = validatePinFormat(entered);
        if (validationErr) {
          setSetupError(validationErr);
          if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
          return;
        }
        setPendingPin(entered);
        setSetupStep('confirm');
        setCalc(clearCalculator());
        if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        return;
      }

      if (setupStep === 'confirm') {
        if (entered !== pendingPin) {
          setSetupError('الرمزان غير متطابقين. أعد المحاولة من جديد.');
          setPendingPin('');
          setSetupStep('choose');
          setCalc(clearCalculator());
          if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
          return;
        }
        await setupRealPin(entered);
        setSetupStep('none');
        setPendingPin('');
        setCalc(clearCalculator());
        if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        onPinConfigured();
        onUnlock('real');
        return;
      }
    }

    // Normal mode: evaluate arithmetic & silently check secret/decoy PIN
    const result = evaluateEquals(calc);
    setCalc(result.state);

    if (result.historyEntry) {
      setHistory((prev) => [
        {
          id: `${Date.now()}`,
          expression: result.historyEntry!.expression,
          result: result.historyEntry!.result,
          timestamp: Date.now(),
        },
        ...prev.slice(0, 29),
      ]);
    }

    if (result.candidatePin) {
      const verification = await verifySecretPin(result.candidatePin);
      if (verification.status === 'unlocked') {
        if (hapticsEnabled) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
        setCalc(clearCalculator());
        onUnlock(verification.mode);
      } else if (verification.status === 'unconfigured') {
        setSetupStep('choose');
      }
      // On mismatch or locked cooldown: stay completely silent to preserve disguise!
    }
  };

  const displayFontSize =
    calc.display.length > 10 ? 40 : calc.display.length > 7 ? 52 : calc.display.length > 5 ? 64 : 76;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Top minimal utility strip — indistinguishable from a stock calculator */}
      <View style={styles.topStrip}>
        <Pressable
          onPress={() => setShowHistory(true)}
          style={styles.stripBtn}
          accessibilityLabel="سجل العمليات"
        >
          <Ionicons name="time-outline" size={20} color={COLORS.calcSubtleText} />
        </Pressable>
        <Pressable
          onPress={() => setShowScientific((v) => !v)}
          style={styles.stripBtn}
          accessibilityLabel="الوضع العلمي"
        >
          <Text style={[styles.stripText, showScientific && { color: COLORS.calcOpKey }]}>
            {showScientific ? 'علمي' : 'عادي'}
          </Text>
        </Pressable>
      </View>

      {/* First-time discreet setup banner (vanishes permanently once PIN is created) */}
      {isSetupActive && (
        <View style={styles.setupBanner}>
          <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.primary} />
          <View style={styles.setupBannerTextWrap}>
            <Text style={styles.setupTitle}>
              {setupStep === 'choose'
                ? 'إعداد رمز الخزنة السري'
                : 'أكّد رمزك السري'}
            </Text>
            <Text style={styles.setupSubtitle}>
              {setupStep === 'choose'
                ? 'أدخل 4 إلى 12 رقماً ثم اضغط (=). بعد ذلك ستبدو كآلة حاسبة عادية تماماً.'
                : 'أعد إدخال نفس الرمز ثم اضغط (=) للتأكيد والفتح.'}
            </Text>
            {setupError ? <Text style={styles.setupError}>{setupError}</Text> : null}
          </View>
        </View>
      )}

      {/* Display Area */}
      <View style={styles.displayArea}>
        <Text style={styles.expressionText} numberOfLines={1}>
          {calc.expression}
        </Text>
        <Text
          style={[styles.displayText, { fontSize: displayFontSize }]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {calc.display}
        </Text>
        <Text style={styles.previewText} numberOfLines={1}>
          {calc.error ? calc.error : livePreview ? `= ${livePreview}` : ' '}
        </Text>
      </View>

      {/* Optional compact scientific row */}
      {showScientific && (
        <View style={styles.sciRow}>
          <CalculatorButton
            label="√x"
            variant="sci"
            hapticsEnabled={hapticsEnabled}
            onPress={() => setCalc((p) => applyUnary(p, 'sqrt'))}
          />
          <CalculatorButton
            label="x²"
            variant="sci"
            hapticsEnabled={hapticsEnabled}
            onPress={() => setCalc((p) => applyUnary(p, 'square'))}
          />
          <CalculatorButton
            label="1/x"
            variant="sci"
            hapticsEnabled={hapticsEnabled}
            onPress={() => setCalc((p) => applyUnary(p, 'reciprocal'))}
          />
          <CalculatorButton
            label="⌫"
            variant="sci"
            hapticsEnabled={hapticsEnabled}
            onPress={() => setCalc((p) => inputBackspace(p))}
          />
        </View>
      )}

      {/* Keypad */}
      <View style={styles.keypad}>
        <View style={styles.row}>
          <CalculatorButton
            label={calc.display === '0' && !calc.operator ? 'AC' : 'C'}
            variant="fn"
            hapticsEnabled={hapticsEnabled}
            onPress={() => {
              setSetupError(null);
              setCalc(clearCalculator());
            }}
            onLongPress={() => setShowHistory(true)}
          />
          <CalculatorButton
            label="+/-"
            variant="fn"
            hapticsEnabled={hapticsEnabled}
            onPress={() => setCalc((p) => toggleSign(p))}
          />
          <CalculatorButton
            label="%"
            variant="fn"
            hapticsEnabled={hapticsEnabled}
            onPress={() => setCalc((p) => applyPercent(p))}
          />
          <CalculatorButton
            label="÷"
            variant="op"
            active={calc.operator === '÷' && calc.waitingForOperand}
            hapticsEnabled={hapticsEnabled}
            onPress={() => handleOperator('÷')}
          />
        </View>

        <View style={styles.row}>
          <CalculatorButton label="7" hapticsEnabled={hapticsEnabled} onPress={() => handleDigit('7')} />
          <CalculatorButton label="8" hapticsEnabled={hapticsEnabled} onPress={() => handleDigit('8')} />
          <CalculatorButton label="9" hapticsEnabled={hapticsEnabled} onPress={() => handleDigit('9')} />
          <CalculatorButton
            label="×"
            variant="op"
            active={calc.operator === '×' && calc.waitingForOperand}
            hapticsEnabled={hapticsEnabled}
            onPress={() => handleOperator('×')}
          />
        </View>

        <View style={styles.row}>
          <CalculatorButton label="4" hapticsEnabled={hapticsEnabled} onPress={() => handleDigit('4')} />
          <CalculatorButton label="5" hapticsEnabled={hapticsEnabled} onPress={() => handleDigit('5')} />
          <CalculatorButton label="6" hapticsEnabled={hapticsEnabled} onPress={() => handleDigit('6')} />
          <CalculatorButton
            label="-"
            variant="op"
            active={calc.operator === '-' && calc.waitingForOperand}
            hapticsEnabled={hapticsEnabled}
            onPress={() => handleOperator('-')}
          />
        </View>

        <View style={styles.row}>
          <CalculatorButton label="1" hapticsEnabled={hapticsEnabled} onPress={() => handleDigit('1')} />
          <CalculatorButton label="2" hapticsEnabled={hapticsEnabled} onPress={() => handleDigit('2')} />
          <CalculatorButton label="3" hapticsEnabled={hapticsEnabled} onPress={() => handleDigit('3')} />
          <CalculatorButton
            label="+"
            variant="op"
            active={calc.operator === '+' && calc.waitingForOperand}
            hapticsEnabled={hapticsEnabled}
            onPress={() => handleOperator('+')}
          />
        </View>

        <View style={styles.row}>
          <CalculatorButton
            label="0"
            wide
            hapticsEnabled={hapticsEnabled}
            onPress={() => handleDigit('0')}
          />
          <CalculatorButton
            label="."
            hapticsEnabled={hapticsEnabled}
            onPress={() => setCalc((p) => inputDecimal(p))}
          />
          <CalculatorButton
            label="="
            variant="op"
            hapticsEnabled={hapticsEnabled}
            onPress={handleEquals}
          />
        </View>
      </View>

      {/* Calculator History Modal */}
      <Modal
        visible={showHistory}
        transparent
        animationType="slide"
        onRequestClose={() => setShowHistory(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.historySheet}>
            <View style={styles.historyHeader}>
              <Text style={styles.historyTitle}>سجل العمليات</Text>
              <View style={{ flexDirection: 'row', gap: 14 }}>
                {history.length > 0 && (
                  <Pressable onPress={() => setHistory([])}>
                    <Text style={{ color: COLORS.danger, fontSize: 14 }}>مسح</Text>
                  </Pressable>
                )}
                <Pressable onPress={() => setShowHistory(false)}>
                  <Ionicons name="close" size={22} color={COLORS.text} />
                </Pressable>
              </View>
            </View>

            <ScrollView style={{ maxHeight: 320 }}>
              {history.length === 0 ? (
                <Text style={styles.emptyHistory}>لا توجد عمليات حسابية بعد</Text>
              ) : (
                history.map((item) => (
                  <Pressable
                    key={item.id}
                    style={styles.historyRow}
                    onPress={() => {
                      setCalc({
                        ...INITIAL_CALC_STATE,
                        display: item.result,
                      });
                      setShowHistory(false);
                    }}
                  >
                    <Text style={styles.historyExpr}>{item.expression}</Text>
                    <Text style={styles.historyRes}>= {item.result}</Text>
                  </Pressable>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.calcBg,
    paddingHorizontal: SPACING.md,
    justifyContent: 'flex-end',
  },
  topStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
    paddingTop: SPACING.xs,
  },
  stripBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: RADIUS.full,
  },
  stripText: {
    color: COLORS.calcSubtleText,
    fontSize: 13,
    fontWeight: '600',
  },
  setupBanner: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#111827',
    borderColor: '#24324E',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginTop: SPACING.sm,
    marginHorizontal: SPACING.xs,
  },
  setupBannerTextWrap: {
    flex: 1,
  },
  setupTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'right',
  },
  setupSubtitle: {
    color: COLORS.textMuted,
    fontSize: 12,
    textAlign: 'right',
    marginTop: 2,
    lineHeight: 18,
  },
  setupError: {
    color: COLORS.danger,
    fontSize: 12,
    textAlign: 'right',
    marginTop: 4,
    fontWeight: '600',
  },
  displayArea: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  expressionText: {
    color: COLORS.calcSubtleText,
    fontSize: 20,
    marginBottom: 4,
    fontVariant: ['tabular-nums'],
  },
  displayText: {
    color: COLORS.calcDisplayText,
    fontWeight: '300',
    fontVariant: ['tabular-nums'],
  },
  previewText: {
    color: COLORS.calcSubtleText,
    fontSize: 18,
    marginTop: 4,
    minHeight: 24,
    fontVariant: ['tabular-nums'],
  },
  sciRow: {
    flexDirection: 'row',
    marginBottom: 2,
  },
  keypad: {
    paddingBottom: SPACING.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  historySheet: {
    backgroundColor: '#15151A',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: SPACING.xl,
    paddingBottom: 34,
  },
  historyHeader: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  historyTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '700',
  },
  emptyHistory: {
    color: COLORS.calcSubtleText,
    textAlign: 'center',
    paddingVertical: 30,
    fontSize: 14,
  },
  historyRow: {
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#2A2A32',
    alignItems: 'flex-end',
  },
  historyExpr: {
    color: COLORS.calcSubtleText,
    fontSize: 14,
  },
  historyRes: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '500',
    marginTop: 2,
  },
});
