import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TrainFront, Trophy } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/lib/utils';
import { playTermAudio } from '@/lib/speech';
import { SURFER, canPlaySurfer } from '@/lib/games/surfer';
import PhaserStage from './PhaserStage';
import { createSurferScene } from './scenes/surferScene';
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

const DIRECTIONS = [
  { id: 'ru-zh', labelKey: 'arcade.surferDirRuZh' },
  { id: 'zh-ru', labelKey: 'arcade.surferDirZhRu' },
];

export default function SurferGame({ deck, onExit }) {
  const { t } = useLanguage();
  const terms = useMemo(() => deck?.terms || [], [deck]);
  const { save, saving } = useArcadeResult({ gameId: 'surfer', deckId: deck?.id });
  const { muted, toggle, play } = useSound();

  const [phase, setPhase] = useState('ready');
  const [ready, setReady] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [direction, setDirection] = useState('ru-zh');
  const [lives, setLives] = useState(SURFER.lives);
  const [score, setScore] = useState(0);
  const [distance, setDistance] = useState(0);
  const [hits, setHits] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [taskText, setTaskText] = useState('');
  const [toast, setToast] = useState(null);

  const phaseRef = useRef('ready');
  const statsRef = useRef({
    score: 0,
    distance: 0,
    hits: 0,
    wrong: 0,
    crashes: 0,
    bestCombo: 0,
  });
  const answersRef = useRef([]);
  const toastTimer = useRef(0);

  const endGame = useCallback(() => {
    if (phaseRef.current === 'done') return;
    phaseRef.current = 'done';
    setPhase('done');
    const stats = statsRef.current;
    save({
      score: stats.hits,
      total: stats.hits + stats.wrong + stats.crashes,
      answers: answersRef.current,
      details: {
        points: stats.score,
        distance: stats.distance,
        hits: stats.hits,
        wrong: stats.wrong,
        crashes: stats.crashes,
        bestCombo: stats.bestCombo,
        direction,
      },
    });
  }, [save, direction]);

  const showToast = useCallback((text, tone) => {
    setToast({ text, tone });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 900);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const applyStats = useCallback((event) => {
    if (typeof event.score === 'number') setScore(event.score);
    if (typeof event.distance === 'number') setDistance(event.distance);
    if (typeof event.lives === 'number') setLives(event.lives);
    if (typeof event.hits === 'number') setHits(event.hits);
    if (typeof event.bestCombo === 'number') setBestCombo(event.bestCombo);
    statsRef.current = {
      score: event.score ?? statsRef.current.score,
      distance: event.distance ?? statsRef.current.distance,
      hits: event.hits ?? statsRef.current.hits,
      wrong: event.wrong ?? statsRef.current.wrong,
      crashes: event.crashes ?? statsRef.current.crashes,
      bestCombo: event.bestCombo ?? statsRef.current.bestCombo,
    };
  }, []);

  const handleEvent = useCallback(
    (event) => {
      if (event.type === 'ready') {
        setReady(true);
        return;
      }
      if (event.type === 'round') {
        setTaskText(event.text || '');
        return;
      }
      if (event.type === 'stats') {
        applyStats(event);
        return;
      }
      if (event.type === 'hit') {
        applyStats(event);
        answersRef.current = [
          ...answersRef.current,
          answerEntry(
            { term: event.term, correct: event.correctText, category: 'surfer' },
            event.correct,
            event.text,
            0,
          ),
        ];
        if (event.correct) {
          showToast(t('arcade.surferHit'), 'good');
          if (!muted && event.term) playTermAudio(event.term);
        } else {
          showToast(t('arcade.surferWrong'), 'bad');
        }
        return;
      }
      if (event.type === 'crash') {
        applyStats(event);
        showToast(t('arcade.surferCrash'), 'bad');
        return;
      }
      if (event.type === 'over') {
        applyStats(event);
        endGame();
      }
    },
    [applyStats, endGame, showToast, t, muted],
  );

  const start = () => {
    answersRef.current = [];
    statsRef.current = {
      score: 0,
      distance: 0,
      hits: 0,
      wrong: 0,
      crashes: 0,
      bestCombo: 0,
    };
    setLives(SURFER.lives);
    setScore(0);
    setDistance(0);
    setHits(0);
    setBestCombo(0);
    setTaskText('');
    setToast(null);
    setReady(false);
    unlockSfx();
    play('click');
    setResetKey((value) => value + 1);
    phaseRef.current = 'playing';
    setPhase('playing');
  };

  const accent = 'from-amber-500 via-rose-600 to-indigo-700';
  const background = 'bg-gradient-to-b from-slate-100 via-white to-indigo-100';

  if (!canPlaySurfer(terms)) {
    return (
      <GameShell title={t('arcade.surferTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')} theme="light" background={background}>
        <StartScreen
          accent={accent}
          icon={<TrainFront size={30} />}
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
      <GameShell title={t('arcade.surferTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')} theme="light" background={background}>
        <StartScreen
          accent={accent}
          icon={<TrainFront size={30} />}
          title={t('arcade.surferTitle')}
          text={t('arcade.surferReadyText')}
          theme="light"
          bullets={[
            t('arcade.surferBulletTask'),
            t('arcade.surferBulletLane'),
            t('arcade.surferBulletJump'),
            t('arcade.surferBulletTrain'),
            t('arcade.surferBulletWrong'),
            t('arcade.surferBulletLives', { count: SURFER.lives }),
          ]}
          extra={
            <div>
              <p className="mb-2 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">
                {t('arcade.surferDirLabel')}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {DIRECTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      play('click');
                      setDirection(option.id);
                    }}
                    className={cn(
                      'rounded-2xl px-3 py-2.5 text-sm font-black transition',
                      direction === option.id
                        ? 'bg-gradient-to-r from-amber-500 to-rose-600 text-white shadow-md shadow-rose-200'
                        : 'bg-slate-100 text-slate-500 hover:bg-slate-200',
                    )}
                  >
                    {t(option.labelKey)}
                  </button>
                ))}
              </div>
            </div>
          }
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
      <GameShell title={t('arcade.surferTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')} theme="light" background={background}>
        <ResultScreen
          accent={accent}
          emoji="🛤️"
          theme="light"
          title={t('arcade.gameOver')}
          subtitle={t('arcade.surferDoneText')}
          stats={[
            { label: t('arcade.points'), value: score, tone: 'text-rose-600' },
            { label: t('arcade.surferDistanceLabel'), value: `${distance} м`, tone: 'text-indigo-600' },
            { label: t('arcade.hits'), value: hits, tone: 'text-emerald-600' },
            { label: t('arcade.bestCombo'), value: bestCombo, tone: 'text-amber-600' },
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
      title={t('arcade.surferTitle')}
      accent={accent}
      onExit={onExit}
      backLabel={t('session.toGames')}
      theme="light"
      background={background}
      hud={
        <>
          <HudPill tone="violet" theme="light">
            {distance} м
          </HudPill>
          <HudPill tone="amber" theme="light">{score}</HudPill>
          <Hearts lives={lives} max={SURFER.lives} theme="light" />
          <SoundButton muted={muted} onToggle={toggle} theme="light" />
        </>
      }
    >
      <div className="flex shrink-0 flex-col items-center gap-1 px-4 py-2">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-widest text-rose-600">
            {t('arcade.surferTaskLabel')}
          </span>
          <div className="rounded-xl bg-white px-4 py-1.5 ring-2 ring-rose-200 shadow-md shadow-rose-100">
            <span className="text-xl font-black text-slate-900 sm:text-2xl">{taskText || '…'}</span>
          </div>
        </div>
        <span className="text-[10px] font-medium text-slate-400">{t('arcade.surferHint')}</span>
      </div>

      <div className="relative mx-auto mb-2 min-h-0 w-full max-w-[640px] flex-1">
        <div className="absolute inset-0 overflow-hidden rounded-2xl ring-1 ring-rose-500/25">
          <PhaserStage
            sceneFactory={createSurferScene}
            params={{ terms, direction }}
            onEvent={handleEvent}
            resetKey={resetKey}
            className="h-full w-full touch-none"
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

      <p className="shrink-0 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-center text-[11px] font-medium text-slate-400">
        {t('arcade.surferControls')}
      </p>
    </GameShell>
  );
}