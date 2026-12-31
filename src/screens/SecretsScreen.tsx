import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '../constants/theme';
import type { PasswordEntry, SecretNote, VaultMode } from '../types';
import {
  deleteNote,
  deletePassword,
  listNotes,
  listPasswords,
  saveNote,
  savePassword,
} from '../services/secretsService';
import { secureRandomHex } from '../services/randomProvider';
import { generateStrongPassword } from '../utils/crypto';
import { VaultHeader } from '../components/VaultHeader';

interface SecretsScreenProps {
  mode: VaultMode;
  onPanicLock: () => void;
}

type SubTab = 'notes' | 'passwords';

export function SecretsScreen({ mode, onPanicLock }: SecretsScreenProps) {
  const [subTab, setSubTab] = useState<SubTab>('notes');
  const [notes, setNotes] = useState<SecretNote[]>([]);
  const [passwords, setPasswords] = useState<PasswordEntry[]>([]);
  const [search, setSearch] = useState('');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  // Note modal state
  const [noteModal, setNoteModal] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | undefined>();
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteColor, setNoteColor] = useState(COLORS.noteTags[0]);
  const [notePinned, setNotePinned] = useState(false);

  // Password modal state
  const [pwModal, setPwModal] = useState(false);
  const [editingPwId, setEditingPwId] = useState<string | undefined>();
  const [pwService, setPwService] = useState('');
  const [pwUser, setPwUser] = useState('');
  const [pwSecret, setPwSecret] = useState('');
  const [pwNotes, setPwNotes] = useState('');

  const reload = useCallback(async () => {
    const [n, p] = await Promise.all([listNotes(mode), listPasswords(mode)]);
    setNotes(n);
    setPasswords(p);
  }, [mode]);

  useEffect(() => {
    reload();
  }, [reload]);

  const openNewNote = () => {
    setEditingNoteId(undefined);
    setNoteTitle('');
    setNoteContent('');
    setNoteColor(COLORS.noteTags[0]);
    setNotePinned(false);
    setNoteModal(true);
  };

  const openEditNote = (n: SecretNote) => {
    setEditingNoteId(n.id);
    setNoteTitle(n.title);
    setNoteContent(n.content);
    setNoteColor(n.colorTag);
    setNotePinned(n.pinned);
    setNoteModal(true);
  };

  const submitNote = async () => {
    if (!noteTitle.trim() && !noteContent.trim()) return;
    const next = await saveNote(mode, {
      id: editingNoteId,
      title: noteTitle.trim() || 'ملاحظة سرية',
      content: noteContent,
      colorTag: noteColor,
      pinned: notePinned,
    });
    setNotes(next);
    setNoteModal(false);
  };

  const openNewPassword = () => {
    setEditingPwId(undefined);
    setPwService('');
    setPwUser('');
    setPwSecret(generateStrongPassword(secureRandomHex, 16));
    setPwNotes('');
    setPwModal(true);
  };

  const openEditPassword = (p: PasswordEntry) => {
    setEditingPwId(p.id);
    setPwService(p.service);
    setPwUser(p.username);
    setPwSecret(p.password);
    setPwNotes(p.notes || '');
    setPwModal(true);
  };

  const submitPassword = async () => {
    if (!pwService.trim() || !pwSecret.trim()) {
      Alert.alert('بيانات ناقصة', 'أدخل اسم الخدمة وكلمة المرور.');
      return;
    }
    const next = await savePassword(mode, {
      id: editingPwId,
      service: pwService.trim(),
      username: pwUser.trim(),
      password: pwSecret,
      notes: pwNotes.trim(),
      category: 'other',
    });
    setPasswords(next);
    setPwModal(false);
  };

  const copyValue = async (text: string, label: string) => {
    await Clipboard.setStringAsync(text);
    Alert.alert('تم النسخ', `تم نسخ ${label} إلى الحافظة.`);
  };

  const query = search.trim().toLowerCase();
  const filteredNotes = query
    ? notes.filter((n) => n.title.toLowerCase().includes(query) || n.content.toLowerCase().includes(query))
    : notes;
  const filteredPasswords = query
    ? passwords.filter((p) => p.service.toLowerCase().includes(query) || p.username.toLowerCase().includes(query))
    : passwords;

  return (
    <View style={styles.container}>
      <VaultHeader
        title="الملاحظات وكلمات السر"
        subtitle="مشفّرة بالكامل محلياً"
        onPanicLock={onPanicLock}
      />

      {/* Toggle Tabs */}
      <View style={styles.segmentWrap}>
        <Pressable
          onPress={() => setSubTab('passwords')}
          style={[styles.segBtn, subTab === 'passwords' && styles.segBtnActive]}
        >
          <Ionicons name="key-outline" size={16} color={subTab === 'passwords' ? '#FFF' : COLORS.textMuted} />
          <Text style={[styles.segText, subTab === 'passwords' && styles.segTextActive]}>
            كلمات السر ({passwords.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setSubTab('notes')}
          style={[styles.segBtn, subTab === 'notes' && styles.segBtnActive]}
        >
          <Ionicons name="document-text-outline" size={16} color={subTab === 'notes' ? '#FFF' : COLORS.textMuted} />
          <Text style={[styles.segText, subTab === 'notes' && styles.segTextActive]}>
            ملاحظات ({notes.length})
          </Text>
        </Pressable>
      </View>

      {/* Search + Add */}
      <View style={styles.toolbar}>
        <Pressable
          onPress={subTab === 'notes' ? openNewNote : openNewPassword}
          style={styles.addBtn}
        >
          <Ionicons name="add" size={22} color="#FFF" />
        </Pressable>
        <View style={styles.searchBox}>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={subTab === 'notes' ? 'ابحث في الملاحظات...' : 'ابحث في الحسابات...'}
            placeholderTextColor={COLORS.textSubtle}
            style={styles.searchInput}
            textAlign="right"
          />
          <Ionicons name="search-outline" size={18} color={COLORS.textSubtle} />
        </View>
      </View>

      {subTab === 'notes' ? (
        <FlatList
          data={filteredNotes}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.emptyText}>لا توجد ملاحظات سرية بعد. اضغط (+) للإضافة.</Text>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => openEditNote(item)}
              style={[styles.card, { borderRightWidth: 4, borderRightColor: item.colorTag }]}
            >
              <View style={styles.cardHeader}>
                <Pressable
                  onPress={() => {
                    Alert.alert('حذف الملاحظة', `حذف "${item.title}"؟`, [
                      { text: 'إلغاء', style: 'cancel' },
                      {
                        text: 'حذف',
                        style: 'destructive',
                        onPress: async () => setNotes(await deleteNote(mode, item.id)),
                      },
                    ]);
                  }}
                >
                  <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                </Pressable>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, justifyContent: 'flex-end' }}>
                  {item.pinned && <Ionicons name="pin" size={14} color={COLORS.warning} />}
                  <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
                </View>
              </View>
              <Text style={styles.notePreview} numberOfLines={3}>
                {item.content || '—'}
              </Text>
            </Pressable>
          )}
        />
      ) : (
        <FlatList
          data={filteredPasswords}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.emptyText}>لا توجد كلمات مرور محفوظة. اضغط (+) لإضافة حساب.</Text>
          }
          renderItem={({ item }) => {
            const shown = !!revealedIds[item.id];
            return (
              <Pressable onPress={() => openEditPassword(item)} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Pressable onPress={() => copyValue(item.password, 'كلمة المرور')}>
                      <Ionicons name="copy-outline" size={18} color={COLORS.primary} />
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        setRevealedIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                      }
                    >
                      <Ionicons
                        name={shown ? 'eye-off-outline' : 'eye-outline'}
                        size={18}
                        color={COLORS.textMuted}
                      />
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        Alert.alert('حذف الحساب', `حذف "${item.service}"؟`, [
                          { text: 'إلغاء', style: 'cancel' },
                          {
                            text: 'حذف',
                            style: 'destructive',
                            onPress: async () => setPasswords(await deletePassword(mode, item.id)),
                          },
                        ]);
                      }}
                    >
                      <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                    </Pressable>
                  </View>
                  <Text style={styles.cardTitle}>{item.service}</Text>
                </View>
                {item.username ? (
                  <Pressable onPress={() => copyValue(item.username, 'اسم المستخدم')}>
                    <Text style={styles.pwUser}>{item.username}</Text>
                  </Pressable>
                ) : null}
                <Text style={styles.pwValue}>
                  {shown ? item.password : '••••••••••••'}
                </Text>
              </Pressable>
            );
          }}
        />
      )}

      {/* Note Editor Modal */}
      <Modal visible={noteModal} transparent animationType="slide" onRequestClose={() => setNoteModal(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>{editingNoteId ? 'تعديل الملاحظة' : 'ملاحظة سرية جديدة'}</Text>
            <TextInput
              value={noteTitle}
              onChangeText={setNoteTitle}
              placeholder="العنوان"
              placeholderTextColor={COLORS.textSubtle}
              style={styles.input}
              textAlign="right"
            />
            <TextInput
              value={noteContent}
              onChangeText={setNoteContent}
              placeholder="اكتب ملاحظتك المشفرة هنا..."
              placeholderTextColor={COLORS.textSubtle}
              style={[styles.input, { minHeight: 130, textAlignVertical: 'top' }]}
              multiline
              textAlign="right"
            />
            <View style={styles.tagRow}>
              <Pressable onPress={() => setNotePinned((p) => !p)} style={[styles.pinBtn, notePinned && { backgroundColor: COLORS.warningSoft }]}>
                <Ionicons name={notePinned ? 'pin' : 'pin-outline'} size={16} color={notePinned ? COLORS.warning : COLORS.textMuted} />
                <Text style={{ color: notePinned ? COLORS.warning : COLORS.textMuted, fontSize: 12 }}>تثبيت</Text>
              </Pressable>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {COLORS.noteTags.map((c) => (
                  <Pressable
                    key={c}
                    onPress={() => setNoteColor(c)}
                    style={[
                      styles.colorDot,
                      { backgroundColor: c },
                      noteColor === c && { borderWidth: 2, borderColor: '#FFF' },
                    ]}
                  />
                ))}
              </View>
            </View>
            <View style={styles.modalBtns}>
              <Pressable onPress={() => setNoteModal(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>إلغاء</Text>
              </Pressable>
              <Pressable onPress={submitNote} style={styles.saveBtn}>
                <Text style={styles.saveText}>حفظ مشفّر</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Password Editor Modal */}
      <Modal visible={pwModal} transparent animationType="slide" onRequestClose={() => setPwModal(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>{editingPwId ? 'تعديل الحساب' : 'كلمة مرور جديدة'}</Text>
            <TextInput
              value={pwService}
              onChangeText={setPwService}
              placeholder="الخدمة أو اللعبة (مثال: Steam / Gmail)"
              placeholderTextColor={COLORS.textSubtle}
              style={styles.input}
              textAlign="right"
            />
            <TextInput
              value={pwUser}
              onChangeText={setPwUser}
              placeholder="البريد الإلكتروني أو اسم المستخدم"
              placeholderTextColor={COLORS.textSubtle}
              style={styles.input}
              autoCapitalize="none"
              textAlign="right"
            />
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Pressable
                onPress={() => setPwSecret(generateStrongPassword(secureRandomHex, 18))}
                style={styles.genBtn}
              >
                <Ionicons name="refresh" size={18} color={COLORS.accent} />
                <Text style={{ color: COLORS.accent, fontSize: 12, fontWeight: '700' }}>توليد</Text>
              </Pressable>
              <TextInput
                value={pwSecret}
                onChangeText={setPwSecret}
                placeholder="كلمة المرور"
                placeholderTextColor={COLORS.textSubtle}
                style={[styles.input, { flex: 1, marginBottom: 0, fontFamily: 'monospace' }]}
                autoCapitalize="none"
                textAlign="left"
              />
            </View>
            <TextInput
              value={pwNotes}
              onChangeText={setPwNotes}
              placeholder="ملاحظات إضافية (اختياري)"
              placeholderTextColor={COLORS.textSubtle}
              style={[styles.input, { marginTop: SPACING.sm }]}
              textAlign="right"
            />
            <View style={styles.modalBtns}>
              <Pressable onPress={() => setPwModal(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>إلغاء</Text>
              </Pressable>
              <Pressable onPress={submitPassword} style={styles.saveBtn}>
                <Text style={styles.saveText}>حفظ مشفّر</Text>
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
  segText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  segTextActive: { color: '#FFF' },
  toolbar: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.lg,
    gap: 10,
    marginBottom: SPACING.sm,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    gap: 8,
  },
  searchInput: { flex: 1, color: COLORS.text, fontSize: 14, paddingVertical: 10 },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { padding: SPACING.lg, gap: 10, paddingBottom: 40 },
  emptyText: { color: COLORS.textMuted, textAlign: 'center', marginTop: 40, fontSize: 14 },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  cardTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  notePreview: { color: COLORS.textMuted, fontSize: 13, textAlign: 'right', lineHeight: 20 },
  pwUser: { color: COLORS.primary, fontSize: 13, textAlign: 'right', marginBottom: 4 },
  pwValue: { color: COLORS.text, fontSize: 14, fontFamily: 'monospace', textAlign: 'right' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: SPACING.xl,
    paddingBottom: 34,
  },
  modalTitle: { color: COLORS.text, fontSize: 17, fontWeight: '700', textAlign: 'right', marginBottom: SPACING.md },
  input: {
    backgroundColor: COLORS.bg,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 14,
    marginBottom: SPACING.sm,
  },
  tagRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: SPACING.sm,
  },
  pinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
  },
  colorDot: { width: 24, height: 24, borderRadius: 12 },
  genBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
  },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: SPACING.md },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
  },
  cancelText: { color: COLORS.textMuted, fontWeight: '600' },
  saveBtn: {
    flex: 1.5,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
  },
  saveText: { color: '#FFF', fontWeight: '700' },
});
