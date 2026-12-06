import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Rocket, Trophy } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/lib/utils';
import {
  ASTEROID,
  asteroidFallMs,
  buildAsteroidRound,
  canPlayAsteroid,
  shuffleButtons,
} from '@/lib/games/asteroid';
import { useArcadeResult, answerEntry } from './useArcadeResult';
import { GameShell, Hearts, HudPill, ResultScreen, StartScreen } from './ui';

const METEOR = (
  <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
    <circle cx="32" cy="32" r="26" fill="#4c1d95" />
    <circle cx="32" cy="32" r="26" fill="none" stroke="#a78bfa" strokeWidth="2" />
    <circle cx="24" cy="25" r="5" fill="#7c3aed" />
    <circle cx="41" cy="37" r="4" fill="#6d28d9" />
    <circle cx="33" cy="18" r="3" fill="#8b5cf6" />
    <circle cx="20" cy="40" r="3.5" fill="#6d28d9" />
  </svg>
);

export default function AsteroidGame({ deck, onExit }) {
  const { t } = useLanguage();
  const terms = useMemo(() => deck?.terms || [], [deck]);
  const { save, saving } = useArcadeResult({ gameId: 'asteroid', deckId: deck?.id });

  const [phase, setPhase] = useState('ready');
  const [round, setRound] = useState(null);
  const [buttons, setButtons] = useState([]);
  const [lives, setLives] = useState(ASTEROID.lives);
  const [score, setScore] = useState(0);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [fall, setFall] = useState(0);
  const [laser, setLaser] = useState(null);
  const [wrongIndex, setWrongIndex] = useState(null);

  const phaseRef = useRef('ready');
  const livesRef = useRef(ASTEROID.lives);
  const hitsRef = useRef(0);
  const scoreRef = useRef(0);
  const missesRef = useRef(0);
  const answersRef = useRef([]);
  const roundRef = useRef(null);
  const buttonsRef = useRef([]);
  const fallRef = useRef(0);
  const rafRef = useRef(0);
  const lastRef = useRef(0);
  const nextShuffleAt = useRef(0);
  const resolvedRef = useRef(false);

  const loadRound = useCallback(() => {
    const next = buildAsteroidRound(terms);
    if (!next) return false;
    roundRef.current = next;
    buttonsRef.current = next.buttons;
    setRound(next);
    setButtons(next.buttons);
    fallRef.current = 0;
    setFall(0);
    setWrongIndex(null);
    resolvedRef.current = false;
    return true;
  }, [terms]);

  const endGame = useCallback(() => {
    if (phaseRef.current === 'done') return;
    phaseRef.current = 'done';
    setPhase('done');
    save({
      score: hitsRef.current,
      total: hitsRef.current + missesRef.current,
      answers: answersRef.current,
      details: { points: scoreRef.current, hits: hitsRef.current, misses: missesRef.current },
    });
  }, [save]);

  const loseLife = useCallback(() => {
    missesRef.current += 1;
    livesRef.current = Math.max(0, livesRef.current - 1);
    setMisses(missesRef.current);
    setLives(livesRef.current);
    if (livesRef.current <= 0) endGame();
  }, [endGame]);

  useEffect(() => {
    if (phase !== 'playing') return undefined;
    lastRef.current = performance.now();
    nextShuffleAt.current = performance.now() + ASTEROID.shuffleEveryMs;

    const loop = (now) => {
      if (phaseRef.current !== 'playing') return;
      const delta = Math.min(120, now - lastRef.current);
      lastRef.current = now;

      if (!resolvedRef.current) {
        fallRef.current = Math.min(1, fallRef.current + delta / asteroidFallMs(hitsRef.current));
        setFall(fallRef.current);
        if (fallRef.current >= 1) {
          resolvedRef.current = true;
          loseLife();
          answersRef.current = [
            ...answersRef.current,
            answerEntry({ term: roundRef.current?.target, correct: roundRef.current?.target?.ru, category: 'asteroid' }, false, 'timeout', 0),
          ];
          window.setTimeout(() => {
            if (phaseRef.current === 'playing') loadRound();
          }, 350);
        }
      }

      if (now >= nextShuffleAt.current && buttonsRef.current.length > 1) {
        const shuffled = shuffleButtons(buttonsRef.current);
        buttonsRef.current = shuffled;
        setButtons(shuffled);
        nextShuffleAt.current = now + ASTEROID.shuffleEveryMs;
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [phase, loseLife, loadRound]);

  const press = (button) => {
    if (phaseRef.current !== 'playing' || resolvedRef.current) return;
    const currentRound = roundRef.current;
    if (!currentRound) return;

    if (button.correct) {
      resolvedRef.current = true;
      const nextHits = hitsRef.current + 1;
      hitsRef.current = nextHits;
      scoreRef.current = nextHits * ASTEROID.pointsPerHit;
      setHits(nextHits);
      setScore(scoreRef.current);
      setLaser(button.id);
      answersRef.current = [
        ...answersRef.current,
        answerEntry({ term: currentRound.target, correct: currentRound.target.ru, category: 'asteroid' }, true, button.text, 0),
      ];
      window.setTimeout(() => {
        setLaser(null);
        if (phaseRef.current === 'playing') loadRound();
      }, 380);
    } else {
      resolvedRef.current = true;
      const index = buttonsRef.current.findIndex((item) => item.id === button.id);
      setWrongIndex(index);
      loseLife();
      answersRef.current = [
        ...answersRef.current,
        answerEntry({ term: currentRound.target, correct: currentRound.target.ru, category: 'asteroid' }, false, button.text, 0),
      ];
      window.setTimeout(() => {
        setWrongIndex(null);
        if (phaseRef.current === 'playing') loadRound();
      }, 420);
    }
  };

  const start = () => {
    answersRef.current = [];
    livesRef.current = ASTEROID.lives;
    hitsRef.current = 0;
    scoreRef.current = 0;
    missesRef.current = 0;
    setLives(ASTEROID.lives);
    setHits(0);
    setScore(0);
    setMisses(0);
    setLaser(null);
    setWrongIndex(null);
    const ok = loadRound();
    if (!ok) return;
    phaseRef.current = 'playing';
    setPhase('playing');
  };

  if (!canPlayAsteroid(terms)) {
    return (
      <GameShell title={t('arcade.asteroidTitle')} accent="from-violet-700 to-indigo-900" onExit={onExit} backLabel={t('session.toGames')}>
        <StartScreen
          accent="from-violet-700 to-indigo-900"
          icon={<Trophy size={30} />}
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

  const accent = 'from-violet-700 to-indigo-900';

  if (phase === 'ready') {
    return (
      <GameShell title={t('arcade.asteroidTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')}>
        <StartScreen
          accent={accent}
          icon={<Rocket size={30} />}
          title={t('arcade.asteroidTitle')}
          text={t('arcade.asteroidReadyText')}
          bullets={[
            t('arcade.asteroidBulletShoot'),
            t('arcade.asteroidBulletShuffle'),
            t('arcade.asteroidBulletLives', { count: ASTEROID.lives }),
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
    return (
      <GameShell title={t('arcade.asteroidTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')}>
        <ResultScreen
          accent={accent}
          emoji="☄️"
          title={t('arcade.gameOver')}
          subtitle={t('arcade.asteroidDoneText')}
          stats={[
            { label: t('arcade.points'), value: score, tone: 'text-violet-300' },
            { label: t('arcade.hits'), value: hits, tone: 'text-emerald-300' },
            { label: t('arcade.misses'), value: misses, tone: 'text-rose-300' },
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

  return (
    <GameShell
      title={t('arcade.asteroidTitle')}
      accent={accent}
      onExit={onExit}
      backLabel={t('session.toGames')}
      hud={
        <>
          <HudPill tone="amber">{score}</HudPill>
          <Hearts lives={lives} max={ASTEROID.lives} />
        </>
      }
    >
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 opacity-50 [background-image:radial-gradient(1.5px_1.5px_at_24px_36px,#fff,transparent),radial-gradient(1px_1px_at_90px_120px,#fff,transparent),radial-gradient(1.5px_1.5px_at_200px_60px,#fff,transparent),radial-gradient(1px_1px_at_280px_150px,#fff,transparent),radial-gradient(1px_1px_at_150px_200px,#fff,transparent)] [background-size:320px_240px]" />

        <div
          className="absolute left-1/2 top-3 -translate-x-1/2 transition-transform duration-500"
          style={{ transform: `translate(-50%, ${fall * 48}%)`, opacity: 1 - fall * 0.25 }}
        >
          <div className="relative h-32 w-32 sm:h-40 sm:w-40">
            {METEOR}
            <span className="absolute inset-0 flex items-center justify-center text-3xl font-black text-white sm:text-4xl">
              {round?.target?.zh}
            </span>
          </div>
        </div>

        {laser !== null && (
          <div className="pointer-events-none absolute bottom-[26%] left-1/2 h-[46%] w-2 -translate-x-1/2 animate-pulse rounded-full bg-gradient-to-t from-cyan-300 via-cyan-400 to-transparent shadow-[0_0_30px_rgba(34,211,238,0.9)]" />
        )}

        <div className="absolute inset-x-0 bottom-0 h-[26%] bg-gradient-to-t from-indigo-950 to-transparent" />
        <p className="absolute inset-x-0 top-2 text-center text-[11px] font-black uppercase tracking-widest text-white/40">
          {t('arcade.asteroidShoot')}
        </p>
      </div>

      <div className="shrink-0 px-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-4">
        <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
          {buttons.map((button, index) => (
            <button
              key={button.id}
              type="button"
              onClick={() => press(button)}
              className={cn(
                'relative flex h-16 select-none items-center justify-center overflow-hidden rounded-2xl border-2 px-2 text-center transition-all duration-200 active:scale-95 sm:h-20',
                'border-indigo-400/40 bg-indigo-900/70 text-white shadow-lg backdrop-blur',
                laser === button.id && 'border-cyan-300 bg-cyan-500/40',
                wrongIndex === index && 'border-rose-500 bg-rose-600/40',
                laser === null && wrongIndex !== index && 'hover:border-cyan-300/70 hover:bg-indigo-800/80',
              )}
            >
              <span className="text-[13px] font-black leading-tight sm:text-base">{button.text}</span>
              {laser === button.id && (
                <span className="pointer-events-none absolute inset-0 animate-ping bg-cyan-300/20" />
              )}
            </button>
          ))}
        </div>
      </div>
    </GameShell>
  );
}
