import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Play, Trophy } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/lib/utils';
import {
  CATCHER,
  canPlayCatcher,
  catcherFallMs,
  catcherPoints,
  clampPlatform,
} from '@/lib/games/catcher';
import { buildCatcherRound } from '@/lib/games/catcher';
import { useArcadeResult, answerEntry } from './useArcadeResult';
import { GameShell, Hearts, HudPill, ResultScreen, StartScreen } from './ui';

export default function CatcherGame({ deck, onExit }) {
  const { t } = useLanguage();
  const terms = useMemo(() => deck?.terms || [], [deck]);
  const { save, saving } = useArcadeResult({ gameId: 'catcher', deckId: deck?.id });

  const [phase, setPhase] = useState('ready');
  const [target, setTarget] = useState(null);
  const [lives, setLives] = useState(CATCHER.lives);
  const [score, setScore] = useState(0);
  const [caught, setCaught] = useState(0);
  const [misses, setMisses] = useState(0);
  const [plates, setPlates] = useState([]);
  const [bursts, setBursts] = useState([]);

  const phaseRef = useRef('ready');
  const livesRef = useRef(CATCHER.lives);
  const caughtRef = useRef(0);
  const scoreRef = useRef(0);
  const missesRef = useRef(0);
  const answersRef = useRef([]);
  const targetRef = useRef(null);

  const fieldRef = useRef(null);
  const platformRef = useRef(null);
  const plateEls = useRef(new Map());
  const platform = useRef(0.5);
  const waveRef = useRef([]);
  const rafRef = useRef(0);
  const lastRef = useRef(0);
  const nextWaveAt = useRef(0);
  const counter = useRef(0);

  const registerPlate = useCallback((key, node) => {
    if (node) plateEls.current.set(key, node);
    else plateEls.current.delete(key);
  }, []);

  const endGame = useCallback(() => {
    if (phaseRef.current === 'done') return;
    phaseRef.current = 'done';
    setPhase('done');
    save({
      score: caughtRef.current,
      total: caughtRef.current + missesRef.current,
      answers: answersRef.current,
      details: { points: scoreRef.current, caught: caughtRef.current, misses: missesRef.current },
    });
  }, [save]);

  const loseLife = useCallback(
    (reason) => {
      missesRef.current += 1;
      livesRef.current = Math.max(0, livesRef.current - 1);
      setMisses(missesRef.current);
      setLives(livesRef.current);
      if (reason) {
        answersRef.current = [
          ...answersRef.current,
          answerEntry({ term: targetRef.current, correct: targetRef.current?.ru, category: 'catcher' }, false, reason, 0),
        ];
      }
      if (livesRef.current <= 0) endGame();
    },
    [endGame],
  );

  const spawnWave = useCallback(
    (now) => {
      const round = buildCatcherRound(terms);
      if (!round) return;
      targetRef.current = round.target;
      setTarget(round.target);

      const count = round.options.length;
      waveRef.current = round.options.map((option, index) => {
        counter.current += 1;
        return {
          key: `p${counter.current}`,
          id: option.id,
          text: option.text,
          correct: option.correct,
          x: (index + 0.5) / count,
          progress: 0,
          durationMs: catcherFallMs(caughtRef.current),
          resolved: false,
        };
      });
      nextWaveAt.current = now + 600;
      setPlates(waveRef.current.map(({ key, text, x }) => ({ key, text, x })));
    },
    [terms],
  );

  useEffect(() => {
    if (phase !== 'playing') return undefined;
    lastRef.current = performance.now();
    nextWaveAt.current = performance.now() + 400;

    const loop = (now) => {
      if (phaseRef.current !== 'playing') return;
      const delta = Math.min(120, now - lastRef.current);
      lastRef.current = now;
      const height = fieldRef.current?.clientHeight || 400;
      const platformWidth = fieldRef.current?.clientWidth
        ? CATCHER.platformWidth
        : CATCHER.platformWidth;

      if (waveRef.current.length === 0 && now >= nextWaveAt.current) {
        spawnWave(now);
      }

      let caughtCorrect = false;
      let caughtWrong = null;
      let missedCorrect = false;

      for (const plate of waveRef.current) {
        if (plate.resolved) continue;
        plate.progress = Math.min(1.05, plate.progress + delta / plate.durationMs);
        const el = plateEls.current.get(plate.key);
        if (el) {
          const px = plate.x * (fieldRef.current?.clientWidth || 320);
          el.style.transform = `translate3d(${px}px, ${plate.progress * height}px, 0) translateX(-50%)`;
        }

        const atPlatform = plate.progress >= 0.88 && !plate.checked;
        const dx = Math.abs(plate.x - platform.current);
        const hit = dx <= platformWidth / 2 + 0.09;
        if (atPlatform && hit) {
          plate.checked = true;
          plate.resolved = true;
          if (plate.correct) caughtCorrect = true;
          else caughtWrong = plate;
        } else if (plate.progress >= 1) {
          plate.resolved = true;
          if (plate.correct) missedCorrect = true;
        }
      }

      if (caughtCorrect) {
        caughtRef.current += 1;
        scoreRef.current = catcherPoints(caughtRef.current);
        setCaught(caughtRef.current);
        setScore(scoreRef.current);
        answersRef.current = [
          ...answersRef.current,
          answerEntry({ term: targetRef.current, correct: targetRef.current?.ru, category: 'catcher' }, true, 'caught', 0),
        ];
        const id = `b${now}`;
        setBursts((prev) => [...prev, { id, x: platform.current, type: 'hit' }]);
        window.setTimeout(() => setBursts((prev) => prev.filter((item) => item.id !== id)), 600);
        waveRef.current = [];
        setPlates([]);
        nextWaveAt.current = now + 500;
      } else if (caughtWrong) {
        const id = `b${now}w`;
        setBursts((prev) => [...prev, { id, x: caughtWrong.x, type: 'miss' }]);
        window.setTimeout(() => setBursts((prev) => prev.filter((item) => item.id !== id)), 600);
        waveRef.current = waveRef.current.filter((item) => item.key !== caughtWrong.key);
        setPlates(waveRef.current.map(({ key, text, x }) => ({ key, text, x })));
        loseLife(caughtWrong.text);
      } else if (missedCorrect) {
        loseLife(t('arcade.missedCorrect'));
        waveRef.current = [];
        setPlates([]);
        nextWaveAt.current = now + 500;
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [phase, spawnWave, loseLife, t]);

  const movePlatform = useCallback((clientX) => {
    if (phaseRef.current !== 'playing') return;
    const rect = fieldRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = clampPlatform((clientX - rect.left) / rect.width);
    platform.current = x;
    if (platformRef.current) {
      platformRef.current.style.left = `${x * 100}%`;
    }
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const onKey = (event) => {
      if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'ф') {
        platform.current = clampPlatform(platform.current - 0.06);
      } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'в') {
        platform.current = clampPlatform(platform.current + 0.06);
      } else {
        return;
      }
      event.preventDefault();
      if (platformRef.current) platformRef.current.style.left = `${platform.current * 100}%`;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  const start = () => {
    waveRef.current = [];
    plateEls.current.clear();
    answersRef.current = [];
    platform.current = 0.5;
    if (platformRef.current) platformRef.current.style.left = '50%';
    livesRef.current = CATCHER.lives;
    caughtRef.current = 0;
    scoreRef.current = 0;
    missesRef.current = 0;
    setLives(CATCHER.lives);
    setCaught(0);
    setScore(0);
    setMisses(0);
    setTarget(null);
    setPlates([]);
    setBursts([]);
    phaseRef.current = 'playing';
    setPhase('playing');
  };

  if (!canPlayCatcher(terms)) {
    return (
      <GameShell title={t('arcade.catcherTitle')} accent="from-cyan-600 to-blue-700" onExit={onExit} backLabel={t('session.toGames')}>
        <StartScreen
          accent="from-cyan-600 to-blue-700"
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

  const accent = 'from-cyan-600 to-blue-700';

  if (phase === 'ready') {
    return (
      <GameShell title={t('arcade.catcherTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')}>
        <StartScreen
          accent={accent}
          icon={<ArrowLeftRight size={30} />}
          title={t('arcade.catcherTitle')}
          text={t('arcade.catcherReadyText')}
          bullets={[
            t('arcade.catcherBulletTask'),
            t('arcade.catcherBulletMove'),
            t('arcade.catcherBulletLives', { count: CATCHER.lives }),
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
      <GameShell title={t('arcade.catcherTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')}>
        <ResultScreen
          accent={accent}
          emoji="💥"
          title={t('arcade.gameOver')}
          subtitle={t('arcade.catcherDoneText')}
          stats={[
            { label: t('arcade.points'), value: score, tone: 'text-cyan-300' },
            { label: t('arcade.hits'), value: caught, tone: 'text-emerald-300' },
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
      title={t('arcade.catcherTitle')}
      accent={accent}
      onExit={onExit}
      backLabel={t('session.toGames')}
      hud={
        <>
          <HudPill tone="cyan">{score}</HudPill>
          <Hearts lives={lives} max={CATCHER.lives} />
        </>
      }
    >
      <div className="flex shrink-0 flex-col items-center gap-1 px-4 py-2.5">
        <p className="text-[11px] font-black uppercase tracking-widest text-white/40">
          {t('arcade.catchTranslation')}
        </p>
        <div className="rounded-2xl bg-white/10 px-6 py-2 ring-1 ring-cyan-400/40 shadow-[0_0_25px_rgba(34,211,238,0.25)]">
          <span className="text-4xl font-black text-white sm:text-5xl">{target?.zh || '…'}</span>
        </div>
        {target?.pinyin && (
          <span className="text-[11px] font-bold tracking-wide text-cyan-200/60">{target.pinyin}</span>
        )}
      </div>

      <div
        ref={fieldRef}
        onPointerMove={(event) => movePlatform(event.clientX)}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture?.(event.pointerId);
          movePlatform(event.clientX);
        }}
        className="relative mx-2 mb-2 min-h-0 flex-1 touch-none select-none overflow-hidden rounded-2xl border border-cyan-500/25 bg-gradient-to-b from-slate-950 via-slate-900 to-indigo-950"
      >
        <div className="pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(1.5px_1.5px_at_30px_40px,#fff,transparent),radial-gradient(1px_1px_at_120px_90px,#fff,transparent),radial-gradient(1.5px_1.5px_at_210px_30px,#fff,transparent),radial-gradient(1px_1px_at_280px_140px,#fff,transparent)] [background-size:340px_200px]" />

        {plates.map((plate) => (
          <div
            key={plate.key}
            ref={(node) => registerPlate(plate.key, node)}
            className="absolute left-0 top-0 will-change-transform"
          >
            <div className="whitespace-nowrap rounded-xl bg-white/10 px-3 py-2 text-base font-black text-white shadow-[0_0_18px_rgba(34,211,238,0.3)] ring-1 ring-white/20 backdrop-blur sm:text-lg">
              {plate.text}
            </div>
          </div>
        ))}

        {bursts.map((item) => (
          <div
            key={item.id}
            className="pointer-events-none absolute bottom-14"
            style={{ left: `${item.x * 100}%` }}
          >
            <span
              className={cn(
                'absolute -left-8 -top-8 block h-16 w-16 animate-ping rounded-full',
                item.type === 'hit' ? 'bg-emerald-400/40' : 'bg-rose-500/35',
              )}
            />
            <span
              className={cn(
                'relative -translate-x-1/2 text-lg font-black',
                item.type === 'hit' ? 'text-emerald-300' : 'text-rose-300',
              )}
            >
              {item.type === 'hit' ? `+${CATCHER.pointsPerCatch}` : '✕'}
            </span>
          </div>
        ))}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-cyan-500/15 to-transparent" />

        <div
          ref={platformRef}
          className="absolute bottom-3 h-4 w-[26%] -translate-x-1/2 rounded-full bg-gradient-to-r from-cyan-300 to-blue-400 shadow-[0_0_20px_rgba(34,211,238,0.7)]"
          style={{ left: '50%' }}
        >
          <span className="absolute inset-x-2 top-0 h-1 rounded-full bg-white/50" />
        </div>
      </div>

      <p className="shrink-0 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-center text-[11px] font-medium text-white/40">
        {t('arcade.catcherControls')}
      </p>
    </GameShell>
  );
}
