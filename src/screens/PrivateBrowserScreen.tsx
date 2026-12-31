import React, { useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { WebView, type WebViewNavigation, type WebViewProps } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '../constants/theme';
import { VaultHeader } from '../components/VaultHeader';

type WebViewHandle = {
  goBack: () => void;
  goForward: () => void;
  reload: () => void;
  clearCache?: (includeDiskFiles: boolean) => void;
  clearHistory?: () => void;
};

const TypedWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebViewHandle> }
>;

interface PrivateBrowserScreenProps {
  onPanicLock: () => void;
}

const BOOKMARKS = [
  { label: 'DuckDuckGo', url: 'https://duckduckgo.com', icon: 'shield-outline' as const },
  { label: 'ويكيبيديا', url: 'https://ar.wikipedia.org', icon: 'book-outline' as const },
  { label: 'ألعاب HTML5', url: 'https://html5games.com', icon: 'game-controller-outline' as const },
];

function normalizeInputToUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return 'https://duckduckgo.com';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.includes('.') && !trimmed.includes(' ')) {
    return `https://${trimmed}`;
  }
  return `https://duckduckgo.com/?q=${encodeURIComponent(trimmed)}`;
}

export function PrivateBrowserScreen({ onPanicLock }: PrivateBrowserScreenProps) {
  const webRef = useRef<WebViewHandle>(null);
  const [urlInput, setUrlInput] = useState('');
  const [activeUrl, setActiveUrl] = useState<string | null>(null);
  const [sessionKey, setSessionKey] = useState(1);

  const navigate = (raw: string) => {
    const next = normalizeInputToUrl(raw);
    setActiveUrl(next);
    setUrlInput(next);
  };

  const wipeSession = () => {
    webRef.current?.clearCache?.(true);
    webRef.current?.clearHistory?.();
    setActiveUrl(null);
    setUrlInput('');
    setSessionKey((k) => k + 1);
    Alert.alert('تم المسح', 'تم مسح الجلسة والكوكيز والذاكرة المؤقتة بالكامل.');
  };

  return (
    <View style={styles.container}>
      <VaultHeader
        title="المتصفح الخاص"
        subtitle="وضع التصفح الخفي — لا يُحفظ أي سجل"
        onPanicLock={onPanicLock}
      />

      {/* Address Bar */}
      <View style={styles.addressBar}>
        <Pressable onPress={wipeSession} style={styles.wipeBtn} accessibilityLabel="مسح الجلسة">
          <Ionicons name="flame-outline" size={18} color={COLORS.danger} />
        </Pressable>

        <View style={styles.urlInputWrap}>
          <TextInput
            value={urlInput}
            onChangeText={setUrlInput}
            onSubmitEditing={() => navigate(urlInput)}
            placeholder="ابحث بخصوصية أو أدخل رابطاً..."
            placeholderTextColor={COLORS.textSubtle}
            style={styles.urlInput}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            textAlign="right"
          />
          <Pressable onPress={() => navigate(urlInput)}>
            <Ionicons name="arrow-back-circle" size={24} color={COLORS.primary} />
          </Pressable>
        </View>
      </View>

      {activeUrl ? (
        <View style={{ flex: 1 }}>
          <TypedWebView
            key={sessionKey}
            ref={webRef}
            source={{ uri: activeUrl }}
            incognito
            cacheEnabled={false}
            thirdPartyCookiesEnabled={false}
            sharedCookiesEnabled={false}
            javaScriptEnabled
            domStorageEnabled={false}
            onNavigationStateChange={(nav: WebViewNavigation) => {
              if (nav.url) setUrlInput(nav.url);
            }}
            style={{ flex: 1, backgroundColor: '#FFF' }}
          />
          <View style={styles.navBar}>
            <Pressable onPress={() => webRef.current?.goBack()} style={styles.navBtn}>
              <Ionicons name="chevron-back" size={22} color={COLORS.text} />
            </Pressable>
            <Pressable onPress={() => webRef.current?.goForward()} style={styles.navBtn}>
              <Ionicons name="chevron-forward" size={22} color={COLORS.text} />
            </Pressable>
            <Pressable onPress={() => webRef.current?.reload()} style={styles.navBtn}>
              <Ionicons name="reload" size={20} color={COLORS.text} />
            </Pressable>
            <Pressable onPress={() => setActiveUrl(null)} style={styles.navBtn}>
              <Ionicons name="home-outline" size={20} color={COLORS.text} />
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.startPage}>
          <View style={styles.incognitoBadge}>
            <Ionicons name="glasses-outline" size={40} color={COLORS.purple} />
          </View>
          <Text style={styles.startTitle}>جلسة تصفح معزولة</Text>
          <Text style={styles.startDesc}>
            لا تُحفظ كلمات البحث أو الروابط أو ملفات تعريف الارتباط بعد إغلاق التبويب أو الضغط على زر القفل.
          </Text>

          <View style={styles.bookmarkGrid}>
            {BOOKMARKS.map((bm) => (
              <Pressable
                key={bm.url}
                onPress={() => navigate(bm.url)}
                style={styles.bookmarkCard}
              >
                <Ionicons name={bm.icon} size={22} color={COLORS.primary} />
                <Text style={styles.bookmarkLabel}>{bm.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  addressBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  wipeBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  urlInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.md,
    gap: 8,
  },
  urlInput: { flex: 1, color: COLORS.text, fontSize: 13, paddingVertical: 8 },
  navBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  navBtn: { padding: 6 },
  startPage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  incognitoBadge: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: COLORS.purpleSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  startTitle: { color: COLORS.text, fontSize: 20, fontWeight: '700', marginBottom: 6 },
  startDesc: { color: COLORS.textMuted, fontSize: 13, textAlign: 'center', lineHeight: 20, marginBottom: 24 },
  bookmarkGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  bookmarkCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
    gap: 6,
    minWidth: 100,
  },
  bookmarkLabel: { color: COLORS.text, fontSize: 12, fontWeight: '600' },
});
