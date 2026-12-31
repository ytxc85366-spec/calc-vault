import type {
  HiddenAppShortcut,
  PasswordEntry,
  SecretNote,
  VaultMode,
} from '../types';
import { generateId } from './randomProvider';
import { readEncryptedJson, writeEncryptedJson } from './vaultStorage';

const NOTES_FILE = 'notes.enc';
const PASSWORDS_FILE = 'passwords.enc';
const SHORTCUTS_FILE = 'app_shortcuts.enc';

// ── Secret Notes ────────────────────────────────────────────────

export async function listNotes(mode: VaultMode): Promise<SecretNote[]> {
  const notes = await readEncryptedJson<SecretNote[]>(mode, NOTES_FILE, []);
  return notes.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.updatedAt - a.updatedAt;
  });
}

export async function saveNote(
  mode: VaultMode,
  input: Omit<SecretNote, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
): Promise<SecretNote[]> {
  const existing = await listNotes(mode);
  const now = Date.now();
  let updated: SecretNote[];

  if (input.id) {
    updated = existing.map((n) =>
      n.id === input.id ? { ...n, ...input, updatedAt: now } : n,
    );
  } else {
    const newNote: SecretNote = {
      id: generateId('n'),
      title: input.title,
      content: input.content,
      colorTag: input.colorTag,
      pinned: input.pinned,
      createdAt: now,
      updatedAt: now,
    };
    updated = [newNote, ...existing];
  }

  await writeEncryptedJson(mode, NOTES_FILE, updated);
  return updated;
}

export async function deleteNote(mode: VaultMode, id: string): Promise<SecretNote[]> {
  const existing = await listNotes(mode);
  const next = existing.filter((n) => n.id !== id);
  await writeEncryptedJson(mode, NOTES_FILE, next);
  return next;
}

// ── Password Manager ────────────────────────────────────────────

export async function listPasswords(mode: VaultMode): Promise<PasswordEntry[]> {
  const items = await readEncryptedJson<PasswordEntry[]>(mode, PASSWORDS_FILE, []);
  return items.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function savePassword(
  mode: VaultMode,
  input: Omit<PasswordEntry, 'id' | 'updatedAt'> & { id?: string },
): Promise<PasswordEntry[]> {
  const existing = await listPasswords(mode);
  const now = Date.now();
  let updated: PasswordEntry[];

  if (input.id) {
    updated = existing.map((p) =>
      p.id === input.id ? { ...p, ...input, updatedAt: now } : p,
    );
  } else {
    const entry: PasswordEntry = {
      id: generateId('pw'),
      service: input.service,
      username: input.username,
      password: input.password,
      url: input.url,
      notes: input.notes,
      category: input.category,
      updatedAt: now,
    };
    updated = [entry, ...existing];
  }

  await writeEncryptedJson(mode, PASSWORDS_FILE, updated);
  return updated;
}

export async function deletePassword(mode: VaultMode, id: string): Promise<PasswordEntry[]> {
  const existing = await listPasswords(mode);
  const next = existing.filter((p) => p.id !== id);
  await writeEncryptedJson(mode, PASSWORDS_FILE, next);
  return next;
}

// ── Hidden Game / App Shortcuts ─────────────────────────────────

export async function listAppShortcuts(mode: VaultMode): Promise<HiddenAppShortcut[]> {
  const items = await readEncryptedJson<HiddenAppShortcut[]>(mode, SHORTCUTS_FILE, []);
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveAppShortcut(
  mode: VaultMode,
  input: Omit<HiddenAppShortcut, 'id' | 'createdAt'> & { id?: string },
): Promise<HiddenAppShortcut[]> {
  const existing = await listAppShortcuts(mode);
  let updated: HiddenAppShortcut[];

  if (input.id) {
    updated = existing.map((s) => (s.id === input.id ? { ...s, ...input } : s));
  } else {
    const shortcut: HiddenAppShortcut = {
      id: generateId('sc'),
      name: input.name,
      type: input.type,
      target: input.target,
      packageName: input.packageName,
      notes: input.notes,
      iconEmoji: input.iconEmoji,
      isHiddenOnDevice: input.isHiddenOnDevice,
      createdAt: Date.now(),
    };
    updated = [shortcut, ...existing];
  }

  await writeEncryptedJson(mode, SHORTCUTS_FILE, updated);
  return updated;
}

export async function deleteAppShortcut(mode: VaultMode, id: string): Promise<HiddenAppShortcut[]> {
  const existing = await listAppShortcuts(mode);
  const next = existing.filter((s) => s.id !== id);
  await writeEncryptedJson(mode, SHORTCUTS_FILE, next);
  return next;
}
