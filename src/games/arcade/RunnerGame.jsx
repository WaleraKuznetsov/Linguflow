import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Footprints, Trophy } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/lib/utils';
import { RUNNER, canPlayRunner } from '@/lib/games/runner';
import PhaserStage from './PhaserStage';
import { createRunnerScene } from './scenes/runnerScene';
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

export default function RunnerGame({ deck, onExit }) {
  const { t } = useLanguage();
  const terms = useMemo(() => deck?.terms || [], [deck]);
  const { save, saving } = useArcadeResult({ gameId: 'runner', deckId: deck?.id });
  const { muted, toggle, play } = useSound();

  const [phase, setPhase] = useState('ready');
  const [ready, setReady] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [lives, setLives] = useState(RUNNER.lives);
  const [score, setScore] = useState(0);
  const [collected, setCollected] = useState(0);
  const [taskRu, setTaskRu] = useState('');
  const [toast, setToast] = useState(null);

  const phaseRef = useRef('ready');
  const sceneRef = useRef(null);
  const answersRef = useRef([]);
  const livesRef = useRef(RUNNER.lives);
  const collectedRef = useRef(0);
  const scoreRef = useRef(0);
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

  const handleEvent = useCallback(
    (event) => {
      if (event.type === 'ready') {
        setReady(true);
        return;
      }
      if (event.type === 'collect') {
        collectedRef.current += 1;
        scoreRef.current += RUNNER.pointsPerCollect;
        setCollected(collectedRef.current);
        setScore(scoreRef.current);
        if (event.term) {
          answersRef.current = [
            ...answersRef.current,
            answerEntry(
              { term: event.term, correct: event.term.ru, category: 'runner' },
              true,
              event.term.zh,
              0,
            ),
          ];
        }
        showToast(t('arcade.runnerCollected'), 'good');
      } else if (event.type === 'crash') {
        livesRef.current = Math.max(0, livesRef.current - 1);
        setLives(livesRef.current);
        showToast(t('arcade.runnerHit'), 'bad');
      } else if (event.type === 'miss') {
        livesRef.current = Math.max(0, livesRef.current - 1);
        setLives(livesRef.current);
        showToast(t('arcade.runnerMissed'), 'bad');
      } else if (event.type === 'wave') {
        setTaskRu(event.task?.ru || '');
      } else if (event.type === 'over') {
        endGame();
      }
    },
    [endGame, showToast, t],
  );

  const jump = () => sceneRef.current?.queueJump();

  const start = () => {
    answersRef.current = [];
    livesRef.current = RUNNER.lives;
    collectedRef.current = 0;
    scoreRef.current = 0;
    setLives(RUNNER.lives);
    setCollected(0);
    setScore(0);
    setTaskRu('');
    setToast(null);
    setReady(false);
    unlockSfx();
    play('click');
    setResetKey((value) => value + 1);
    phaseRef.current = 'playing';
    setPhase('playing');
  };

  const accent = 'from-emerald-600 to-teal-700';

  if (!canPlayRunner(terms)) {
    return (
      <GameShell title={t('arcade.runnerTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')} theme="light">
        <StartScreen
          accent={accent}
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

  if (phase === 'ready') {
    return (
      <GameShell title={t('arcade.runnerTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')} theme="light">
        <StartScreen
          accent={accent}
          icon={<Footprints size={30} />}
          title={t('arcade.runnerTitle')}
          text={t('arcade.runnerReadyText')}
          theme="light"
          bullets={[
            t('arcade.runnerBulletTask'),
            t('arcade.runnerBulletJump'),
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
      <GameShell title={t('arcade.runnerTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')} theme="light">
        <ResultScreen
          accent={accent}
          emoji="🏃"
          theme="light"
          title={t('arcade.gameOver')}
          subtitle={t('arcade.runnerDoneText')}
          stats={[
            { label: t('arcade.points'), value: score, tone: 'text-emerald-600' },
            { label: t('arcade.termsRecognized'), value: collected, tone: 'text-teal-600' },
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
      theme="light"
      hud={
        <>
          <HudPill tone="amber" theme="light">{score}</HudPill>
          <Hearts lives={lives} max={RUNNER.lives} theme="light" />
          <SoundButton muted={muted} onToggle={toggle} theme="light" />
        </>
      }
    >
      <div className="flex shrink-0 flex-col items-center gap-1 px-4 py-2">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600">
            {t('arcade.runnerTaskLabel')}
          </span>
          <div className="rounded-xl bg-white px-4 py-1.5 ring-2 ring-emerald-200 shadow-md shadow-emerald-100">
            <span className="text-xl font-black text-slate-900 sm:text-2xl">{taskRu || '…'}</span>
          </div>
        </div>
        <span className="text-[10px] font-medium text-slate-400">{t('arcade.runnerHint')}</span>
      </div>

      <div className="relative mx-2 mb-2 min-h-0 flex-1">
        <div className="absolute inset-0 overflow-hidden rounded-2xl ring-1 ring-emerald-500/25">
          <PhaserStage
            sceneFactory={createRunnerScene}
            params={{ terms }}
            onEvent={handleEvent}
            onScene={(scene) => {
              sceneRef.current = scene;
            }}
            resetKey={resetKey}
            className="h-full w-full"
          />
          {!ready && <LoadingOverlay label={t('arcade.loading')} theme="light" />}
        </div>

        {toast && (
          <div
            className={cn(
              'pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-full px-4 py-1.5 text-sm font-black backdrop-blur animate-in fade-in zoom-in-95',
              toast.tone === 'good'
                ? 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200'
                : 'bg-rose-100 text-rose-600 ring-1 ring-rose-200',
              'shadow-lg',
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
