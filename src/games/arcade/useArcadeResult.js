import { useCallback, useRef, useState } from 'react';
import { saveGameResult } from '@/lib/db';

export function useArcadeResult({ gameId, deckId }) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [saving, setSaving] = useState(false);

  const save = useCallback(
    async ({ score, total, answers = [], details = {} }) => {
      if (savedRef.current) return;
      savedRef.current = true;
      setSaving(true);
      try {
        await saveGameResult({
          deckId: deckId || null,
          gameType: gameId,
          score,
          total,
          durationSec: Math.round((Date.now() - startRef.current) / 1000),
          answers,
          details,
        });
      } catch (error) {
        console.error('Не удалось сохранить результат игры:', error.message);
      } finally {
        setSaving(false);
      }
    },
    [gameId, deckId],
  );

  return { save, saving };
}

export function answerEntry(round, isCorrect, chosen, durationMs) {
  return {
    termId: round.term?.id || null,
    category: round.category || null,
    isCorrect,
    chosen: Array.isArray(chosen) ? chosen.join(' ') : chosen,
    correct: Array.isArray(round.correct) ? round.correct.join(' ') : round.correct,
    durationMs,
  };
}
