import { useCallback, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Trophy } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { CATCHER, canPlayCatcher } from '@/lib/games/catcher';
import PhaserStage from './PhaserStage';
import { createCatcherScene } from './scenes/catcherScene';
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

export default function CatcherGame({ deck, onExit }) {
  const { t } = useLanguage();
  const terms = useMemo(() => deck?.terms || [], [deck]);
  const { save, saving } = useArcadeResult({ gameId: 'catcher', deckId: deck?.id });
  const { muted, toggle, play } = useSound();

  const [phase, setPhase] = useState('ready');
  const [ready, setReady] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [target, setTarget] = useState(null);
  const [lives, setLives] = useState(CATCHER.lives);
  const [score, setScore] = useState(0);
  const [caught, setCaught] = useState(0);
  const [misses, setMisses] = useState(0);

  const phaseRef = useRef('ready');
  const livesRef = useRef(CATCHER.lives);
  const caughtRef = useRef(0);
  const scoreRef = useRef(0);
  const missesRef = useRef(0);
  const answersRef = useRef([]);

  const endGame = useCallback(() => {
    if (phaseRef.current === 'done') return;
    phaseRef.current = 'done';
    setPhase('done');
    save({
      score: caughtRef.current,
      total: caughtRef.current + missesRef.current,
      answers: answersRef.current,
      details: {
        points: scoreRef.current,
        caught: caughtRef.current,
        misses: missesRef.current,
      },
    });
  }, [save]);

  const handleEvent = useCallback(
    (event) => {
      if (event.type === 'ready') {
        setReady(true);
        return;
      }
      if (event.type === 'round') {
        setTarget(event.target);
        return;
      }
      if (event.type === 'catch') {
        livesRef.current = event.lives;
        caughtRef.current = event.caught;
        missesRef.current = event.misses;
        scoreRef.current = event.score;
        setLives(event.lives);
        setCaught(event.caught);
        setMisses(event.misses);
        setScore(event.score);
        answersRef.current = [
          ...answersRef.current,
          answerEntry(
            { term: event.term, correct: event.term?.ru, category: 'catcher' },
            Boolean(event.correct),
            event.correct ? 'caught' : event.text,
            0,
          ),
        ];
        if (event.lives <= 0) endGame();
        return;
      }
      if (event.type === 'miss') {
        livesRef.current = event.lives;
        caughtRef.current = event.caught;
        missesRef.current = event.misses;
        scoreRef.current = event.score;
        setLives(event.lives);
        setCaught(event.caught);
        setMisses(event.misses);
        setScore(event.score);
        answersRef.current = [
          ...answersRef.current,
          answerEntry(
            { term: event.term, correct: event.term?.ru, category: 'catcher' },
            false,
            t('arcade.missedCorrect'),
            0,
          ),
        ];
        if (event.lives <= 0) endGame();
        return;
      }
      if (event.type === 'over') {
        livesRef.current = 0;
        caughtRef.current = event.caught;
        missesRef.current = event.misses;
        scoreRef.current = event.score;
        setLives(0);
        setCaught(event.caught);
        setMisses(event.misses);
        setScore(event.score);
        endGame();
      }
    },
    [endGame, t],
  );

  const start = () => {
    answersRef.current = [];
    livesRef.current = CATCHER.lives;
    caughtRef.current = 0;
    scoreRef.current = 0;
    missesRef.current = 0;
    setLives(CATCHER.lives);
    setCaught(0);
    setScore(0);
    setMisses(0);
    setTarget(null);
    setReady(false);
    unlockSfx();
    play('click');
    setResetKey((value) => value + 1);
    phaseRef.current = 'playing';
    setPhase('playing');
  };

  const accent = 'from-cyan-600 to-blue-700';

  if (!canPlayCatcher(terms)) {
    return (
      <GameShell title={t('arcade.catcherTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')} theme="light" background="bg-gradient-to-b from-cyan-100 via-white to-pink-100">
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
      <GameShell title={t('arcade.catcherTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')} theme="light" background="bg-gradient-to-b from-cyan-100 via-white to-pink-100">
        <StartScreen
          accent={accent}
          icon={<ArrowLeftRight size={30} />}
          title={t('arcade.catcherTitle')}
          text={t('arcade.catcherReadyText')}
          theme="light"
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
      <GameShell title={t('arcade.catcherTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')} theme="light" background="bg-gradient-to-b from-cyan-100 via-white to-pink-100">
        <ResultScreen
          accent={accent}
          emoji="💥"
          theme="light"
          title={t('arcade.gameOver')}
          subtitle={t('arcade.catcherDoneText')}
          stats={[
            { label: t('arcade.points'), value: score, tone: 'text-cyan-600' },
            { label: t('arcade.hits'), value: caught, tone: 'text-emerald-600' },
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
      title={t('arcade.catcherTitle')}
      accent={accent}
      onExit={onExit}
      backLabel={t('session.toGames')}
      theme="light"
      background="bg-gradient-to-b from-cyan-100 via-white to-pink-100"
      hud={
        <>
          <HudPill tone="cyan" theme="light">{score}</HudPill>
          <Hearts lives={lives} max={CATCHER.lives} theme="light" />
          <SoundButton muted={muted} onToggle={toggle} theme="light" />
        </>
      }
    >
      <div className="flex shrink-0 flex-col items-center gap-1 px-4 py-2.5">
        <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">
          {t('arcade.catchTranslation')}
        </p>
        <div className="rounded-2xl bg-white px-6 py-2 ring-2 ring-cyan-200 shadow-lg shadow-cyan-100">
          <span className="text-4xl font-black text-slate-900 sm:text-5xl">{target?.zh || '…'}</span>
        </div>
        {target?.pinyin && (
          <span className="text-[11px] font-bold tracking-wide text-cyan-600/70">{target.pinyin}</span>
        )}
      </div>

      <div className="relative mx-2 mb-2 min-h-0 flex-1 overflow-hidden rounded-2xl border border-cyan-200 bg-sky-50 shadow-inner">
        <PhaserStage
          sceneFactory={createCatcherScene}
          params={{ terms }}
          onEvent={handleEvent}
          resetKey={resetKey}
          className="h-full w-full touch-none"
        />
        {!ready && <LoadingOverlay label={t('arcade.loading')} theme="light" />}
      </div>

      <p className="shrink-0 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-center text-[11px] font-medium text-slate-400">
        {t('arcade.catcherControls')}
      </p>
    </GameShell>
  );
}
