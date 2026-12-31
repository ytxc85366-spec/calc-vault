import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '../../constants/theme';

type Board = number[][];

function emptyBoard(): Board {
  return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
}

function addRandomTile(board: Board): Board {
  const next = board.map((r) => [...r]);
  const empty: [number, number][] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (next[r][c] === 0) empty.push([r, c]);
    }
  }
  if (!empty.length) return next;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  next[r][c] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function initBoard(): Board {
  return addRandomTile(addRandomTile(emptyBoard()));
}

function slideRowLeft(row: number[]): { next: number[]; gained: number } {
  const compact = row.filter((n) => n !== 0);
  const out: number[] = [];
  let gained = 0;
  for (let i = 0; i < compact.length; i++) {
    if (i + 1 < compact.length && compact[i] === compact[i + 1]) {
      const merged = compact[i] * 2;
      out.push(merged);
      gained += merged;
      i++;
    } else {
      out.push(compact[i]);
    }
  }
  while (out.length < 4) out.push(0);
  return { next: out, gained };
}

function rotateCW(board: Board): Board {
  return board[0].map((_, c) => board.map((r) => r[c]).reverse());
}

function moveBoard(board: Board, dir: 'left' | 'right' | 'up' | 'down'): { board: Board; gained: number; changed: boolean } {
  let rotations = 0;
  if (dir === 'up') rotations = 3;
  else if (dir === 'right') rotations = 2;
  else if (dir === 'down') rotations = 1;

  let cur = board.map((r) => [...r]);
  for (let i = 0; i < rotations; i++) cur = rotateCW(cur);

  let gained = 0;
  let changed = false;
  cur = cur.map((row) => {
    const res = slideRowLeft(row);
    if (res.next.some((v, idx) => v !== row[idx])) changed = true;
    gained += res.gained;
    return res.next;
  });

  const backRot = (4 - rotations) % 4;
  for (let i = 0; i < backRot; i++) cur = rotateCW(cur);

  return { board: cur, gained, changed };
}

function tileColor(val: number): string {
  switch (val) {
    case 0: return COLORS.surface;
    case 2: return '#243044';
    case 4: return '#2D3E5E';
    case 8: return '#3B6FD4';
    case 16: return '#4F8CFF';
    case 32: return '#18A889';
    case 64: return '#18C59B';
    case 128: return '#D9822B';
    case 256: return '#F5A623';
    default: return '#9B7BFF';
  }
}

export function Game2048() {
  const [board, setBoard] = useState<Board>(() => initBoard());
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);

  const handleMove = (dir: 'left' | 'right' | 'up' | 'down') => {
    const res = moveBoard(board, dir);
    if (!res.changed) return;
    const withTile = addRandomTile(res.board);
    setBoard(withTile);
    const nextScore = score + res.gained;
    setScore(nextScore);
    if (nextScore > best) setBest(nextScore);
  };

  const reset = () => {
    setBoard(initBoard());
    setScore(0);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.topRow}>
        <Text style={styles.pill}>النقاط: {score}</Text>
        <Text style={styles.pill}>الأعلى: {best}</Text>
        <Pressable onPress={reset} style={styles.resetPill}>
          <Text style={{ color: '#FFF', fontSize: 12, fontWeight: '700' }}>جديد</Text>
        </Pressable>
      </View>

      <View style={styles.board}>
        {board.map((row, r) => (
          <View key={r} style={styles.row}>
            {row.map((val, c) => (
              <View key={c} style={[styles.tile, { backgroundColor: tileColor(val) }]}>
                <Text style={[styles.tileText, val >= 100 && { fontSize: 18 }]}>
                  {val === 0 ? '' : val}
                </Text>
              </View>
            ))}
          </View>
        ))}
      </View>

      {/* Directional Controls */}
      <View style={styles.dpad}>
        <Pressable onPress={() => handleMove('up')} style={styles.dBtn}>
          <Ionicons name="arrow-up" size={22} color={COLORS.text} />
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Pressable onPress={() => handleMove('left')} style={styles.dBtn}>
            <Ionicons name="arrow-back" size={22} color={COLORS.text} />
          </Pressable>
          <Pressable onPress={() => handleMove('down')} style={styles.dBtn}>
            <Ionicons name="arrow-down" size={22} color={COLORS.text} />
          </Pressable>
          <Pressable onPress={() => handleMove('right')} style={styles.dBtn}>
            <Ionicons name="arrow-forward" size={22} color={COLORS.text} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', padding: SPACING.sm },
  topRow: { flexDirection: 'row', gap: 8, marginBottom: SPACING.sm, alignItems: 'center' },
  pill: {
    color: COLORS.text,
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    fontSize: 12,
    fontWeight: '700',
  },
  resetPill: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  board: {
    backgroundColor: '#0E1420',
    padding: 8,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  row: { flexDirection: 'row', gap: 8 },
  tile: {
    width: 60,
    height: 60,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileText: { color: '#FFF', fontSize: 21, fontWeight: '800' },
  dpad: { alignItems: 'center', gap: 8, marginTop: SPACING.md },
  dBtn: {
    width: 52,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
