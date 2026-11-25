import { useRef, useState } from 'react';
import { saveGameResult } from '@/lib/db';

export function useGameSession(questions, { gameId, deckId }) {
  const [index, setIndex] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [selected, setSelected] = useState(null);
  const [score, setScore] = useState(0);
  const [mistakes, setMistakes] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [finished, setFinished] = useState(false);
  const [saving, setSaving] = useState(false);

  const startRef = useRef(Date.now());
  const scoreRef = useRef(0);
  const mistakesRef = useRef([]);
  const answersRef = useRef([]);
  const questionStartRef = useRef(Date.now());

  const current = questions[index];
  const total = questions.length;

  const submit = (isCorrect, chosen = null) => {
    if (answered || finished || !current) return;
    setAnswered(true);
    setSelected(chosen);

    const durationMs = Date.now() - questionStartRef.current;
    const answer = {
      termId: current.term?.id || null,
      category: current.category || null,
      isCorrect,
      chosen: Array.isArray(chosen) ? chosen.join(' ') : chosen,
      correct: Array.isArray(current.correct) ? current.correct.join(' ') : current.correct,
      durationMs,
    };
    answersRef.current = [...answersRef.current, answer];
    setAnswers(answersRef.current);

    if (isCorrect) {
      scoreRef.current += 1;
      setScore(scoreRef.current);
    } else {
      const mistake = {
        termId: current.term?.id || null,
        ru: current.term?.ru || current.prompt,
        prompt: current.prompt,
        correct: Array.isArray(current.correct)
          ? current.correct.join(' ')
          : current.correct,
        chosen: Array.isArray(chosen) ? chosen.join(' ') : chosen,
        category: current.category || null,
        explanation: current.explanation,
        question: current,
      };
      mistakesRef.current = [...mistakesRef.current, mistake];
      setMistakes(mistakesRef.current);
    }
  };

  const finish = async () => {
    if (finished) return;
    setFinished(true);
    setSaving(true);
    try {
      await saveGameResult({
        deckId: deckId || null,
        gameType: gameId,
        score: scoreRef.current,
        total,
        durationSec: Math.round((Date.now() - startRef.current) / 1000),
        answers: answersRef.current,
        details: { mistakes: mistakesRef.current },
      });
    } catch (error) {
      console.error('Не удалось сохранить результат игры:', error.message);
    } finally {
      setSaving(false);
    }
  };

  const next = async () => {
    if (!answered) return;
    if (index < total - 1) {
      setIndex(index + 1);
      setAnswered(false);
      setSelected(null);
      questionStartRef.current = Date.now();
    } else {
      await finish();
    }
  };

  return {
    index,
    total,
    current,
    answered,
    selected,
    score,
    mistakes,
    answers,
    finished,
    saving,
    submit,
    next,
    isLast: index >= total - 1,
  };
}
