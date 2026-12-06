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
import PhaserStage from './PhaserStage';
import { createAsteroidScene } from './scenes/asteroidScene';
import { useArcadeResult, answerEntry } from './useArcadeResult';
import { useSound } from './useSound';
import { unlockSfx } from './sfx';
import {
  GameShell,
  Hearts,
  HudPill,
  LoadingOverlay,
  ResultScreen,
  SoundButton,
  StartScreen,
} from './ui';

export default function AsteroidGame({ deck, onExit }) {
  const { t } = useLanguage();
  const terms = useMemo(() => deck?.terms || [], [deck]);
  const { save, saving } = useArcadeResult({ gameId: 'asteroid', deckId: deck?.id });
  const { muted, toggle, play } = useSound();

  const [phase, setPhase] = useState('ready');
  const [ready, setReady] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [buttons, setButtons] = useState([]);
  const [lives, setLives] = useState(ASTEROID.lives);
  const [score, setScore] = useState(0);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [laser, setLaser] = useState(null);
  const [wrongIndex, setWrongIndex] = useState(null);

  const phaseRef = useRef('ready');
  const sceneRef = useRef(null);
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
    setButtons(next.buttons);
    fallRef.current = 0;
    setWrongIndex(null);
    resolvedRef.current = false;
    sceneRef.current?.setTarget(next.target);
    sceneRef.current?.setFall(0);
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
        sceneRef.current?.setFall(fallRef.current);
        if (fallRef.current >= 1) {
          resolvedRef.current = true;
          sceneRef.current?.fire(false);
          loseLife();
          answersRef.current = [
            ...answersRef.current,
            answerEntry(
              {
                term: roundRef.current?.target,
                correct: roundRef.current?.target?.ru,
                category: 'asteroid',
              },
              false,
              'timeout',
              0,
            ),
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
      sceneRef.current?.fire(true);
      answersRef.current = [
        ...answersRef.current,
        answerEntry(
          { term: currentRound.target, correct: currentRound.target.ru, category: 'asteroid' },
          true,
          button.text,
          0,
        ),
      ];
      window.setTimeout(() => {
        setLaser(null);
        if (phaseRef.current === 'playing') loadRound();
      }, 380);
    } else {
      resolvedRef.current = true;
      const index = buttonsRef.current.findIndex((item) => item.id === button.id);
      setWrongIndex(index);
      sceneRef.current?.fire(false);
      loseLife();
      answersRef.current = [
        ...answersRef.current,
        answerEntry(
          { term: currentRound.target, correct: currentRound.target.ru, category: 'asteroid' },
          false,
          button.text,
          0,
        ),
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
    fallRef.current = 0;
    setLives(ASTEROID.lives);
    setHits(0);
    setScore(0);
    setMisses(0);
    setLaser(null);
    setWrongIndex(null);
    setReady(false);
    unlockSfx();
    play('click');
    setResetKey((value) => value + 1);
    const ok = loadRound();
    if (!ok) return;
    phaseRef.current = 'playing';
    setPhase('playing');
  };

  const handleScene = (scene) => {
    sceneRef.current = scene;
    scene?.setTarget(roundRef.current?.target);
    scene?.setFall(fallRef.current);
  };

  if (!canPlayAsteroid(terms)) {
    return (
      <GameShell title={t('arcade.asteroidTitle')} accent="from-violet-500 to-fuchsia-500" onExit={onExit} backLabel={t('session.toGames')} theme="light" background="bg-gradient-to-b from-violet-100 via-fuchsia-50 to-rose-100">
        <StartScreen
          accent="from-violet-500 to-fuchsia-500"
          icon={<Trophy size={30} />}
          theme="light"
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

  const accent = 'from-violet-500 to-fuchsia-500';

  if (phase === 'ready') {
    return (
      <GameShell title={t('arcade.asteroidTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')} theme="light" background="bg-gradient-to-b from-violet-100 via-fuchsia-50 to-rose-100">
        <StartScreen
          accent={accent}
          icon={<Rocket size={30} />}
          title={t('arcade.asteroidTitle')}
          text={t('arcade.asteroidReadyText')}
          theme="light"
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
      <GameShell title={t('arcade.asteroidTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')} theme="light" background="bg-gradient-to-b from-violet-100 via-fuchsia-50 to-rose-100">
        <ResultScreen
          accent={accent}
          emoji="☄️"
          theme="light"
          title={t('arcade.gameOver')}
          subtitle={t('arcade.asteroidDoneText')}
          stats={[
            { label: t('arcade.points'), value: score, tone: 'text-violet-600' },
            { label: t('arcade.hits'), value: hits, tone: 'text-emerald-600' },
            { label: t('arcade.misses'), value: misses, tone: 'text-rose-500' },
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
      theme="light"
      background="bg-gradient-to-b from-violet-100 via-fuchsia-50 to-rose-100"
      hud={
        <>
          <HudPill tone="violet" theme="light">{score}</HudPill>
          <Hearts lives={lives} max={ASTEROID.lives} theme="light" />
          <SoundButton muted={muted} onToggle={toggle} theme="light" />
        </>
      }
    >
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <PhaserStage
          sceneFactory={createAsteroidScene}
          params={{ terms }}
          onScene={handleScene}
          onEvent={(event) => {
            if (event.type === 'ready') setReady(true);
          }}
          resetKey={resetKey}
          className="h-full w-full"
        />
        {!ready && <LoadingOverlay label={t('arcade.loading')} theme="light" />}
        <p className="pointer-events-none absolute inset-x-0 top-2 z-10 text-center text-[11px] font-black uppercase tracking-widest text-slate-500/70">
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
                'border-violet-200 bg-white text-slate-800 shadow-lg shadow-violet-100',
                laser === button.id && 'border-cyan-400 bg-cyan-100 text-cyan-800',
                wrongIndex === index && 'border-rose-400 bg-rose-100 text-rose-700',
                laser === null && wrongIndex !== index && 'hover:border-violet-400 hover:bg-violet-50',
              )}
            >
              <span className="text-[13px] font-black leading-tight sm:text-base">{button.text}</span>
              {laser === button.id && (
                <span className="pointer-events-none absolute inset-0 animate-ping bg-cyan-300/30" />
              )}
            </button>
          ))}
        </div>
      </div>
    </GameShell>
  );
}
