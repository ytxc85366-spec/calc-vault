import { Directory, EncodingType, File, Paths } from 'expo-file-system';
import type { FileCategory, VaultFileItem, VaultMode } from '../types';
import { decryptPayload, encryptPayload } from '../utils/crypto';
import { getVaultMasterKey } from './authService';
import { generateId, secureRandomHex } from './randomProvider';

/**
 * Isolated AES-256-CBC + HMAC-SHA256 encrypted file storage.
 * Real and Decoy vaults live in separate directories with separate master keys.
 * All metadata indices and file blobs are encrypted at rest.
 */

function getVaultDir(mode: VaultMode): Directory {
  return new Directory(Paths.document, '.cv_store', mode);
}

function getFilesDir(mode: VaultMode): Directory {
  return new Directory(getVaultDir(mode), 'blobs');
}

function getPreviewDir(): Directory {
  return new Directory(Paths.cache, 'cv_tmp_preview');
}

function ensureDirectories(mode: VaultMode): void {
  const vaultDir = getVaultDir(mode);
  const filesDir = getFilesDir(mode);
  if (!vaultDir.exists) {
    vaultDir.create({ intermediates: true, idempotent: true });
  }
  if (!filesDir.exists) {
    filesDir.create({ intermediates: true, idempotent: true });
  }
}

export async function readEncryptedJson<T>(mode: VaultMode, filename: string, fallback: T): Promise<T> {
  ensureDirectories(mode);
  const target = new File(getVaultDir(mode), filename);
  if (!target.exists) return fallback;
  try {
    const key = await getVaultMasterKey(mode);
    const envelope = await target.text();
    const plaintext = decryptPayload(envelope, key);
    return JSON.parse(plaintext) as T;
  } catch {
    return fallback;
  }
}

export async function writeEncryptedJson<T>(mode: VaultMode, filename: string, data: T): Promise<void> {
  ensureDirectories(mode);
  const key = await getVaultMasterKey(mode);
  const envelope = encryptPayload(JSON.stringify(data), key, secureRandomHex);
  const target = new File(getVaultDir(mode), filename);
  if (!target.exists) {
    target.create({ intermediates: true, overwrite: true });
  }
  await target.write(envelope, { encoding: EncodingType.UTF8 });
}

const INDEX_FILE = 'files_index.enc';

export async function listVaultFiles(mode: VaultMode): Promise<VaultFileItem[]> {
  const items = await readEncryptedJson<VaultFileItem[]>(mode, INDEX_FILE, []);
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export function detectCategory(mimeType: string, name: string): FileCategory {
  const m = mimeType.toLowerCase();
  const n = name.toLowerCase();
  if (m.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|heic)$/.test(n)) return 'photo';
  if (m.startsWith('video/') || /\.(mp4|mov|mkv|avi|webm)$/.test(n)) return 'video';
  if (m.startsWith('audio/') || /\.(mp3|m4a|wav|ogg|aac)$/.test(n)) return 'audio';
  return 'document';
}

export async function importFileToVault(
  mode: VaultMode,
  sourceUri: string,
  originalName: string,
  mimeType: string,
): Promise<VaultFileItem> {
  ensureDirectories(mode);
  const sourceFile = new File(sourceUri);
  const base64Data = await sourceFile.base64();
  const sizeBytes = sourceFile.size || Math.floor((base64Data.length * 3) / 4);

  const key = await getVaultMasterKey(mode);
  const id = generateId('f');
  const encryptedFilename = `${id}.cvbin`;

  // Encrypt raw base64 payload with AES-256-CBC + HMAC-SHA256
  const envelope = encryptPayload(base64Data, key, secureRandomHex);
  const blobFile = new File(getFilesDir(mode), encryptedFilename);
  blobFile.create({ intermediates: true, overwrite: true });
  await blobFile.write(envelope, { encoding: EncodingType.UTF8 });

  const item: VaultFileItem = {
    id,
    name: originalName,
    originalName,
    mimeType: mimeType || 'application/octet-stream',
    category: detectCategory(mimeType || '', originalName),
    sizeBytes,
    encryptedFilename,
    createdAt: Date.now(),
  };

  const existing = await listVaultFiles(mode);
  await writeEncryptedJson(mode, INDEX_FILE, [item, ...existing]);
  return item;
}

/**
 * Decrypt a vault blob into a temporary cache file for viewing or sharing.
 * Always call `clearTemporaryPreviews()` when leaving preview or locking the vault.
 */
export async function decryptFileToTempUri(mode: VaultMode, item: VaultFileItem): Promise<string> {
  const blobFile = new File(getFilesDir(mode), item.encryptedFilename);
  if (!blobFile.exists) {
    throw new Error('الملف المشفر غير موجود داخل الخزنة');
  }

  const key = await getVaultMasterKey(mode);
  const envelope = await blobFile.text();
  const base64Data = decryptPayload(envelope, key);

  const previewDir = getPreviewDir();
  if (!previewDir.exists) {
    previewDir.create({ intermediates: true, idempotent: true });
  }

  const safeName = item.originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const outFile = new File(previewDir, `${item.id}_${safeName}`);
  outFile.create({ intermediates: true, overwrite: true });
  await outFile.write(base64Data, { encoding: EncodingType.Base64 });

  return outFile.uri;
}

/** Decrypt an encrypted photo as an inline data URI without touching disk */
export async function decryptFileToDataUri(mode: VaultMode, item: VaultFileItem): Promise<string> {
  const blobFile = new File(getFilesDir(mode), item.encryptedFilename);
  if (!blobFile.exists) {
    throw new Error('الملف غير موجود');
  }
  const key = await getVaultMasterKey(mode);
  const envelope = await blobFile.text();
  const base64Data = decryptPayload(envelope, key);
  return `data:${item.mimeType || 'image/jpeg'};base64,${base64Data}`;
}

export async function deleteVaultFile(mode: VaultMode, itemId: string): Promise<void> {
  const existing = await listVaultFiles(mode);
  const target = existing.find((f) => f.id === itemId);
  if (target) {
    const blobFile = new File(getFilesDir(mode), target.encryptedFilename);
    if (blobFile.exists) {
      blobFile.delete();
    }
  }
  await writeEncryptedJson(
    mode,
    INDEX_FILE,
    existing.filter((f) => f.id !== itemId),
  );
}

export function clearTemporaryPreviews(): void {
  try {
    const previewDir = getPreviewDir();
    if (previewDir.exists) {
      previewDir.delete();
    }
  } catch {
    // Best-effort cleanup
  }
}

export function wipeVaultDirectory(mode: VaultMode): void {
  try {
    const dir = getVaultDir(mode);
    if (dir.exists) {
      dir.delete();
    }
  } catch {
    // Ignore if already removed
  }
}

export async function getVaultStats(mode: VaultMode): Promise<{
  totalFiles: number;
  totalBytes: number;
  photos: number;
  videos: number;
  documents: number;
}> {
  const files = await listVaultFiles(mode);
  return {
    totalFiles: files.length,
    totalBytes: files.reduce((acc, f) => acc + f.sizeBytes, 0),
    photos: files.filter((f) => f.category === 'photo').length,
    videos: files.filter((f) => f.category === 'video').length,
    documents: files.filter((f) => f.category === 'document' || f.category === 'audio').length,
  };
}
