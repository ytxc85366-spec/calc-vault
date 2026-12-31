import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '../constants/theme';
import type { VaultMode, VaultSettings } from '../types';
import {
  changeRealPin,
  getAuthState,
  removeDecoyPin,
  setDecoyPin,
} from '../services/authService';
import { wipeVaultDirectory } from '../services/vaultStorage';
import { VaultHeader } from '../components/VaultHeader';

interface VaultSettingsScreenProps {
  mode: VaultMode;
  settings: VaultSettings;
  onUpdateSettings: (next: VaultSettings) => void;
  onPanicLock: () => void;
}

const LOCK_TIMEOUTS = [
  { label: 'فوراً', value: 0 },
  { label: '30 ث', value: 30 },
  { label: 'دقيقة', value: 60 },
  { label: '5 د', value: 300 },
];

export function VaultSettingsScreen({
  mode,
  settings,
  onUpdateSettings,
  onPanicLock,
}: VaultSettingsScreenProps) {
  const [hasDecoy, setHasDecoy] = useState(false);
  const [pinModal, setPinModal] = useState<'real' | 'decoy' | null>(null);
  const [pinValue, setPinValue] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');

  useEffect(() => {
    getAuthState().then((s) => setHasDecoy(s.hasDecoyPin));
  }, []);

  const submitPin = async () => {
    if (pinValue !== pinConfirm) {
      Alert.alert('خطأ', 'الرمزان غير متطابقين.');
      return;
    }
    try {
      if (pinModal === 'real') {
        await changeRealPin(pinValue);
        Alert.alert('تم التحديث', 'تم تغيير رمز الخزنة السري بنجاح.');
      } else if (pinModal === 'decoy') {
        await setDecoyPin(pinValue);
        setHasDecoy(true);
        Alert.alert(
          'تم التفعيل',
          'عند إدخال رمز التمويه في الآلة الحاسبة ستفتح خزنة منفصلة وفارغة لحماية بياناتك الحقيقية.',
        );
      }
      setPinModal(null);
      setPinValue('');
      setPinConfirm('');
    } catch (err) {
      Alert.alert('تعذّر الحفظ', err instanceof Error ? err.message : 'تحقق من صحة الرمز');
    }
  };

  const handleRemoveDecoy = () => {
    Alert.alert('إزالة رمز التمويه', 'سيتم تعطيل رمز الخزنة الوهمية. هل أنت متأكد؟', [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'إزالة',
        style: 'destructive',
        onPress: async () => {
          await removeDecoyPin();
          setHasDecoy(false);
        },
      },
    ]);
  };

  const handleWipeCurrentVault = () => {
    Alert.alert(
      'مسح جميع بيانات الخزنة',
      'سيتم حذف كل الملفات والملاحظات وكلمات السر المخزنة في هذا القسم نهائياً بدون إمكانية الاسترجاع.',
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'مسح نهائي',
          style: 'destructive',
          onPress: () => {
            wipeVaultDirectory(mode);
            Alert.alert('تم المسح', 'تم مسح بيانات هذا القسم بالكامل.');
          },
        },
      ],
    );
  };

  return (
    <View style={styles.container}>
      <VaultHeader
        title="إعدادات الأمان والتمويه"
        subtitle="التحكم في الرموز وحماية الخصوصية"
        onPanicLock={onPanicLock}
      />

      <ScrollView contentContainerStyle={styles.content}>
        {/* PIN Security Section (Hide real-pin controls inside Decoy mode to preserve stealth!) */}
        {mode === 'real' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>الرموز السرية والتمويه</Text>

            <Pressable
              onPress={() => {
                setPinValue('');
                setPinConfirm('');
                setPinModal('real');
              }}
              style={styles.row}
            >
              <Ionicons name="chevron-back" size={18} color={COLORS.textSubtle} />
              <View style={styles.rowText}>
                <Text style={styles.rowLabel}>تغيير رمز الخزنة الحقيقي</Text>
                <Text style={styles.rowSub}>4 إلى 12 رقماً متبوعاً بزر (=)</Text>
              </View>
              <View style={[styles.iconBox, { backgroundColor: COLORS.primarySoft }]}>
                <Ionicons name="key-outline" size={20} color={COLORS.primary} />
              </View>
            </Pressable>

            <Pressable
              onPress={() => {
                setPinValue('');
                setPinConfirm('');
                setPinModal('decoy');
              }}
              style={styles.row}
            >
              <Ionicons name="chevron-back" size={18} color={COLORS.textSubtle} />
              <View style={styles.rowText}>
                <Text style={styles.rowLabel}>
                  {hasDecoy ? 'تعديل رمز التمويه (Decoy PIN)' : 'تفعيل رمز التمويه (Decoy PIN)'}
                </Text>
                <Text style={styles.rowSub}>
                  {hasDecoy ? 'مفعّل — يفتح خزنة منفصلة بمفتاح تشفير مختلف' : 'يفتح خزنة فارغة عند الإكراه على الفتح'}
                </Text>
              </View>
              <View style={[styles.iconBox, { backgroundColor: COLORS.purpleSoft }]}>
                <Ionicons name="layers-outline" size={20} color={COLORS.purple} />
              </View>
            </Pressable>

            {hasDecoy && (
              <Pressable onPress={handleRemoveDecoy} style={styles.inlineDangerBtn}>
                <Text style={{ color: COLORS.danger, fontSize: 13, fontWeight: '600' }}>
                  تعطيل رمز التمويه
                </Text>
              </Pressable>
            )}
          </View>
        )}

        {/* Privacy Protection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>الحماية والخصوصية</Text>

          <View style={styles.row}>
            <Switch
              value={settings.blockScreenshots}
              onValueChange={(v) => onUpdateSettings({ ...settings, blockScreenshots: v })}
              trackColor={{ false: COLORS.border, true: COLORS.primary }}
            />
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>منع لقطات الشاشة وتسجيلها</Text>
              <Text style={styles.rowSub}>حظر تصوير المحتوى داخل الخزنة</Text>
            </View>
            <View style={[styles.iconBox, { backgroundColor: COLORS.accentSoft }]}>
              <Ionicons name="eye-off-outline" size={20} color={COLORS.accent} />
            </View>
          </View>

          <View style={styles.row}>
            <Switch
              value={settings.hapticsEnabled}
              onValueChange={(v) => onUpdateSettings({ ...settings, hapticsEnabled: v })}
              trackColor={{ false: COLORS.border, true: COLORS.primary }}
            />
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>اهتزاز أزرار الآلة الحاسبة</Text>
              <Text style={styles.rowSub}>استجابة لمسية عند الضغط</Text>
            </View>
            <View style={[styles.iconBox, { backgroundColor: COLORS.warningSoft }]}>
              <Ionicons name="phone-portrait-outline" size={20} color={COLORS.warning} />
            </View>
          </View>

          <View style={styles.row}>
            <Switch
              value={settings.showCalculatorPreview}
              onValueChange={(v) => onUpdateSettings({ ...settings, showCalculatorPreview: v })}
              trackColor={{ false: COLORS.border, true: COLORS.primary }}
            />
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>معاينة الناتج المباشرة</Text>
              <Text style={styles.rowSub}>إظهار نتيجة الحساب أثناء الكتابة</Text>
            </View>
            <View style={[styles.iconBox, { backgroundColor: COLORS.primarySoft }]}>
              <Ionicons name="calculator-outline" size={20} color={COLORS.primary} />
            </View>
          </View>

          <View style={{ paddingTop: SPACING.sm }}>
            <Text style={[styles.rowLabel, { marginBottom: 8 }]}>القفل التلقائي عند مغادرة التطبيق</Text>
            <View style={styles.timeoutRow}>
              {LOCK_TIMEOUTS.map((opt) => {
                const active = settings.autoLockSeconds === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => onUpdateSettings({ ...settings, autoLockSeconds: opt.value })}
                    style={[styles.timeoutChip, active && styles.timeoutChipActive]}
                  >
                    <Text style={[styles.timeoutText, active && { color: '#FFF' }]}>{opt.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* Danger Zone */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: COLORS.danger }]}>منطقة الخطر</Text>
          <Pressable onPress={handleWipeCurrentVault} style={styles.wipeBtn}>
            <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
            <Text style={{ color: COLORS.danger, fontWeight: '700', fontSize: 14 }}>
              مسح محتويات الخزنة الحالية نهائياً
            </Text>
          </Pressable>
        </View>

        <Text style={styles.footerInfo}>
          التشفير: AES-256-CBC + HMAC-SHA256 • اشتقاق الرمز: PBKDF2-SHA256{'\n'}
          لا يتم إرسال أي بيانات خارج جهازك إطلاقاً.
        </Text>
      </ScrollView>

      {/* PIN Modal */}
      <Modal visible={pinModal !== null} transparent animationType="fade" onRequestClose={() => setPinModal(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {pinModal === 'real' ? 'تعيين رمز جديد للخزنة' : 'تعيين رمز التمويه (Decoy PIN)'}
            </Text>
            <TextInput
              value={pinValue}
              onChangeText={setPinValue}
              placeholder="الرمز الجديد (4 إلى 12 رقماً)"
              placeholderTextColor={COLORS.textSubtle}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={12}
              style={styles.input}
              textAlign="center"
            />
            <TextInput
              value={pinConfirm}
              onChangeText={setPinConfirm}
              placeholder="تأكيد الرمز"
              placeholderTextColor={COLORS.textSubtle}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={12}
              style={styles.input}
              textAlign="center"
            />
            <View style={styles.modalBtns}>
              <Pressable onPress={() => setPinModal(null)} style={styles.cancelBtn}>
                <Text style={{ color: COLORS.textMuted, fontWeight: '600' }}>إلغاء</Text>
              </Pressable>
              <Pressable onPress={submitPin} style={styles.saveBtn}>
                <Text style={{ color: '#FFF', fontWeight: '700' }}>حفظ</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.lg, gap: 16, paddingBottom: 40 },
  section: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    gap: 12,
  },
  sectionTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700', textAlign: 'right' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  iconBox: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, alignItems: 'flex-end' },
  rowLabel: { color: COLORS.text, fontSize: 14, fontWeight: '600', textAlign: 'right' },
  rowSub: { color: COLORS.textMuted, fontSize: 12, textAlign: 'right', marginTop: 2 },
  inlineDangerBtn: { alignSelf: 'flex-end', paddingVertical: 4 },
  timeoutRow: { flexDirection: 'row-reverse', gap: 8 },
  timeoutChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  timeoutChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  timeoutText: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700' },
  wipeBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: 'rgba(255,90,110,0.35)',
  },
  footerInfo: {
    color: COLORS.textSubtle,
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 18,
  },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', padding: SPACING.xl },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
  },
  modalTitle: { color: COLORS.text, fontSize: 16, fontWeight: '700', textAlign: 'center', marginBottom: SPACING.md },
  input: {
    backgroundColor: COLORS.bg,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 12,
    color: COLORS.text,
    fontSize: 18,
    letterSpacing: 4,
    marginBottom: SPACING.sm,
  },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: SPACING.sm },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
  },
  saveBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
  },
});
