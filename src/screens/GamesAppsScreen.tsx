import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Linking,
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
import type {
  AndroidHiderStatus,
  AndroidInstalledApp,
  HiddenAppShortcut,
  VaultMode,
} from '../types';
import {
  deleteAppShortcut,
  listAppShortcuts,
  saveAppShortcut,
} from '../services/secretsService';
import {
  getAndroidHiderStatus,
  launchAndroidApp,
  listAndroidApps,
  toggleAndroidAppHidden,
} from '../services/appsService';
import { VaultHeader } from '../components/VaultHeader';
import { TicTacToeGame } from '../components/games/TicTacToeGame';
import { MemoryMatchGame } from '../components/games/MemoryMatchGame';
import { Game2048 } from '../components/games/Game2048';

interface GamesAppsScreenProps {
  mode: VaultMode;
  onPanicLock: () => void;
}

type ActiveGame = 'ttt' | 'memory' | '2048' | null;

const BUILT_IN_GAMES = [
  { id: '2048' as const, name: '2048', desc: 'لعبة دمج الأرقام السريعة', emoji: '🔢', color: COLORS.primary },
  { id: 'memory' as const, name: 'تطابق الذاكرة', desc: 'اختبر تركيزك وسرعتك', emoji: '🧠', color: COLORS.accent },
  { id: 'ttt' as const, name: 'إكس أو (X/O)', desc: 'تحدَّ الذكاء الاصطناعي', emoji: '⭕', color: COLORS.warning },
];

export function GamesAppsScreen({ mode, onPanicLock }: GamesAppsScreenProps) {
  const [subTab, setSubTab] = useState<'games' | 'android'>('games');
  const [activeGame, setActiveGame] = useState<ActiveGame>(null);
  const [shortcuts, setShortcuts] = useState<HiddenAppShortcut[]>([]);
  const [addModal, setAddModal] = useState(false);

  // Add shortcut fields
  const [scName, setScName] = useState('');
  const [scTarget, setScTarget] = useState('');
  const [scEmoji, setScEmoji] = useState('🎮');
  const [scType, setScType] = useState<'game' | 'app' | 'web'>('game');

  // Android DevicePolicyManager state
  const [hiderStatus, setHiderStatus] = useState<AndroidHiderStatus | null>(null);
  const [installedApps, setInstalledApps] = useState<AndroidInstalledApp[]>([]);
  const [appSearch, setAppSearch] = useState('');

  const loadData = useCallback(async () => {
    const [sc, status] = await Promise.all([
      listAppShortcuts(mode),
      getAndroidHiderStatus(),
    ]);
    setShortcuts(sc);
    setHiderStatus(status);
    if (status.supported) {
      setInstalledApps(await listAndroidApps());
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddShortcut = async () => {
    if (!scName.trim() || !scTarget.trim()) {
      Alert.alert('بيانات ناقصة', 'أدخل الاسم والرابط أو اسم الحزمة.');
      return;
    }
    const next = await saveAppShortcut(mode, {
      name: scName.trim(),
      type: scType,
      target: scTarget.trim(),
      iconEmoji: scEmoji.trim() || '🎮',
    });
    setShortcuts(next);
    setAddModal(false);
    setScName('');
    setScTarget('');
  };

  const openShortcut = async (sc: HiddenAppShortcut) => {
    try {
      const supported = await Linking.canOpenURL(sc.target);
      if (supported) {
        await Linking.openURL(sc.target);
      } else {
        Alert.alert('تعذّر الفتح', `لا يمكن فتح "${sc.target}" مباشرة. تأكد من صحة الرابط أو اسم المخطط (Deep Link).`);
      }
    } catch {
      Alert.alert('خطأ', 'تعذّر فتح الاختصار.');
    }
  };

  const handleToggleHidden = async (app: AndroidInstalledApp, hide: boolean) => {
    const res = await toggleAndroidAppHidden(app.packageName, hide);
    if (!res.ok) {
      Alert.alert('تعذّر إخفاء التطبيق', res.error || 'تأكد من صلاحية Device Owner.');
      return;
    }
    setInstalledApps((prev) =>
      prev.map((a) => (a.packageName === app.packageName ? { ...a, isHidden: hide } : a)),
    );
  };

  const filteredApps = appSearch.trim()
    ? installedApps.filter(
        (a) =>
          a.appName.toLowerCase().includes(appSearch.toLowerCase()) ||
          a.packageName.toLowerCase().includes(appSearch.toLowerCase()),
      )
    : installedApps;

  return (
    <View style={styles.container}>
      <VaultHeader
        title="الألعاب والتطبيقات المخفية"
        subtitle="ألعاب مدمجة + روابط مشفرة + وحدة Android"
        onPanicLock={onPanicLock}
      />

      <View style={styles.segmentWrap}>
        <Pressable
          onPress={() => setSubTab('android')}
          style={[styles.segBtn, subTab === 'android' && styles.segBtnActive]}
        >
          <Ionicons name="logo-android" size={16} color={subTab === 'android' ? '#FFF' : COLORS.textMuted} />
          <Text style={[styles.segText, subTab === 'android' && styles.segTextActive]}>
            إخفاء تطبيقات Android
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setSubTab('games')}
          style={[styles.segBtn, subTab === 'games' && styles.segBtnActive]}
        >
          <Ionicons name="game-controller-outline" size={16} color={subTab === 'games' ? '#FFF' : COLORS.textMuted} />
          <Text style={[styles.segText, subTab === 'games' && styles.segTextActive]}>
            ألعاب واختصارات
          </Text>
        </Pressable>
      </View>

      {subTab === 'games' ? (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <Text style={styles.sectionTitle}>ألعاب مدمجة داخل الخزنة (تعمل بدون إنترنت)</Text>
          <View style={styles.gamesGrid}>
            {BUILT_IN_GAMES.map((g) => (
              <Pressable
                key={g.id}
                onPress={() => setActiveGame(g.id)}
                style={styles.gameCard}
              >
                <View style={[styles.gameIcon, { backgroundColor: `${g.color}22` }]}>
                  <Text style={{ fontSize: 28 }}>{g.emoji}</Text>
                </View>
                <Text style={styles.gameName}>{g.name}</Text>
                <Text style={styles.gameDesc}>{g.desc}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.sectionHeaderRow}>
            <Pressable onPress={() => setAddModal(true)} style={styles.smallAddBtn}>
              <Ionicons name="add" size={16} color="#FFF" />
              <Text style={{ color: '#FFF', fontSize: 12, fontWeight: '700' }}>إضافة اختصار</Text>
            </Pressable>
            <Text style={styles.sectionTitle}>روابط الألعاب والتطبيقات المحفوظة</Text>
          </View>

          {shortcuts.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>
                احفظ هنا روابط ألعاب الويب أو الـ Deep Links الخاصة بتطبيقاتك وألعابك مشفّرة داخل الخزنة.
              </Text>
            </View>
          ) : (
            shortcuts.map((sc) => (
              <Pressable
                key={sc.id}
                onPress={() => openShortcut(sc)}
                style={styles.shortcutCard}
              >
                <Pressable
                  onPress={async () => setShortcuts(await deleteAppShortcut(mode, sc.id))}
                  style={{ padding: 6 }}
                >
                  <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                </Pressable>
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                  <Text style={styles.shortcutName}>{sc.name}</Text>
                  <Text style={styles.shortcutTarget} numberOfLines={1}>
                    {sc.target}
                  </Text>
                </View>
                <Text style={{ fontSize: 26 }}>{sc.iconEmoji}</Text>
              </Pressable>
            ))
          )}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Status Card */}
          <View style={[
            styles.statusCard,
            hiderStatus?.canHideApps
              ? { borderColor: COLORS.accent, backgroundColor: COLORS.accentSoft }
              : { borderColor: COLORS.warning, backgroundColor: COLORS.warningSoft },
          ]}>
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
              <Ionicons
                name={hiderStatus?.canHideApps ? 'shield-checkmark' : 'information-circle'}
                size={22}
                color={hiderStatus?.canHideApps ? COLORS.accent : COLORS.warning}
              />
              <Text style={styles.statusTitle}>
                {hiderStatus?.canHideApps
                  ? 'صلاحية إخفاء التطبيقات مفعّلة'
                  : 'تتطلب صلاحية Android متقدمة'}
              </Text>
            </View>
            <Text style={styles.statusDesc}>{hiderStatus?.reason}</Text>
          </View>

          {/* Honest Technical Setup Instructions */}
          <View style={styles.guideCard}>
            <Text style={styles.guideTitle}>كيف يعمل إخفاء تطبيقات Android الحقيقي؟</Text>
            <Text style={styles.guideLine}>
              يستخدم هذا التطبيق واجهة النظام الرسمية DevicePolicyManager.setApplicationHidden() لإخفاء التطبيقات والألعاب من الشاشة الرئيسية بالكامل وإظهارها مجدداً من داخل الخزنة.
            </Text>
            <View style={styles.codeBox}>
              <Text style={styles.codeText}>
                adb shell dpm set-device-owner com.calcvault.app/.VaultDeviceAdminReceiver
              </Text>
            </View>
            <Text style={styles.guideHint}>
              ملاحظة: يمكن تفعيل Device Owner على جهاز مُعاد ضبطه أو بدون حسابات، أو استخدام وضع Work Profile. الوحدة البرمجية Kotlin مرفقة جاهزة داخل المشروع في المجلد native/android/.
            </Text>
          </View>

          {hiderStatus?.supported && installedApps.length > 0 && (
            <>
              <TextInput
                value={appSearch}
                onChangeText={setAppSearch}
                placeholder="ابحث عن تطبيق أو لعبة..."
                placeholderTextColor={COLORS.textSubtle}
                style={styles.input}
                textAlign="right"
              />
              {filteredApps.map((app) => (
                <View key={app.packageName} style={styles.appRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    {app.isHidden && (
                      <Pressable
                        onPress={() => launchAndroidApp(app.packageName)}
                        style={styles.openHiddenBtn}
                      >
                        <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '700' }}>فتح</Text>
                      </Pressable>
                    )}
                    <Switch
                      value={app.isHidden}
                      onValueChange={(v) => handleToggleHidden(app, v)}
                      trackColor={{ false: COLORS.border, true: COLORS.accent }}
                    />
                  </View>
                  <View style={{ flex: 1, alignItems: 'flex-end' }}>
                    <Text style={styles.appName}>{app.appName}</Text>
                    <Text style={styles.appPkg} numberOfLines={1}>{app.packageName}</Text>
                  </View>
                </View>
              ))}
            </>
          )}
        </ScrollView>
      )}

      {/* Playable Game Modal */}
      <Modal
        visible={activeGame !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setActiveGame(null)}
      >
        <View style={styles.modalBg}>
          <View style={styles.gameModalCard}>
            <View style={styles.gameModalHeader}>
              <Pressable onPress={() => setActiveGame(null)}>
                <Ionicons name="close" size={24} color={COLORS.text} />
              </Pressable>
              <Text style={styles.modalTitle}>
                {BUILT_IN_GAMES.find((g) => g.id === activeGame)?.name}
              </Text>
            </View>
            {activeGame === 'ttt' && <TicTacToeGame />}
            {activeGame === 'memory' && <MemoryMatchGame />}
            {activeGame === '2048' && <Game2048 />}
          </View>
        </View>
      </Modal>

      {/* Add Shortcut Modal */}
      <Modal visible={addModal} transparent animationType="fade" onRequestClose={() => setAddModal(false)}>
        <View style={styles.modalBg}>
          <View style={styles.gameModalCard}>
            <Text style={[styles.modalTitle, { textAlign: 'right', marginBottom: SPACING.md }]}>
              إضافة اختصار لعبة أو تطبيق
            </Text>
            <TextInput
              value={scName}
              onChangeText={setScName}
              placeholder="الاسم (مثال: لعبة الشطرنج)"
              placeholderTextColor={COLORS.textSubtle}
              style={styles.input}
              textAlign="right"
            />
            <TextInput
              value={scTarget}
              onChangeText={setScTarget}
              placeholder="الرابط أو Deep Link (مثال: https://...)"
              placeholderTextColor={COLORS.textSubtle}
              style={styles.input}
              autoCapitalize="none"
              textAlign="left"
            />
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: SPACING.sm }}>
              {(['game', 'app', 'web'] as const).map((t) => (
                <Pressable
                  key={t}
                  onPress={() => setScType(t)}
                  style={[styles.typeChip, scType === t && { backgroundColor: COLORS.primary }]}
                >
                  <Text style={{ color: '#FFF', fontSize: 12, fontWeight: '600' }}>
                    {t === 'game' ? 'لعبة' : t === 'app' ? 'تطبيق' : 'ويب'}
                  </Text>
                </Pressable>
              ))}
              <TextInput
                value={scEmoji}
                onChangeText={setScEmoji}
                style={[styles.input, { width: 52, marginBottom: 0, textAlign: 'center', fontSize: 18 }]}
                maxLength={2}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable onPress={() => setAddModal(false)} style={styles.cancelBtn}>
                <Text style={{ color: COLORS.textMuted, fontWeight: '600' }}>إلغاء</Text>
              </Pressable>
              <Pressable onPress={handleAddShortcut} style={styles.saveBtn}>
                <Text style={{ color: '#FFF', fontWeight: '700' }}>حفظ مشفّر</Text>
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
  segmentWrap: {
    flexDirection: 'row',
    margin: SPACING.lg,
    marginBottom: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  segBtn: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
  },
  segBtnActive: { backgroundColor: COLORS.primary },
  segText: { color: COLORS.textMuted, fontSize: 12, fontWeight: '600' },
  segTextActive: { color: '#FFF' },
  scrollContent: { padding: SPACING.lg, gap: 12, paddingBottom: 40 },
  sectionTitle: { color: COLORS.text, fontSize: 14, fontWeight: '700', textAlign: 'right' },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.sm,
  },
  smallAddBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  gamesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  gameCard: {
    flex: 1,
    minWidth: '30%',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    alignItems: 'center',
  },
  gameIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  gameName: { color: COLORS.text, fontSize: 13, fontWeight: '700', textAlign: 'center' },
  gameDesc: { color: COLORS.textMuted, fontSize: 10, textAlign: 'center', marginTop: 2 },
  emptyBox: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
  },
  emptyText: { color: COLORS.textMuted, fontSize: 13, textAlign: 'center', lineHeight: 20 },
  shortcutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  shortcutName: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  shortcutTarget: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  statusCard: {
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    gap: 6,
  },
  statusTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  statusDesc: { color: COLORS.text, fontSize: 12, textAlign: 'right', lineHeight: 19, opacity: 0.9 },
  guideCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    gap: 8,
  },
  guideTitle: { color: COLORS.text, fontSize: 14, fontWeight: '700', textAlign: 'right' },
  guideLine: { color: COLORS.textMuted, fontSize: 12, textAlign: 'right', lineHeight: 19 },
  codeBox: {
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  codeText: { color: COLORS.accent, fontFamily: 'monospace', fontSize: 11 },
  guideHint: { color: COLORS.textSubtle, fontSize: 11, textAlign: 'right', lineHeight: 17 },
  appRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: 10,
  },
  appName: { color: COLORS.text, fontSize: 14, fontWeight: '600' },
  appPkg: { color: COLORS.textSubtle, fontSize: 11 },
  openHiddenBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
  },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', padding: SPACING.lg },
  gameModalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
  },
  gameModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  modalTitle: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  input: {
    backgroundColor: COLORS.bg,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 12,
    color: COLORS.text,
    fontSize: 14,
    marginBottom: SPACING.sm,
  },
  typeChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
