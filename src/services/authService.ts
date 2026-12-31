import * as SecureStore from 'expo-secure-store';
import {
  DEFAULT_VAULT_SETTINGS,
  type AuthState,
  type VaultMode,
  type VaultSettings,
} from '../types';
import {
  generateMasterKeyHex,
  hashPin,
  verifyPin,
  type PinHashRecord,
} from '../utils/crypto';
import { secureRandomHex } from './randomProvider';

const KEYS = {
  realPin: 'cv_real_pin_v1',
  decoyPin: 'cv_decoy_pin_v1',
  realMasterKey: 'cv_real_master_key_v1',
  decoyMasterKey: 'cv_decoy_master_key_v1',
  failedAttempts: 'cv_failed_attempts_v1',
  lockedUntil: 'cv_locked_until_v1',
  settings: 'cv_settings_v1',
};

const MAX_ATTEMPTS_BEFORE_COOLDOWN = 6;
const COOLDOWN_MS = 30_000;

async function readJson<T>(key: string): Promise<T | null> {
  const raw = await SecureStore.getItemAsync(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function getAuthState(): Promise<AuthState> {
  const [realPin, decoyPin, failedRaw, lockedRaw] = await Promise.all([
    readJson<PinHashRecord>(KEYS.realPin),
    readJson<PinHashRecord>(KEYS.decoyPin),
    SecureStore.getItemAsync(KEYS.failedAttempts),
    SecureStore.getItemAsync(KEYS.lockedUntil),
  ]);

  const failedAttempts = failedRaw ? parseInt(failedRaw, 10) || 0 : 0;
  const lockedUntilVal = lockedRaw ? parseInt(lockedRaw, 10) || 0 : 0;
  const lockedUntil = lockedUntilVal > Date.now() ? lockedUntilVal : null;

  return {
    isConfigured: realPin !== null,
    hasDecoyPin: decoyPin !== null,
    failedAttempts,
    lockedUntil,
  };
}

export function validatePinFormat(pin: string): string | null {
  if (!/^[0-9]+$/.test(pin)) {
    return 'الرمز السري يجب أن يحتوي على أرقام فقط';
  }
  if (pin.length < 4 || pin.length > 12) {
    return 'الرمز السري يجب أن يكون بين 4 و 12 رقماً';
  }
  return null;
}

/** First-time setup: saves hashed Real PIN and creates isolated master keys for Real and Decoy vaults */
export async function setupRealPin(pin: string): Promise<void> {
  const err = validatePinFormat(pin);
  if (err) throw new Error(err);

  const realHash = hashPin(pin, secureRandomHex);
  const realKey = generateMasterKeyHex(secureRandomHex, 32);
  const decoyKey = generateMasterKeyHex(secureRandomHex, 32);

  await Promise.all([
    SecureStore.setItemAsync(KEYS.realPin, JSON.stringify(realHash)),
    SecureStore.setItemAsync(KEYS.realMasterKey, realKey),
    SecureStore.setItemAsync(KEYS.decoyMasterKey, decoyKey),
    SecureStore.deleteItemAsync(KEYS.failedAttempts),
    SecureStore.deleteItemAsync(KEYS.lockedUntil),
  ]);
}

/** Change existing Real PIN without rotating the encrypted vault master key */
export async function changeRealPin(newPin: string): Promise<void> {
  const err = validatePinFormat(newPin);
  if (err) throw new Error(err);

  const decoyPin = await readJson<PinHashRecord>(KEYS.decoyPin);
  if (decoyPin && verifyPin(newPin, decoyPin)) {
    throw new Error('لا يمكن أن يتطابق الرمز الحقيقي مع رمز التمويه');
  }

  const realHash = hashPin(newPin, secureRandomHex);
  await SecureStore.setItemAsync(KEYS.realPin, JSON.stringify(realHash));
}

/** Configure or update the optional Decoy PIN (opens a separate isolated empty vault) */
export async function setDecoyPin(pin: string): Promise<void> {
  const err = validatePinFormat(pin);
  if (err) throw new Error(err);

  const realPin = await readJson<PinHashRecord>(KEYS.realPin);
  if (realPin && verifyPin(pin, realPin)) {
    throw new Error('رمز التمويه يجب أن يختلف عن الرمز السري الحقيقي');
  }

  const decoyHash = hashPin(pin, secureRandomHex);
  const existingDecoyKey = await SecureStore.getItemAsync(KEYS.decoyMasterKey);

  await SecureStore.setItemAsync(KEYS.decoyPin, JSON.stringify(decoyHash));
  if (!existingDecoyKey) {
    await SecureStore.setItemAsync(KEYS.decoyMasterKey, generateMasterKeyHex(secureRandomHex, 32));
  }
}

export async function removeDecoyPin(): Promise<void> {
  await SecureStore.deleteItemAsync(KEYS.decoyPin);
}

/** Retrieve the isolated 256-bit AES master key for the active vault mode */
export async function getVaultMasterKey(mode: VaultMode): Promise<string> {
  const keyName = mode === 'real' ? KEYS.realMasterKey : KEYS.decoyMasterKey;
  let key = await SecureStore.getItemAsync(keyName);
  if (!key) {
    key = generateMasterKeyHex(secureRandomHex, 32);
    await SecureStore.setItemAsync(keyName, key);
  }
  return key;
}

export type VerifyResult =
  | { status: 'unlocked'; mode: VaultMode }
  | { status: 'mismatch' }
  | { status: 'locked'; remainingMs: number }
  | { status: 'unconfigured' };

/**
 * Silently checks if a calculator entry matches either Real PIN or Decoy PIN.
 * Note: For maximum stealth, a mismatch behaves like a normal calculator press (=)
 * instead of revealing an error message!
 */
export async function verifySecretPin(candidate: string): Promise<VerifyResult> {
  const state = await getAuthState();
  if (!state.isConfigured) {
    return { status: 'unconfigured' };
  }

  if (state.lockedUntil && state.lockedUntil > Date.now()) {
    return { status: 'locked', remainingMs: state.lockedUntil - Date.now() };
  }

  const [realPin, decoyPin] = await Promise.all([
    readJson<PinHashRecord>(KEYS.realPin),
    readJson<PinHashRecord>(KEYS.decoyPin),
  ]);

  if (verifyPin(candidate, realPin)) {
    await Promise.all([
      SecureStore.deleteItemAsync(KEYS.failedAttempts),
      SecureStore.deleteItemAsync(KEYS.lockedUntil),
    ]);
    return { status: 'unlocked', mode: 'real' };
  }

  if (decoyPin && verifyPin(candidate, decoyPin)) {
    await Promise.all([
      SecureStore.deleteItemAsync(KEYS.failedAttempts),
      SecureStore.deleteItemAsync(KEYS.lockedUntil),
    ]);
    return { status: 'unlocked', mode: 'decoy' };
  }

  const nextAttempts = state.failedAttempts + 1;
  await SecureStore.setItemAsync(KEYS.failedAttempts, String(nextAttempts));
  if (nextAttempts >= MAX_ATTEMPTS_BEFORE_COOLDOWN) {
    await SecureStore.setItemAsync(KEYS.lockedUntil, String(Date.now() + COOLDOWN_MS));
  }

  return { status: 'mismatch' };
}

export async function getVaultSettings(): Promise<VaultSettings> {
  const saved = await readJson<Partial<VaultSettings>>(KEYS.settings);
  return { ...DEFAULT_VAULT_SETTINGS, ...(saved ?? {}) };
}

export async function saveVaultSettings(settings: VaultSettings): Promise<void> {
  await SecureStore.setItemAsync(KEYS.settings, JSON.stringify(settings));
}

export async function resetAllAuthData(): Promise<void> {
  await Promise.all(Object.values(KEYS).map((k) => SecureStore.deleteItemAsync(k)));
}
