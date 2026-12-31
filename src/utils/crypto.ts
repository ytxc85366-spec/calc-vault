import CryptoJS from 'crypto-js';

/**
 * Cryptographic primitives using AES-256-CBC + HMAC-SHA256 (Encrypt-then-MAC)
 * and PBKDF2-SHA256 for PIN hashing and key derivation.
 *
 * Pure JS (crypto-js) with injected CSPRNG so it runs identically on Android,
 * iOS (Hermes), and Node.js unit tests without relying on global WebCrypto.
 */

export type RandomHexProvider = (byteLength: number) => string;

const ENVELOPE_VERSION = 'v1';
const PBKDF2_ITERATIONS = 10000;
const KEY_SIZE_WORDS = 8; // 256-bit key

/** Constant-time string comparison to avoid timing side-channels */
export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** Generate a CSPRNG hex key of `byteLength` bytes (default 32 bytes = 256 bits) */
export function generateMasterKeyHex(randomHex: RandomHexProvider, byteLength = 32): string {
  return randomHex(byteLength);
}

export interface PinHashRecord {
  version: string;
  saltHex: string;
  hashHex: string;
  iterations: number;
}

/** Hash a numeric PIN with PBKDF2-SHA256 and a random 16-byte salt */
export function hashPin(
  pin: string,
  randomHex: RandomHexProvider,
  iterations = PBKDF2_ITERATIONS,
): PinHashRecord {
  const saltHex = randomHex(16);
  const salt = CryptoJS.enc.Hex.parse(saltHex);
  const derived = CryptoJS.PBKDF2(pin, salt, {
    keySize: KEY_SIZE_WORDS,
    iterations,
    hasher: CryptoJS.algo.SHA256,
  });
  return {
    version: ENVELOPE_VERSION,
    saltHex,
    hashHex: derived.toString(CryptoJS.enc.Hex),
    iterations,
  };
}

/** Verify a PIN candidate against a stored PinHashRecord in constant time */
export function verifyPin(pin: string, record: PinHashRecord | null): boolean {
  if (!record || !record.saltHex || !record.hashHex) return false;
  const salt = CryptoJS.enc.Hex.parse(record.saltHex);
  const derived = CryptoJS.PBKDF2(pin, salt, {
    keySize: KEY_SIZE_WORDS,
    iterations: record.iterations || PBKDF2_ITERATIONS,
    hasher: CryptoJS.algo.SHA256,
  });
  return constantTimeEqual(derived.toString(CryptoJS.enc.Hex), record.hashHex);
}

function deriveSubKeys(masterKeyHex: string, saltHex: string): { encKey: CryptoJS.lib.WordArray; macKey: CryptoJS.lib.WordArray } {
  const masterKey = CryptoJS.enc.Hex.parse(masterKeyHex);
  const salt = CryptoJS.enc.Hex.parse(saltHex);
  // Derive 512 bits: first 256 bits for AES-256-CBC, last 256 bits for HMAC-SHA256
  const material = CryptoJS.PBKDF2(masterKey, salt, {
    keySize: 16,
    iterations: 1000,
    hasher: CryptoJS.algo.SHA256,
  });
  const encKey = CryptoJS.lib.WordArray.create(material.words.slice(0, 8), 32);
  const macKey = CryptoJS.lib.WordArray.create(material.words.slice(8, 16), 32);
  return { encKey, macKey };
}

/**
 * Encrypt UTF-8 text (e.g. JSON metadata, notes, passwords, or base64 file payloads)
 * into an authenticated envelope: v1:<saltHex>:<ivHex>:<ciphertextHex>:<macHex>
 */
export function encryptPayload(
  plaintext: string,
  masterKeyHex: string,
  randomHex: RandomHexProvider,
): string {
  const saltHex = randomHex(16);
  const ivHex = randomHex(16);
  const { encKey, macKey } = deriveSubKeys(masterKeyHex, saltHex);
  const iv = CryptoJS.enc.Hex.parse(ivHex);

  const encrypted = CryptoJS.AES.encrypt(plaintext, encKey, {
    iv,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7,
  });

  const cipherHex = encrypted.ciphertext.toString(CryptoJS.enc.Hex);
  const authInput = `${ENVELOPE_VERSION}:${saltHex}:${ivHex}:${cipherHex}`;
  const macHex = CryptoJS.HmacSHA256(authInput, macKey).toString(CryptoJS.enc.Hex);

  return `${authInput}:${macHex}`;
}

/**
 * Verify HMAC-SHA256 tag and decrypt an envelope back to UTF-8 plaintext.
 * Throws if envelope format is invalid, key is wrong, or payload was tampered with.
 */
export function decryptPayload(envelope: string, masterKeyHex: string): string {
  const parts = envelope.split(':');
  if (parts.length !== 5 || parts[0] !== ENVELOPE_VERSION) {
    throw new Error('صيغة البيانات المشفرة غير صالحة');
  }

  const [version, saltHex, ivHex, cipherHex, macHex] = parts;
  const { encKey, macKey } = deriveSubKeys(masterKeyHex, saltHex);

  const authInput = `${version}:${saltHex}:${ivHex}:${cipherHex}`;
  const expectedMac = CryptoJS.HmacSHA256(authInput, macKey).toString(CryptoJS.enc.Hex);
  if (!constantTimeEqual(macHex, expectedMac)) {
    throw new Error('فشل التحقق من سلامة البيانات المشفرة (تم التعديل أو مفتاح خاطئ)');
  }

  const cipherParams = CryptoJS.lib.CipherParams.create({
    ciphertext: CryptoJS.enc.Hex.parse(cipherHex),
  });
  const iv = CryptoJS.enc.Hex.parse(ivHex);
  const decrypted = CryptoJS.AES.decrypt(cipherParams, encKey, {
    iv,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7,
  });

  return decrypted.toString(CryptoJS.enc.Utf8);
}

/** Generate a cryptographically random strong password */
export function generateStrongPassword(
  randomHex: RandomHexProvider,
  length = 16,
  options = { upper: true, lower: true, digits: true, symbols: true },
): string {
  let alphabet = '';
  if (options.lower) alphabet += 'abcdefghijkmnopqrstuvwxyz';
  if (options.upper) alphabet += 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  if (options.digits) alphabet += '23456789';
  if (options.symbols) alphabet += '!@#$%^&*()-_=+';
  if (!alphabet) alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';

  const hex = randomHex(length * 2);
  let result = '';
  for (let i = 0; i < length; i++) {
    const byte = parseInt(hex.slice(i * 4, i * 4 + 4), 16);
    result += alphabet[byte % alphabet.length];
  }
  return result;
}

/** Format byte sizes in human-readable units */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
