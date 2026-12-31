export type VaultMode = 'real' | 'decoy';

export type VaultTab = 'files' | 'secrets' | 'browser' | 'games' | 'settings';

export type FileCategory = 'photo' | 'video' | 'document' | 'audio';

export interface VaultFileItem {
  id: string;
  name: string;
  originalName: string;
  mimeType: string;
  category: FileCategory;
  sizeBytes: number;
  encryptedFilename: string;
  createdAt: number;
}

export interface SecretNote {
  id: string;
  title: string;
  content: string;
  colorTag: string;
  pinned: boolean;
  updatedAt: number;
  createdAt: number;
}

export interface PasswordEntry {
  id: string;
  service: string;
  username: string;
  password: string;
  url?: string;
  notes?: string;
  category: 'social' | 'email' | 'banking' | 'gaming' | 'other';
  updatedAt: number;
}

export interface HiddenAppShortcut {
  id: string;
  name: string;
  type: 'game' | 'app' | 'web';
  target: string; // URL, deep link, or Android package name
  packageName?: string;
  notes?: string;
  iconEmoji: string;
  isHiddenOnDevice?: boolean;
  createdAt: number;
}

export interface CalculatorHistoryEntry {
  id: string;
  expression: string;
  result: string;
  timestamp: number;
}

export interface VaultSettings {
  autoLockSeconds: number; // 0 = immediate on background, 30, 60, 300
  blockScreenshots: boolean;
  hapticsEnabled: boolean;
  showCalculatorPreview: boolean;
  disguiseLabel: string;
}

export interface AndroidInstalledApp {
  packageName: string;
  appName: string;
  isHidden: boolean;
  isSystemApp: boolean;
}

export interface AndroidHiderStatus {
  supported: boolean;
  platform: 'android' | 'ios' | 'web';
  isDeviceOwner: boolean;
  isProfileOwner: boolean;
  isAdminActive: boolean;
  canHideApps: boolean;
  reason: string;
}

export interface AuthState {
  isConfigured: boolean;
  hasDecoyPin: boolean;
  failedAttempts: number;
  lockedUntil: number | null;
}

export const DEFAULT_VAULT_SETTINGS: VaultSettings = {
  autoLockSeconds: 0,
  blockScreenshots: true,
  hapticsEnabled: true,
  showCalculatorPreview: true,
  disguiseLabel: 'الحاسبة+',
};
