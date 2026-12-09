import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Sword, Trophy } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/lib/utils';
import { NINJA, canPlayNinja } from '@/lib/games/ninja';
import PhaserStage from './PhaserStage';
import { createNinjaScene } from './scenes/ninjaScene';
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

export default function NinjaGame({ deck, onExit }) {
  const { t } = useLanguage();
  const terms = useMemo(() => deck?.terms || [], [deck]);
  const { save, saving } = useArcadeResult({ gameId: 'ninja', deckId: deck?.id });
  const { muted, toggle, play } = useSound();

  const [phase, setPhase] = useState('ready');
  const [ready, setReady] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [lives, setLives] = useState(NINJA.lives);
  const [score, setScore] = useState(0);
  const [hits, setHits] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [level, setLevel] = useState(1);
  const [taskRu, setTaskRu] = useState('');
  const [boss, setBoss] = useState(null);
  const [won, setWon] = useState(false);
  const [toast, setToast] = useState(null);

  const phaseRef = useRef('ready');
  const statsRef = useRef({ score: 0, hits: 0, wrong: 0, misses: 0, bestCombo: 0, level: 1 });
  const answersRef = useRef([]);
  const toastTimer = useRef(0);
  const bossHintRef = useRef(false);

  const endGame = useCallback(() => {
    if (phaseRef.current === 'done') return;
    phaseRef.current = 'done';
    setPhase('done');
    const stats = statsRef.current;
    save({
      score: stats.hits,
      total: stats.hits + stats.wrong + stats.misses,
      answers: answersRef.current,
      details: {
        points: stats.score,
        hits: stats.hits,
        wrong: stats.wrong,
        misses: stats.misses,
        bestCombo: stats.bestCombo,
        level: stats.level,
        won: Boolean(stats.won),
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
          misses: event.misses,
        };
        if (event.correct && event.term) {
          answersRef.current = [
            ...answersRef.current,
            answerEntry(
              { term: event.term, correct: event.task?.ru, category: 'ninja' },
              true,
              event.term.zh,
              0,
            ),
          ];
          showToast(t('arcade.ninjaHit'), 'good');
        } else if (event.kind === 'bomb') {
          showToast(t('arcade.ninjaBomb'), 'bad');
        } else {
          answersRef.current = [
            ...answersRef.current,
            answerEntry(
              { term: event.task, correct: event.task?.ru, category: 'ninja' },
              false,
              event.text,
              0,
            ),
          ];
          showToast(t('arcade.ninjaWrong'), 'bad');
        }
        return;
      }
      if (event.type === 'miss') {
        setLives(event.lives);
        setScore(event.score);
        setHits(event.hits);
        setBestCombo(event.bestCombo);
        statsRef.current = {
          ...statsRef.current,
          score: event.score,
          hits: event.hits,
          wrong: event.wrong,
          misses: event.misses,
        };
        answersRef.current = [
          ...answersRef.current,
          answerEntry(
            { term: event.term, correct: event.task?.ru, category: 'ninja' },
            false,
            t('arcade.ninjaMissed'),
            0,
          ),
        ];
        showToast(t('arcade.ninjaMissed'), 'bad');
        return;
      }
      if (event.type === 'boss') {
        setBoss(event.hp > 0 ? { hp: event.hp, maxHp: event.maxHp } : null);
        if (event.hp > 0 && !bossHintRef.current) {
          bossHintRef.current = true;
          showToast(t('arcade.ninjaBossHint'), 'good');
        }
        return;
      }
      if (event.type === 'level') {
        setLevel(event.level);
        showToast(t('arcade.ninjaLevelUp', { level: event.level }), 'good');
        return;
      }
      if (event.type === 'over') {
        statsRef.current = {
          score: event.score,
          hits: event.hits,
          wrong: event.wrong,
          misses: event.misses,
          bestCombo: event.bestCombo,
          level: event.level,
          won: event.won,
        };
        setWon(event.won);
        setLevel(event.level);
        setHits(event.hits);
        setBestCombo(event.bestCombo);
        endGame();
      }
    },
    [endGame, showToast, t],
  );

  const start = () => {
    answersRef.current = [];
    statsRef.current = { score: 0, hits: 0, wrong: 0, misses: 0, bestCombo: 0, level: 1 };
    setLives(NINJA.lives);
    setScore(0);
    setHits(0);
    setBestCombo(0);
    setLevel(1);
    setTaskRu('');
    setBoss(null);
    setWon(false);
    setToast(null);
    setReady(false);
    bossHintRef.current = false;
    unlockSfx();
    play('click');
    setResetKey((value) => value + 1);
    phaseRef.current = 'playing';
    setPhase('playing');
  };

  const accent = 'from-indigo-600 to-violet-700';
  const background = 'bg-gradient-to-b from-indigo-100 via-white to-fuchsia-100';

  if (!canPlayNinja(terms)) {
    return (
      <GameShell title={t('arcade.ninjaTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')} theme="light" background={background}>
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
      <GameShell title={t('arcade.ninjaTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')} theme="light" background={background}>
        <StartScreen
          accent={accent}
          icon={<Sword size={30} />}
          title={t('arcade.ninjaTitle')}
          text={t('arcade.ninjaReadyText', { levels: NINJA.levels })}
          theme="light"
          bullets={[
            t('arcade.ninjaBulletTask'),
            t('arcade.ninjaBulletSwipe'),
            t('arcade.ninjaBulletBomb'),
            t('arcade.ninjaBulletLevels', { levels: NINJA.levels }),
            t('arcade.ninjaBulletLives', { count: NINJA.lives }),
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
      <GameShell title={t('arcade.ninjaTitle')} accent={accent} onExit={onExit} backLabel={t('session.toGames')} theme="light" background={background}>
        <ResultScreen
          accent={accent}
          emoji={won ? '🏆' : '💥'}
          theme="light"
          title={won ? t('arcade.ninjaWinTitle') : t('arcade.gameOver')}
          subtitle={won ? t('arcade.ninjaWinText') : t('arcade.ninjaDoneText')}
          stats={[
            { label: t('arcade.points'), value: score, tone: 'text-indigo-600' },
            { label: t('arcade.hits'), value: hits, tone: 'text-emerald-600' },
            { label: t('arcade.bestCombo'), value: bestCombo, tone: 'text-amber-600' },
            { label: t('arcade.ninjaLevel'), value: `${level}/${NINJA.levels}`, tone: 'text-violet-600' },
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
      title={t('arcade.ninjaTitle')}
      accent={accent}
      onExit={onExit}
      backLabel={t('session.toGames')}
      theme="light"
      background={background}
      hud={
        <>
          <HudPill tone="violet" theme="light">
            {level}/{NINJA.levels}
          </HudPill>
          {boss && (
            <HudPill tone="rose" theme="light">
              <Sword size={12} /> {boss.hp}/{boss.maxHp}
            </HudPill>
          )}
          <HudPill tone="amber" theme="light">{score}</HudPill>
          <Hearts lives={lives} max={NINJA.lives} theme="light" />
          <SoundButton muted={muted} onToggle={toggle} theme="light" />
        </>
      }
    >
      <div className="flex shrink-0 flex-col items-center gap-1 px-4 py-2">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-widest text-violet-600">
            {t('arcade.ninjaTaskLabel')}
          </span>
          <div className="rounded-xl bg-white px-4 py-1.5 ring-2 ring-violet-200 shadow-md shadow-violet-100">
            <span className="text-xl font-black text-slate-900 sm:text-2xl">{taskRu || '…'}</span>
          </div>
        </div>
        <span className="text-[10px] font-medium text-slate-400">{t('arcade.ninjaHint')}</span>
      </div>

      <div className="relative mx-2 mb-2 min-h-0 flex-1">
        <div className="absolute inset-0 overflow-hidden rounded-2xl ring-1 ring-violet-500/25">
          <PhaserStage
            sceneFactory={createNinjaScene}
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
    </GameShell>
  );
}