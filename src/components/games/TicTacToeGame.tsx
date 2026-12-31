import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, RADIUS, SPACING } from '../../constants/theme';

type Cell = 'X' | 'O' | null;

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function checkWinner(board: Cell[]): Cell | 'draw' | null {
  for (const [a, b, c] of WIN_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a];
    }
  }
  return board.every((c) => c !== null) ? 'draw' : null;
}

function bestAiMove(board: Cell[]): number {
  const empty = board.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);
  // 1. Win if possible
  for (const i of empty) {
    const copy = [...board];
    copy[i] = 'O';
    if (checkWinner(copy) === 'O') return i;
  }
  // 2. Block player win
  for (const i of empty) {
    const copy = [...board];
    copy[i] = 'X';
    if (checkWinner(copy) === 'X') return i;
  }
  // 3. Center
  if (board[4] === null) return 4;
  // 4. Random corner
  const corners = [0, 2, 6, 8].filter((i) => board[i] === null);
  if (corners.length) return corners[Math.floor(Math.random() * corners.length)];
  return empty[0];
}

export function TicTacToeGame() {
  const [board, setBoard] = useState<Cell[]>(Array(9).fill(null));
  const [scores, setScores] = useState({ player: 0, ai: 0, draw: 0 });
  const outcome = checkWinner(board);

  const playMove = (index: number) => {
    if (board[index] || outcome) return;
    const next = [...board];
    next[index] = 'X';
    const afterPlayer = checkWinner(next);
    if (afterPlayer) {
      setBoard(next);
      setScores((s) => ({
        player: s.player + (afterPlayer === 'X' ? 1 : 0),
        ai: s.ai,
        draw: s.draw + (afterPlayer === 'draw' ? 1 : 0),
      }));
      return;
    }

    const aiIdx = bestAiMove(next);
    if (aiIdx !== undefined) {
      next[aiIdx] = 'O';
    }
    const afterAi = checkWinner(next);
    setBoard(next);
    if (afterAi) {
      setScores((s) => ({
        player: s.player,
        ai: s.ai + (afterAi === 'O' ? 1 : 0),
        draw: s.draw + (afterAi === 'draw' ? 1 : 0),
      }));
    }
  };

  const reset = () => setBoard(Array(9).fill(null));

  return (
    <View style={styles.wrap}>
      <View style={styles.scoreRow}>
        <Text style={styles.scorePill}>أنت (X): {scores.player}</Text>
        <Text style={styles.scorePill}>تعادل: {scores.draw}</Text>
        <Text style={styles.scorePill}>الذكاء (O): {scores.ai}</Text>
      </View>

      <View style={styles.grid}>
        {board.map((cell, idx) => (
          <Pressable
            key={idx}
            onPress={() => playMove(idx)}
            style={styles.cell}
          >
            <Text
              style={[
                styles.symbol,
                { color: cell === 'X' ? COLORS.primary : COLORS.warning },
              ]}
            >
              {cell || ''}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.status}>
        {outcome === 'X'
          ? 'مبروك! فزت بالجولة'
          : outcome === 'O'
            ? 'فاز الذكاء الاصطناعي'
            : outcome === 'draw'
              ? 'تعادل!'
              : 'دورك الآن (X)'}
      </Text>

      <Pressable onPress={reset} style={styles.btn}>
        <Text style={styles.btnText}>جولة جديدة</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', padding: SPACING.md },
  scoreRow: { flexDirection: 'row', gap: 8, marginBottom: SPACING.md },
  scorePill: {
    color: COLORS.text,
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    fontSize: 12,
    fontWeight: '600',
  },
  grid: {
    width: 270,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: SPACING.md,
  },
  cell: {
    width: 84,
    height: 84,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  symbol: { fontSize: 38, fontWeight: '800' },
  status: { color: COLORS.text, fontSize: 15, fontWeight: '700', marginBottom: SPACING.sm },
  btn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
  },
  btnText: { color: '#FFF', fontWeight: '700' },
});
