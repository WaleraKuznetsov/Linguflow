import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Rocket, Trophy } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/lib/utils';
import { RACE, canPlayRace } from '@/lib/games/race';
import PhaserStage from './PhaserStage';
import { createRaceScene } from './scenes/raceScene';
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

export default function RaceGame({ deck, onExit }) {
  const { t } = useLanguage();
  const terms = useMemo(() => deck?.terms || [], [deck]);
  const { save, saving } = useArcadeResult({ gameId: 'race', deckId: deck?.id });
  const { muted, toggle, play } = useSound();

  const [phase, setPhase] = useState('ready');
  const [ready, setReady] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [lives, setLives] = useState(RACE.lives);
  const [score, setScore] = useState(0);
  const [hits, setHits] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [position, setPosition] = useState(RACE.bots + 1);
  const [taskRu, setTaskRu] = useState('');
  const [finished, setFinished] = useState(false);
  const [toast, setToast] = useState(null);

  const phaseRef = useRef('ready');
  const statsRef = useRef({
    score: 0,
    hits: 0,
    wrong: 0,
    meteorHits: 0,
    bestCombo: 0,
    position: RACE.bots + 1,
    finished: false,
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
      total: stats.hits + stats.wrong + stats.meteorHits,
      answers: answersRef.current,
      details: {
        points: stats.score,
        position: stats.position,
        finished: stats.finished,
        hits: stats.hits,
        wrong: stats.wrong,
        meteorHits: stats.meteorHits,
        bestCombo: stats.bestCombo,
      },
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
      if (event.type === 'round') {
        setTaskRu(event.task?.ru || '');
        return;
      }
      if (event.type === 'position') {
        setPosition(event.pos);
        return;
      }
      if (event.type === 'hit') {
        setLives(event.lives);
        setScore(event.score);
        setHits(event.hits);
        setBestCombo(event.bestCombo);
        statsRef.current = {
          ...statsRef.current,
          score: event.score,
          hits: event.hits,
          wrong: event.wrong,
          meteorHits: event.meteorHits,
          bestCombo: event.bestCombo,
        };
        if (event.correct) {
          answersRef.current = [
            ...answersRef.current,
            answerEntry(
              { term: event.term, correct: event.task?.ru, category: 'race' },
              true,
              event.term?.zh,
              0,
            ),
          ];
          showToast(t('arcade.raceHit'), 'good');
        } else {
          answersRef.current = [
            ...answersRef.current,
            answerEntry(
              { term: event.task, correct: event.task?.ru, category: 'race' },
              false,
              event.text,
              0,
            ),
          ];
          showToast(t('arcade.raceWrong'), 'bad');
        }
        return;
      }
      if (event.type === 'crash') {
        setLives(event.lives);
        setScore(event.score);
        setHits(event.hits);
        setBestCombo(event.bestCombo);
        statsRef.current = {
          ...statsRef.current,
          score: event.score,
          hits: event.hits,
          wrong: event.wrong,
          meteorHits: event.meteorHits,
          bestCombo: event.bestCombo,
        };
        showToast(t('arcade.raceCrash'), 'bad');
        return;
      }
      if (event.type === 'over') {
        statsRef.current = {
          score: event.score,
          hits: event.hits,
          wrong: event.wrong,
          meteorHits: event.meteorHits,
          bestCombo: event.bestCombo,
          position: event.position,
          finished: event.finished,
        };
        setFinished(event.finished);
        setPosition(event.position);
        endGame();
      }
    },
    [endGame, showToast, t],
  );

  const start = () => {
    answersRef.current = [];
    statsRef.current = {
      score: 0,
      hits: 0,
      wrong: 0,
      meteorHits: 0,
      bestCombo: 0,
      position: RACE.bots + 1,
      finished: false,
    };
    setLives(RACE.lives);
    setScore(0);
    setHits(0);
    setBestCombo(0);
    setPosition(RACE.bots + 1);
    setTaskRu('');
    setFinished(false);
    setToast(null);
    setReady(false);
    unlockSfx();
    play('click');
    setResetKey((value) => value + 1);
    phaseRef.current = 'playing';
    setPhase('playing');
  };

  const accent = 'from-sky-500 via-blue-600 to-indigo-700';
  const background = 'bg-gradient-to-b from-sky-100 via-white to-indigo-100';

  if (!canPlayRace(terms)) {
    return (
      <GameShell title={t('arcade.raceTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')} theme="light" background={background}>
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
      <GameShell title={t('arcade.raceTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')} theme="light" background={background}>
        <StartScreen
          accent={accent}
          icon={<Rocket size={30} />}
          title={t('arcade.raceTitle')}
          text={t('arcade.raceReadyText')}
          theme="light"
          bullets={[
            t('arcade.raceBulletTask'),
            t('arcade.raceBulletSteer'),
            t('arcade.raceBulletGate'),
            t('arcade.raceBulletMeteor'),
            t('arcade.raceBulletLives', { count: RACE.lives }),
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
    const place = position;
    return (
      <GameShell title={t('arcade.raceTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')} theme="light" background={background}>
        <ResultScreen
          accent={accent}
          emoji={finished ? (place === 1 ? '🏆' : '🏁') : '💥'}
          theme="light"
          title={
            finished
              ? place === 1
                ? t('arcade.raceWinTitle')
                : t('arcade.raceFinishTitle')
              : t('arcade.gameOver')
          }
          subtitle={
            finished
              ? place === 1
                ? t('arcade.raceWinText')
                : t('arcade.raceFinishText', { pos: place })
              : t('arcade.raceDoneText')
          }
          stats={[
            { label: t('arcade.points'), value: score, tone: 'text-sky-600' },
            { label: t('arcade.racePlaceLabel'), value: `${place}/${RACE.bots + 1}`, tone: 'text-indigo-600' },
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
      title={t('arcade.raceTitle')}
      accent={accent}
      onExit={onExit}
      backLabel={t('session.toGames')}
      theme="light"
      background={background}
      hud={
        <>
          <HudPill tone="cyan" theme="light">
            {position}/{RACE.bots + 1}
          </HudPill>
          <HudPill tone="amber" theme="light">{score}</HudPill>
          <Hearts lives={lives} max={RACE.lives} theme="light" />
          <SoundButton muted={muted} onToggle={toggle} theme="light" />
        </>
      }
    >
      <div className="flex shrink-0 flex-col items-center gap-1 px-4 py-2">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-widest text-sky-600">
            {t('arcade.raceTaskLabel')}
          </span>
          <div className="rounded-xl bg-white px-4 py-1.5 ring-2 ring-sky-200 shadow-md shadow-sky-100">
            <span className="text-xl font-black text-slate-900 sm:text-2xl">{taskRu || '…'}</span>
          </div>
        </div>
        <span className="text-[10px] font-medium text-slate-400">{t('arcade.raceHint')}</span>
      </div>

      <div className="relative mx-2 mb-2 min-h-0 flex-1">
        <div className="absolute inset-0 overflow-hidden rounded-2xl ring-1 ring-sky-500/25">
          <PhaserStage
            sceneFactory={createRaceScene}
            params={{ terms }}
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
        {t('arcade.raceControls')}
      </p>
    </GameShell>
  );
}