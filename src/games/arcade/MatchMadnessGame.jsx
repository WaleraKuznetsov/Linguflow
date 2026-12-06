import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Play, Sparkles, Timer } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/lib/utils';
import {
  MATCH,
  buildMatchDeck,
  removePair,
  appendPair,
  comboMultiplier,
  matchPoints,
  timeAfterMiss,
  matchRank,
  canPlayMatch,
} from '@/lib/games/matchMadness';
import { playableTerms } from '@/lib/games/arcade';
import { useArcadeResult, answerEntry } from './useArcadeResult';
import { GameShell, HudPill, ResultScreen, StartScreen } from './ui';

const MEDALS = { s: '🥇', a: '🥈', b: '🥉', c: '🎯' };

export default function MatchMadnessGame({ deck, onExit }) {
  const { t } = useLanguage();
  const terms = useMemo(() => deck?.terms || [], [deck]);
  const { save, saving } = useArcadeResult({ gameId: 'matchMadness', deckId: deck?.id });

  const [phase, setPhase] = useState('ready');
  const [second, setSecond] = useState(0);
  const [cards, setCards] = useState([]);
  const [selected, setSelected] = useState(null);
  const [wrongIds, setWrongIds] = useState([]);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [matches, setMatches] = useState(0);
  const [flash, setFlash] = useState(null);

  const phaseRef = useRef('ready');
  const msRef = useRef(MATCH.seconds * 1000);
  const scoreRef = useRef(0);
  const matchesRef = useRef(0);
  const bestRef = useRef(0);
  const answersRef = useRef([]);

  const endGame = useCallback(() => {
    if (phaseRef.current === 'done') return;
    phaseRef.current = 'done';
    setPhase('done');
    save({
      score: matchesRef.current,
      total: matchesRef.current,
      answers: answersRef.current,
      details: { points: scoreRef.current, matches: matchesRef.current, bestCombo: bestRef.current },
    });
  }, [save]);

  useEffect(() => {
    if (phase !== 'playing') return undefined;
    let last = performance.now();
    let raf = 0;
    const loop = (now) => {
      if (phaseRef.current !== 'playing') return;
      msRef.current = Math.max(0, msRef.current - (now - last));
      last = now;
      setSecond(msRef.current / 1000);
      if (msRef.current <= 0) {
        endGame();
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, endGame]);

  const start = () => {
    const built = buildMatchDeck(terms, { pairs: MATCH.pairs });
    msRef.current = MATCH.seconds * 1000;
    scoreRef.current = 0;
    matchesRef.current = 0;
    bestRef.current = 0;
    answersRef.current = [];
    setCards(built.cards);
    setSelected(null);
    setWrongIds([]);
    setScore(0);
    setCombo(0);
    setBestCombo(0);
    setMatches(0);
    setSecond(MATCH.seconds);
    setFlash(null);
    phaseRef.current = 'playing';
    setPhase('playing');
  };

  const refill = (pairId) => {
    setCards((prev) => {
      const without = removePair(prev, pairId);
      const used = new Set(without.map((card) => card.pairId));
      const spare = playableTerms(terms).find((term) => !used.has(term.id));
      return spare ? appendPair(without, spare) : without;
    });
  };

  const tapCard = (card) => {
    if (phaseRef.current !== 'playing' || wrongIds.length) return;
    if (selected === null) {
      setSelected(card);
      return;
    }
    if (selected.id === card.id) {
      setSelected(null);
      return;
    }

    if (selected.pairId === card.pairId) {
      const nextCombo = combo + 1;
      const gained = matchPoints(combo);
      scoreRef.current += gained;
      matchesRef.current += 1;
      bestRef.current = Math.max(bestRef.current, nextCombo);
      answersRef.current = [
        ...answersRef.current,
        answerEntry({ term: card.term, correct: card.text, category: 'match' }, true, card.text, 0),
      ];
      setScore(scoreRef.current);
      setCombo(nextCombo);
      setBestCombo(bestRef.current);
      setMatches(matchesRef.current);
      setSelected(null);
      setFlash({ id: card.id, type: 'hit' });
      refill(card.pairId);
      window.setTimeout(() => setFlash(null), 320);
    } else {
      setWrongIds([selected.id, card.id]);
      msRef.current = timeAfterMiss(msRef.current);
      setSecond(msRef.current / 1000);
      setCombo(0);
      answersRef.current = [
        ...answersRef.current,
        answerEntry(
          { term: card.term, correct: card.text, category: 'match' },
          false,
          card.text,
          0,
        ),
      ];
      window.setTimeout(() => {
        setWrongIds([]);
        setSelected(null);
      }, 420);
    }
  };

  if (!canPlayMatch(terms)) {
    return (
      <GameShell title={t('arcade.matchTitle')} accent="from-fuchsia-600 to-violet-700" onExit={onExit} backLabel={t('session.toGames')}>
        <StartScreen
          accent="from-fuchsia-600 to-violet-700"
          icon={<Sparkles size={30} />}
          title={t('session.notEnoughTitle')}
          text={t('session.notEnoughText')}
          onStart={onExit}
          onExit={onExit}
          startLabel={t('session.toGames')}
          exitLabel={t('session.toGames')}
        />
      </GameShell>
    );
  }

  const accent = 'from-fuchsia-600 to-violet-700';

  if (phase === 'ready') {
    return (
      <GameShell title={t('arcade.matchTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')}>
        <StartScreen
          accent={accent}
          icon={<Sparkles size={30} />}
          title={t('arcade.matchTitle')}
          text={t('arcade.matchReadyText', { seconds: MATCH.seconds })}
          bullets={[
            t('arcade.matchBulletPair'),
            t('arcade.matchBulletPenalty', { seconds: MATCH.penaltyMs / 1000 }),
            t('arcade.matchBulletCombo'),
          ]}
          onStart={start}
          onExit={onExit}
          startLabel={t('arcade.start')}
          exitLabel={t('session.toGames')}
        />
      </GameShell>
    );
  }

  if (phase === 'done') {
    const rank = matchRank(score);
    return (
      <GameShell title={t('arcade.matchTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')}>
        <ResultScreen
          accent={accent}
          emoji={MEDALS[rank]}
          title={t('arcade.timeUp')}
          subtitle={t('arcade.matchRank', { rank: rank.toUpperCase() })}
          stats={[
            { label: t('arcade.points'), value: score, tone: 'text-amber-300' },
            { label: t('arcade.pairsFound'), value: matches, tone: 'text-emerald-300' },
            { label: t('arcade.bestCombo'), value: bestCombo, tone: 'text-cyan-300' },
          ]}
          onRestart={start}
          onExit={onExit}
          restartLabel={t('arcade.playAgain')}
          exitLabel={t('session.toGames')}
          saving={saving}
        />
      </GameShell>
    );
  }

  const multiplier = comboMultiplier(combo);
  const urgent = second <= 10;

  return (
    <GameShell
      title={t('arcade.matchTitle')}
      accent={accent}
      onExit={onExit}
      backLabel={t('session.toGames')}
      hud={
        <>
          <HudPill tone={urgent ? 'rose' : 'slate'}>
            <Timer size={13} />
            {second.toFixed(1)}
          </HudPill>
          <HudPill tone="amber">{score}</HudPill>
        </>
      }
    >
      <div className="flex shrink-0 items-center justify-between px-4 py-2">
        <div
          className={cn(
            'flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-black transition-all',
            multiplier > 1 ? 'bg-orange-500/25 text-orange-200' : 'bg-white/10 text-white/60',
          )}
        >
          <Flame size={13} /> ×{multiplier}
        </div>
        {combo >= MATCH.comboStep && (
          <span className="text-xs font-black text-orange-300">{t('arcade.comboOn')}</span>
        )}
        <span className="text-xs font-bold text-white/50">
          {t('arcade.pairsFound')}: {matches}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden px-3 pb-3 sm:px-5">
        <div className="grid h-full grid-cols-3 grid-rows-4 gap-2 sm:gap-3">
          {cards.map((card) => {
            const isSelected = selected?.id === card.id;
            const isWrong = wrongIds.includes(card.id);
            const isFlash = flash?.id === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => tapCard(card)}
                className={cn(
                  'flex select-none items-center justify-center rounded-2xl border-2 p-1 text-center transition-all duration-150 active:scale-95',
                  'bg-gradient-to-br from-white/10 to-white/5 ring-1 ring-white/10',
                  isSelected && 'border-fuchsia-400 bg-fuchsia-500/20 ring-fuchsia-400/50',
                  !isSelected && !isWrong && 'border-white/10 hover:border-fuchsia-300/50',
                  isWrong && 'animate-[shake_0.4s_ease-in-out] border-rose-500 bg-rose-500/20',
                  isFlash && 'border-emerald-400 bg-emerald-500/30',
                )}
              >
                <span
                  className={cn(
                    'font-black leading-tight',
                    card.lang === 'zh'
                      ? 'text-2xl text-white sm:text-4xl'
                      : 'text-[13px] text-cyan-100 sm:text-lg',
                  )}
                >
                  {card.text}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="shrink-0 px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className={cn('h-full rounded-full transition-all duration-100', urgent ? 'bg-rose-500' : 'bg-fuchsia-400')}
            style={{ width: `${(second / MATCH.seconds) * 100}%` }}
          />
        </div>
      </div>
    </GameShell>
  );
}
