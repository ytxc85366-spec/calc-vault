import * as ExpoCrypto from 'expo-crypto';
import type { RandomHexProvider } from '../utils/crypto';

/** Cryptographically secure random hex generator backed by expo-crypto */
export const secureRandomHex: RandomHexProvider = (byteLength: number): string => {
  const bytes = ExpoCrypto.getRandomBytes(byteLength);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
};

/** Generate a short random ID for notes, files, passwords, and shortcuts */
export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${secureRandomHex(6)}`;
}
