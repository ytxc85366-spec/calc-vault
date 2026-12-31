import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '../constants/theme';
import type { FileCategory, VaultFileItem, VaultMode } from '../types';
import {
  clearTemporaryPreviews,
  decryptFileToDataUri,
  decryptFileToTempUri,
  deleteVaultFile,
  importFileToVault,
  listVaultFiles,
} from '../services/vaultStorage';
import { formatBytes } from '../utils/crypto';
import { VaultHeader } from '../components/VaultHeader';

interface FilesVaultScreenProps {
  mode: VaultMode;
  onPanicLock: () => void;
}

const CATEGORIES: { id: 'all' | FileCategory; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'all', label: 'الكل', icon: 'apps-outline' },
  { id: 'photo', label: 'صور', icon: 'image-outline' },
  { id: 'video', label: 'فيديو', icon: 'videocam-outline' },
  { id: 'document', label: 'ملفات', icon: 'document-text-outline' },
  { id: 'audio', label: 'صوت', icon: 'musical-notes-outline' },
];

export function FilesVaultScreen({ mode, onPanicLock }: FilesVaultScreenProps) {
  const [files, setFiles] = useState<VaultFileItem[]>([]);
  const [filter, setFilter] = useState<'all' | FileCategory>('all');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Preview state
  const [selectedItem, setSelectedItem] = useState<VaultFileItem | null>(null);
  const [previewDataUri, setPreviewDataUri] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    try {
      const list = await listVaultFiles(mode);
      setFiles(list);
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    loadFiles();
    return () => {
      clearTemporaryPreviews();
    };
  }, [loadFiles]);

  const filteredFiles = filter === 'all' ? files : files.filter((f) => f.category === filter);
  const totalBytes = files.reduce((acc, f) => acc + f.sizeBytes, 0);

  const handleImportMedia = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('صلاحية مطلوبة', 'نحتاج صلاحية الوصول للوسائط لاستيراد الصور والفيديوهات وتشفيرها.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsMultipleSelection: true,
      quality: 0.9,
    });

    if (result.canceled || !result.assets.length) return;

    setBusy(true);
    try {
      for (const asset of result.assets) {
        const name = asset.fileName || `media_${Date.now()}.${asset.type === 'video' ? 'mp4' : 'jpg'}`;
        const mime = asset.mimeType || (asset.type === 'video' ? 'video/mp4' : 'image/jpeg');
        await importFileToVault(mode, asset.uri, name, mime);
      }
      await loadFiles();
      Alert.alert(
        'تم التشفير والحفظ',
        'تم استيراد الملفات وتشفيرها بـ AES-256 داخل الخزنة. يمكنك حذف النسخة الأصلية من المعرض يدوياً إذا أردت إخفاءها تماماً.',
      );
    } catch (err) {
      Alert.alert('خطأ في التشفير', err instanceof Error ? err.message : 'تعذّر استيراد الملف');
    } finally {
      setBusy(false);
    }
  };

  const handleImportDocument = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      multiple: true,
      copyToCacheDirectory: true,
    });

    if (result.canceled || !result.assets.length) return;

    setBusy(true);
    try {
      for (const asset of result.assets) {
        await importFileToVault(
          mode,
          asset.uri,
          asset.name,
          asset.mimeType || 'application/octet-stream',
        );
      }
      await loadFiles();
    } catch (err) {
      Alert.alert('خطأ', err instanceof Error ? err.message : 'تعذّر استيراد المستند');
    } finally {
      setBusy(false);
    }
  };

  const openPreview = async (item: VaultFileItem) => {
    setSelectedItem(item);
    setPreviewDataUri(null);
    if (item.category === 'photo') {
      setPreviewLoading(true);
      try {
        const uri = await decryptFileToDataUri(mode, item);
        setPreviewDataUri(uri);
      } catch (err) {
        Alert.alert('تعذّر فك التشفير', err instanceof Error ? err.message : 'خطأ غير معروف');
        setSelectedItem(null);
      } finally {
        setPreviewLoading(false);
      }
    }
  };

  const handleShareOrExport = async (item: VaultFileItem) => {
    setBusy(true);
    try {
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        Alert.alert('غير متاح', 'المشاركة غير مدعومة على هذا الجهاز.');
        return;
      }
      const tempUri = await decryptFileToTempUri(mode, item);
      await Sharing.shareAsync(tempUri, {
        mimeType: item.mimeType,
        dialogTitle: item.name,
      });
    } catch (err) {
      Alert.alert('خطأ', err instanceof Error ? err.message : 'تعذّرت مشاركة الملف');
    } finally {
      setBusy(false);
      clearTemporaryPreviews();
    }
  };

  const handleDelete = (item: VaultFileItem) => {
    Alert.alert('حذف نهائي', `هل تريد حذف "${item.name}" نهائياً من الخزنة المشفرة؟`, [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'حذف',
        style: 'destructive',
        onPress: async () => {
          await deleteVaultFile(mode, item.id);
          setSelectedItem(null);
          await loadFiles();
        },
      },
    ]);
  };

  const iconForCategory = (cat: FileCategory): keyof typeof Ionicons.glyphMap => {
    switch (cat) {
      case 'photo':
        return 'image';
      case 'video':
        return 'videocam';
      case 'audio':
        return 'musical-notes';
      default:
        return 'document-text';
    }
  };

  return (
    <View style={styles.container}>
      <VaultHeader
        title="خزنة الملفات المشفرة"
        subtitle={`${files.length} ملف • ${formatBytes(totalBytes)} • AES-256`}
        onPanicLock={onPanicLock}
      />

      {/* Category Filter Strip */}
      <View style={styles.filterBar}>
        <FlatList
          horizontal
          inverted
          showsHorizontalScrollIndicator={false}
          data={CATEGORIES}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{ paddingHorizontal: SPACING.md, gap: 8 }}
          renderItem={({ item }) => {
            const active = filter === item.id;
            return (
              <Pressable
                onPress={() => setFilter(item.id)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Ionicons
                  name={item.icon}
                  size={15}
                  color={active ? '#FFF' : COLORS.textMuted}
                />
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          }}
        />
      </View>

      {/* Action Buttons */}
      <View style={styles.importRow}>
        <Pressable
          onPress={handleImportMedia}
          disabled={busy}
          style={[styles.importBtn, { backgroundColor: COLORS.primary }]}
        >
          <Ionicons name="images-outline" size={18} color="#FFF" />
          <Text style={styles.importBtnText}>إضافة صور/فيديو</Text>
        </Pressable>
        <Pressable
          onPress={handleImportDocument}
          disabled={busy}
          style={[styles.importBtn, { backgroundColor: COLORS.surfaceElevated, borderWidth: 1, borderColor: COLORS.border }]}
        >
          <Ionicons name="document-attach-outline" size={18} color={COLORS.text} />
          <Text style={styles.importBtnText}>إضافة مستند</Text>
        </Pressable>
      </View>

      {busy && (
        <View style={styles.busyBar}>
          <ActivityIndicator size="small" color={COLORS.accent} />
          <Text style={styles.busyText}>جارٍ التشفير / المعالجة محلياً...</Text>
        </View>
      )}

      {/* Files List */}
      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : filteredFiles.length === 0 ? (
        <View style={styles.centerState}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="lock-closed-outline" size={34} color={COLORS.primary} />
          </View>
          <Text style={styles.emptyTitle}>الخزنة فارغة</Text>
          <Text style={styles.emptyDesc}>
            كل ملف تستورده هنا يُشفَّر فوراً بخوارزمية AES-256 + HMAC-SHA256 بمفتاح معزول داخل الجهاز.
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredFiles}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => openPreview(item)}
              style={({ pressed }) => [styles.fileCard, pressed && { opacity: 0.85 }]}
            >
              <View style={styles.fileActions}>
                <Pressable onPress={() => handleShareOrExport(item)} style={styles.iconAction}>
                  <Ionicons name="share-outline" size={18} color={COLORS.primary} />
                </Pressable>
                <Pressable onPress={() => handleDelete(item)} style={styles.iconAction}>
                  <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                </Pressable>
              </View>

              <View style={styles.fileMeta}>
                <Text style={styles.fileName} numberOfLines={1}>
                  {item.name}
                </Text>
                <View style={styles.fileSubRow}>
                  <Text style={styles.encBadge}>مشفر</Text>
                  <Text style={styles.fileSubText}>{formatBytes(item.sizeBytes)}</Text>
                </View>
              </View>

              <View style={styles.fileIconBox}>
                <Ionicons name={iconForCategory(item.category)} size={22} color={COLORS.primary} />
              </View>
            </Pressable>
          )}
        />
      )}

      {/* File Preview Modal */}
      <Modal
        visible={selectedItem !== null}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setSelectedItem(null);
          setPreviewDataUri(null);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.previewCard}>
            <View style={styles.previewHeader}>
              <Pressable
                onPress={() => {
                  setSelectedItem(null);
                  setPreviewDataUri(null);
                }}
              >
                <Ionicons name="close" size={24} color={COLORS.text} />
              </Pressable>
              <Text style={styles.previewTitle} numberOfLines={1}>
                {selectedItem?.name}
              </Text>
            </View>

            {selectedItem?.category === 'photo' ? (
              previewLoading ? (
                <View style={styles.previewArea}>
                  <ActivityIndicator size="large" color={COLORS.primary} />
                  <Text style={styles.emptyDesc}>جارٍ فك التشفير في الذاكرة...</Text>
                </View>
              ) : previewDataUri ? (
                <Image
                  source={{ uri: previewDataUri }}
                  style={styles.previewImage}
                  resizeMode="contain"
                />
              ) : null
            ) : (
              <View style={styles.previewArea}>
                <Ionicons
                  name={selectedItem ? iconForCategory(selectedItem.category) : 'document-text'}
                  size={56}
                  color={COLORS.primary}
                />
                <Text style={styles.previewHint}>
                  {selectedItem ? formatBytes(selectedItem.sizeBytes) : ''} • {selectedItem?.mimeType}
                </Text>
                <Text style={styles.emptyDesc}>
                  اضغط "مشاركة / فتح" لفك تشفير نسخة مؤقتة وفتحها ثم تُحذف تلقائياً.
                </Text>
              </View>
            )}

            {selectedItem && (
              <View style={styles.previewFooter}>
                <Pressable
                  onPress={() => handleDelete(selectedItem)}
                  style={[styles.footerBtn, { backgroundColor: COLORS.dangerSoft }]}
                >
                  <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                  <Text style={{ color: COLORS.danger, fontWeight: '600' }}>حذف</Text>
                </Pressable>
                <Pressable
                  onPress={() => handleShareOrExport(selectedItem)}
                  style={[styles.footerBtn, { backgroundColor: COLORS.primary }]}
                >
                  <Ionicons name="share-outline" size={18} color="#FFF" />
                  <Text style={{ color: '#FFF', fontWeight: '600' }}>فتح / مشاركة</Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  filterBar: { paddingVertical: SPACING.md },
  chip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: '#FFF' },
  importRow: {
    flexDirection: 'row-reverse',
    paddingHorizontal: SPACING.lg,
    gap: 10,
    marginBottom: SPACING.sm,
  },
  importBtn: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
  },
  importBtnText: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  busyBar: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.sm,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.accentSoft,
  },
  busyText: { color: COLORS.accent, fontSize: 12, fontWeight: '600' },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  emptyTitle: { color: COLORS.text, fontSize: 18, fontWeight: '700', marginBottom: 6 },
  emptyDesc: {
    color: COLORS.textMuted,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },
  listContent: { padding: SPACING.lg, gap: 10, paddingBottom: 40 },
  fileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: 12,
  },
  fileIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileMeta: { flex: 1, alignItems: 'flex-end' },
  fileName: { color: COLORS.text, fontSize: 15, fontWeight: '600' },
  fileSubRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  fileSubText: { color: COLORS.textMuted, fontSize: 12 },
  encBadge: {
    color: COLORS.accent,
    backgroundColor: COLORS.accentSoft,
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  fileActions: { flexDirection: 'row', gap: 4 },
  iconAction: { padding: 8, borderRadius: 10, backgroundColor: COLORS.surfaceElevated },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.82)',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  previewCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    maxHeight: '85%',
  },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
    gap: 12,
  },
  previewTitle: { flex: 1, color: COLORS.text, fontSize: 16, fontWeight: '700', textAlign: 'right' },
  previewImage: { width: '100%', height: 340, borderRadius: RADIUS.md, backgroundColor: '#000' },
  previewArea: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40, gap: 10 },
  previewHint: { color: COLORS.text, fontSize: 14, fontWeight: '600' },
  previewFooter: { flexDirection: 'row', gap: 10, marginTop: SPACING.lg },
  footerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
  },
});
