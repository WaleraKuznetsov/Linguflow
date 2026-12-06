import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Footprints, Trophy } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/lib/utils';
import {
  RUNNER,
  canPlayRunner,
  createRunnerState,
  speedScaleFor,
  stepRunner,
} from '@/lib/games/runner';
import { drawScene, worldWidthFor } from './runnerScene';
import { useArcadeResult, answerEntry } from './useArcadeResult';
import { GameShell, Hearts, HudPill, ResultScreen, StartScreen } from './ui';

const FALLBACK_WIDTH = 640;

export default function RunnerGame({ deck, onExit }) {
  const { t } = useLanguage();
  const terms = useMemo(() => deck?.terms || [], [deck]);
  const { save, saving } = useArcadeResult({ gameId: 'runner', deckId: deck?.id });

  const [phase, setPhase] = useState('ready');
  const [lives, setLives] = useState(RUNNER.lives);
  const [score, setScore] = useState(0);
  const [collected, setCollected] = useState(0);
  const [taskRu, setTaskRu] = useState('');
  const [toast, setToast] = useState(null);

  const phaseRef = useRef('ready');
  const stateRef = useRef(null);
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const jumpRef = useRef(false);
  const rafRef = useRef(0);
  const lastRef = useRef(0);
  const answersRef = useRef([]);
  const burstsRef = useRef([]);
  const livesRef = useRef(RUNNER.lives);
  const collectedRef = useRef(0);
  const scoreRef = useRef(0);
  const sizeRef = useRef({ width: FALLBACK_WIDTH, height: 320 });
  const toastTimer = useRef(0);

  const endGame = useCallback(() => {
    if (phaseRef.current === 'done') return;
    phaseRef.current = 'done';
    setPhase('done');
    save({
      score: collectedRef.current,
      total: collectedRef.current,
      answers: answersRef.current,
      details: { points: scoreRef.current, collected: collectedRef.current },
    });
  }, [save]);

  const showToast = useCallback((text, tone) => {
    setToast({ text, tone });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 900);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  useEffect(() => {
    if (phase !== 'playing') return undefined;
    let state = stateRef.current;
    if (!state) return undefined;

    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return undefined;

    const applySize = () => {
      const dpr = window.devicePixelRatio || 1;
      const cssWidth = wrap.clientWidth || FALLBACK_WIDTH;
      const cssHeight = wrap.clientHeight || 320;
      canvas.width = Math.round(cssWidth * dpr);
      canvas.height = Math.round(cssHeight * dpr);
      canvas.style.width = `${cssWidth}px`;
      canvas.style.height = `${cssHeight}px`;
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sizeRef.current = { width: cssWidth, height: cssHeight };
    };

    applySize();
    const observer = new ResizeObserver(applySize);
    observer.observe(wrap);

    lastRef.current = performance.now();
    const loop = (now) => {
      if (phaseRef.current !== 'playing') return;
      const rawDt = Math.min(120, now - lastRef.current) / 1000;
      lastRef.current = now;

      const { width, height } = sizeRef.current;
      const worldWidth = worldWidthFor(width, height);
      const result = stepRunner(state, rawDt, {
        jump: jumpRef.current,
        worldWidth,
        speedScale: speedScaleFor(worldWidth),
      });
      jumpRef.current = false;
      state = result.state;

      for (const event of result.events) {
        if (event.type === 'collect') {
          collectedRef.current += 1;
          scoreRef.current += RUNNER.pointsPerCollect;
          setCollected(collectedRef.current);
          setScore(scoreRef.current);
          const term = state.pool.find((item) => item.id === event.obstacle.termId);
          if (term) {
            answersRef.current = [
              ...answersRef.current,
              answerEntry({ term, correct: term.ru, category: 'runner' }, true, term.zh, 0),
            ];
          }
          burstsRef.current = [
            ...burstsRef.current,
            {
              id: `c${now}`,
              x: event.obstacle.x,
              y: RUNNER.obstacleHeight * 0.9,
              color: '#34d399',
              label: `+${RUNNER.pointsPerCollect}`,
              at: now,
            },
          ];
          showToast(t('arcade.runnerCollected'), 'good');
        } else if (event.type === 'crash') {
          livesRef.current = Math.max(0, livesRef.current - 1);
          setLives(livesRef.current);
          burstsRef.current = [
            ...burstsRef.current,
            { id: `h${now}`, x: event.obstacle.x, y: RUNNER.obstacleHeight, color: '#f87171', label: '✕', at: now },
          ];
          showToast(t('arcade.runnerHit'), 'bad');
        } else if (event.type === 'miss') {
          livesRef.current = Math.max(0, livesRef.current - 1);
          setLives(livesRef.current);
          showToast(t('arcade.runnerMissed'), 'bad');
        } else if (event.type === 'wave') {
          setTaskRu(event.task.ru);
        }
      }

      const keep = drawScene(
        canvas.getContext('2d'),
        state,
        burstsRef.current,
        width,
        height,
        now,
      );
      if (keep !== burstsRef.current.length) {
        burstsRef.current = burstsRef.current.filter((burst) => now - burst.at < 600);
      }

      if (state.status === 'over') {
        endGame();
        return;
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafRef.current);
      observer.disconnect();
    };
  }, [phase, endGame, showToast, t]);

  const jump = () => {
    if (phaseRef.current === 'playing') jumpRef.current = true;
  };

  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const onKey = (event) => {
      if (event.code === 'Space' || event.key === 'ArrowUp' || event.key === 'w' || event.key === 'ц') {
        event.preventDefault();
        jump();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  const start = () => {
    const initial = createRunnerState(
      terms,
      Math.random,
      worldWidthFor(sizeRef.current.width, sizeRef.current.height),
    );
    answersRef.current = [];
    burstsRef.current = [];
    livesRef.current = RUNNER.lives;
    collectedRef.current = 0;
    scoreRef.current = 0;
    stateRef.current = initial;
    setLives(RUNNER.lives);
    setCollected(0);
    setScore(0);
    setTaskRu(initial?.task.ru || '');
    setToast(null);
    phaseRef.current = 'playing';
    setPhase('playing');
  };

  const accent = 'from-emerald-600 to-teal-700';

  if (!canPlayRunner(terms)) {
    return (
      <GameShell title={t('arcade.runnerTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')}>
        <StartScreen
          accent={accent}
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

  if (phase === 'ready') {
    return (
      <GameShell title={t('arcade.runnerTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')}>
        <StartScreen
          accent={accent}
          icon={<Footprints size={30} />}
          title={t('arcade.runnerTitle')}
          text={t('arcade.runnerReadyText')}
          bullets={[
            t('arcade.runnerBulletTask'),
            t('arcade.runnerBulletGate'),
            t('arcade.runnerBulletWall'),
            t('arcade.runnerBulletLives', { count: RUNNER.lives }),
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
      <GameShell title={t('arcade.runnerTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')}>
        <ResultScreen
          accent={accent}
          emoji="🏃"
          title={t('arcade.gameOver')}
          subtitle={t('arcade.runnerDoneText')}
          stats={[
            { label: t('arcade.points'), value: score, tone: 'text-emerald-300' },
            { label: t('arcade.termsRecognized'), value: collected, tone: 'text-teal-300' },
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
      title={t('arcade.runnerTitle')}
      accent={accent}
      onExit={onExit}
      backLabel={t('session.toGames')}
      hud={
        <>
          <HudPill tone="amber">{score}</HudPill>
          <Hearts lives={lives} max={RUNNER.lives} />
        </>
      }
    >
      <div className="flex shrink-0 flex-col items-center gap-1 px-4 py-2">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-widest text-white/40">
            {t('arcade.runnerTaskLabel')}
          </span>
          <div className="rounded-xl bg-white/10 px-4 py-1 ring-1 ring-emerald-400/50 shadow-[0_0_18px_rgba(52,211,153,0.3)]">
            <span className="text-lg font-black text-white sm:text-xl">{taskRu || '…'}</span>
          </div>
        </div>
        <span className="text-[10px] font-medium text-white/35">{t('arcade.runnerHint')}</span>
      </div>

      <div className="relative mx-2 mb-2 min-h-0 flex-1">
        <div ref={wrapRef} className="absolute inset-0 overflow-hidden rounded-2xl ring-1 ring-emerald-500/25">
          <canvas ref={canvasRef} className="block h-full w-full" />
        </div>

        <button
          type="button"
          onPointerDown={(event) => {
            event.preventDefault();
            jump();
          }}
          className="absolute inset-0 z-10 h-full w-full cursor-pointer select-none outline-none"
          aria-label={t('arcade.runnerJumpBtn')}
        />

        {toast && (
          <div
            className={cn(
              'pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-full px-4 py-1.5 text-sm font-black backdrop-blur animate-in fade-in zoom-in-95',
              toast.tone === 'good'
                ? 'bg-emerald-500/25 text-emerald-200'
                : 'bg-rose-500/25 text-rose-200',
            )}
          >
            {toast.text}
          </div>
        )}
      </div>

      <div className="shrink-0 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-center">
        <button
          type="button"
          onPointerDown={(event) => {
            event.preventDefault();
            jump();
          }}
          className="mx-auto flex h-14 w-[min(22rem,80%)] select-none items-center justify-center gap-2 rounded-2xl bg-emerald-500 text-lg font-black text-white shadow-lg shadow-emerald-900/40 transition-all active:scale-95"
        >
          <Footprints size={20} /> {t('arcade.runnerJumpBtn')}
        </button>
      </div>
    </GameShell>
  );
}
