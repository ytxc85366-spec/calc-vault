import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, RADIUS, SPACING } from '../../constants/theme';

const EMOJIS = ['🚀', '🎮', '🛡️', '💎', '🔥', '🎧', '⚡', '🌙'];

interface Card {
  uid: number;
  emoji: string;
  flipped: boolean;
  matched: boolean;
}

function buildDeck(): Card[] {
  const doubled = [...EMOJIS, ...EMOJIS];
  for (let i = doubled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
  }
  return doubled.map((emoji, idx) => ({
    uid: idx,
    emoji,
    flipped: false,
    matched: false,
  }));
}

export function MemoryMatchGame() {
  const [cards, setCards] = useState<Card[]>(() => buildDeck());
  const [selected, setSelected] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);

  const allMatched = cards.every((c) => c.matched);

  const handleFlip = (idx: number) => {
    if (locked || cards[idx].flipped || cards[idx].matched) return;

    const next = cards.map((c, i) => (i === idx ? { ...c, flipped: true } : c));
    const nextSel = [...selected, idx];
    setCards(next);
    setSelected(nextSel);

    if (nextSel.length === 2) {
      setMoves((m) => m + 1);
      const [a, b] = nextSel;
      if (next[a].emoji === next[b].emoji) {
        setCards((prev) =>
          prev.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c)),
        );
        setSelected([]);
      } else {
        setLocked(true);
        setTimeout(() => {
          setCards((prev) =>
            prev.map((c, i) => (i === a || i === b ? { ...c, flipped: false } : c)),
          );
          setSelected([]);
          setLocked(false);
        }, 650);
      }
    }
  };

  const reset = () => {
    setCards(buildDeck());
    setSelected([]);
    setMoves(0);
    setLocked(false);
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.meta}>
        {allMatched ? `أحسنت! أنهيتها في ${moves} محاولة` : `عدد المحاولات: ${moves}`}
      </Text>

      <View style={styles.grid}>
        {cards.map((card, idx) => (
          <Pressable
            key={card.uid}
            onPress={() => handleFlip(idx)}
            style={[
              styles.card,
              (card.flipped || card.matched) && styles.cardOpen,
              card.matched && styles.cardMatched,
            ]}
          >
            <Text style={styles.emoji}>{card.flipped || card.matched ? card.emoji : '?'}</Text>
          </Pressable>
        ))}
      </View>

      <Pressable onPress={reset} style={styles.btn}>
        <Text style={styles.btnText}>إعادة اللعب</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', padding: SPACING.md },
  meta: { color: COLORS.text, fontSize: 15, fontWeight: '700', marginBottom: SPACING.md },
  grid: {
    width: 284,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: SPACING.md,
  },
  card: {
    width: 65,
    height: 65,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardOpen: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primary },
  cardMatched: { backgroundColor: COLORS.accentSoft, borderColor: COLORS.accent },
  emoji: { fontSize: 26, color: COLORS.textMuted, fontWeight: '700' },
  btn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
  },
  btnText: { color: '#FFF', fontWeight: '700' },
});
