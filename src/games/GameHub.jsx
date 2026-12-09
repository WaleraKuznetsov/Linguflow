import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  AudioLines,
  ClipboardCheck,
  FileWarning,
  Flame,
  Footprints,
  Gamepad2,
  GitCommit,
  Hash,
  Headphones,
  Kanban,
  Languages,
  Layers,
  ListOrdered,
  Orbit,
  Play,
  Rocket,
  Sparkles,
  SpellCheck,
  Star,
  Sword,
  Target,
  TrainFront,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { GAMES, ARCADE_GAMES } from './meta';
import { generateQuestions } from '@/lib/games/generators';
import { canPlayMatch } from '@/lib/games/matchMadness';
import { canPlayCatcher } from '@/lib/games/catcher';
import { canPlayAsteroid } from '@/lib/games/asteroid';
import { canPlayRunner } from '@/lib/games/runner';
import { canPlayNinja } from '@/lib/games/ninja';
import { canPlayRace } from '@/lib/games/race';
import { canPlaySurfer } from '@/lib/games/surfer';
import { canPlaySorting } from '@/lib/games/sorting';

const ICONS = {
  GitCommit,
  AudioLines,
  Languages,
  Timer,
  SpellCheck,
  ListOrdered,
  Hash,
  Headphones,
  ArrowLeftRight,
  FileWarning,
  Sparkles,
  Gamepad2,
  Orbit,
  Footprints,
  Sword,
  Rocket,
  TrainFront,
  Kanban,
};

export default function GameHub({
  decks,
  selectedDeckId,
  onSelectDeck,
  onPlay,
  onDiagnostic,
}) {
  const { t, lang } = useLanguage();
  const [player, setPlayer] = useState(null);
  const [tab, setTab] = useState('arcade');

  useEffect(() => {
    let mounted = true;
    api
      .get('/player/summary')
      .then((data) => {
        if (mounted) setPlayer(data);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const selectedDeck = decks.find((deck) => deck.id === selectedDeckId) || decks[0];
  const terms = useMemo(() => selectedDeck?.terms || [], [selectedDeck]);

  const readiness = useMemo(
    () =>
      Object.fromEntries(
        GAMES.map((game) => [
          game.id,
          game.id === 'sorting'
            ? canPlaySorting(terms, 2)
            : terms.length > 0 && generateQuestions(game.id, terms, 1).length > 0,
        ]),
      ),
    [terms],
  );
  const arcadeReady = useMemo(
    () => ({
      matchMadness: canPlayMatch(terms),
      catcher: canPlayCatcher(terms),
      asteroid: canPlayAsteroid(terms),
      runner: canPlayRunner(terms),
      ninja: canPlayNinja(terms),
      race: canPlayRace(terms),
      surfer: canPlaySurfer(terms),
    }),
    [terms],
  );

  const gameTitle = (game) => (lang === 'zh' ? game.titleZh || game.title : game.title);
  const gameSubtitle = (game) =>
    lang === 'zh' ? game.subtitleZh || game.subtitle : game.subtitle;
  const gameDescription = (game) =>
    lang === 'zh' ? game.descriptionZh || game.description : game.description;
  const gameNote = (game) => (lang === 'zh' ? game.noteZh || game.chineseNote : game.chineseNote);
  const gameSkills = (game) => (lang === 'zh' ? game.skillsZh || game.skills : game.skills);

  const questPercent = player
    ? Math.min(100, Math.round((player.todayGames / player.dailyGoal) * 100))
    : 0;

  const tabs = [
    { id: 'arcade', label: t('games.tabArcade'), count: ARCADE_GAMES.length, icon: Gamepad2 },
    { id: 'trainers', label: t('games.tabTrainers'), count: GAMES.length, icon: Layers },
  ];

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-4xl font-black text-foreground tracking-tight">
            {t('games.title')}
          </h1>
          <p className="text-muted-foreground font-medium mt-1">
            {t('games.subtitle')}
          </p>
        </div>
        <Badge variant="secondary" className="font-bold px-4 py-2 w-fit">
          <Gamepad2 size={15} className="mr-2" />
          {terms.length} {t('games.termsInDeck')}
        </Badge>
      </div>

      {player && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="py-4">
              <div className="flex items-center gap-2 mb-1">
                <Star size={16} className="text-primary" />
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('games.level')}
                </span>
              </div>
              <p className="text-2xl font-black text-foreground">{player.level}</p>
              <div className="h-1.5 w-full rounded-full bg-muted mt-2 overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(
                        ((player.points - player.levelFloor) /
                          (player.nextLevelPoints - player.levelFloor)) *
                          100,
                      ),
                    )}%`,
                  }}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="py-4">
              <div className="flex items-center gap-2 mb-1">
                <Trophy size={16} className="text-primary" />
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('games.points')}
                </span>
              </div>
              <p className="text-2xl font-black text-foreground">{player.points}</p>
              <p className="text-xs font-medium text-muted-foreground">
                {player.games} {t('games.gamesPlayed')}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="py-4">
              <div className="flex items-center gap-2 mb-1">
                <Flame size={16} className="text-orange-500" />
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('games.streak')}
                </span>
              </div>
              <p className="text-2xl font-black text-foreground">{player.streak}</p>
              <p className="text-xs font-medium text-muted-foreground">
                {t('common.streak')}
              </p>
            </CardContent>
          </Card>

          <Card
            className={cn(
              'border-2',
              player.questCompleted
                ? 'border-emerald-400 bg-emerald-500/5'
                : 'border-primary/20 bg-primary/5',
            )}
          >
            <CardContent className="py-4">
              <div className="flex items-center gap-2 mb-1">
                {player.questCompleted ? (
                  <Target size={16} className="text-emerald-500" />
                ) : (
                  <Zap size={16} className="text-primary" />
                )}
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('games.questTitle')}
                </span>
              </div>
              <p className="text-sm font-black text-foreground">
                {player.questCompleted ? t('games.questDone') : t('games.questDesc')}
              </p>
              <div className="h-1.5 w-full rounded-full bg-muted mt-2 overflow-hidden">
                <div
                  className={cn(
                    'h-full rounded-full',
                    player.questCompleted ? 'bg-emerald-500' : 'bg-primary',
                  )}
                  style={{ width: `${questPercent}%` }}
                />
              </div>
              <p className="text-[11px] font-bold text-muted-foreground mt-1">
                {player.todayGames} / {player.dailyGoal}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      <Card className="mb-5">
        <CardContent className="py-5">
          <div className="flex items-center gap-2 mb-3">
            <Layers size={18} className="text-primary" />
            <p className="font-black text-foreground">{t('games.chooseDeck')}</p>
          </div>
          {decks.length === 0 ? (
            <p className="text-sm text-muted-foreground font-medium">
              {t('games.noDecks')}
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {decks.map((deck) => (
                <button
                  key={deck.id}
                  type="button"
                  onClick={() => onSelectDeck(deck.id)}
                  className={cn(
                    'rounded-xl border-2 px-4 py-2 text-left transition-all',
                    selectedDeck?.id === deck.id
                      ? 'border-primary bg-primary/10'
                      : 'border-border bg-card hover:border-primary/50',
                  )}
                >
                  <p className="font-bold text-sm text-foreground">{deck.title}</p>
                  <p className="text-xs text-muted-foreground font-medium">
                    {(deck.terms || []).length} {t('games.termsInDeck')}
                    {deck.level ? ` · ${deck.level}` : ''}
                  </p>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-2 mb-5">
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all',
                active
                  ? 'bg-primary-gradient text-primary-foreground shadow-md'
                  : 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              <item.icon size={17} />
              {item.label}
              <span
                className={cn(
                  'rounded-full px-1.5 text-[11px] font-black',
                  active ? 'bg-white/20' : 'bg-background/70',
                )}
              >
                {item.count}
              </span>
            </button>
          );
        })}
      </div>

      {tab === 'arcade' ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {ARCADE_GAMES.map((game) => {
              const Icon = ICONS[game.icon] || Gamepad2;
              const ready = arcadeReady[game.id];
              return (
                <Card
                  key={game.id}
                  className="group overflow-hidden border border-border hover:border-primary/40 hover:shadow-lg transition-all duration-300 hover:-translate-y-1"
                >
                  <CardContent className="p-0 flex flex-col h-full">
                    <div
                      className={cn(
                        'relative bg-gradient-to-br p-5 text-white min-h-[132px]',
                        game.accent,
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center backdrop-blur-sm">
                          <Icon size={26} />
                        </div>
                        <Badge className="bg-white/20 text-white border-0 font-bold">
                          {gameSubtitle(game)}
                        </Badge>
                      </div>
                      <h3 className="text-xl font-black mt-4">{gameTitle(game)}</h3>
                    </div>

                    <div className="p-5 flex flex-col flex-1 gap-3">
                      <p className="text-sm text-muted-foreground font-medium leading-relaxed">
                        {gameDescription(game)}
                      </p>
                      <div className="rounded-xl bg-accent/60 p-3 text-xs font-medium text-foreground leading-relaxed">
                        <span className="font-black text-primary">中文: </span>
                        {gameNote(game)}
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-auto pt-1">
                        {gameSkills(game).map((skill) => (
                          <Badge key={skill} variant="outline" className="font-bold text-[11px]">
                            {skill}
                          </Badge>
                        ))}
                      </div>
                      <Button
                        onClick={() => onPlay(game.id)}
                        disabled={!ready}
                        className="w-full h-11 rounded-xl font-bold bg-primary-gradient text-primary-foreground mt-2"
                      >
                        <Play size={16} className="mr-2" />
                        {ready ? t('games.play') : t('games.noData')}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <Card className="mb-5 border-dashed border-primary/40 bg-primary/5">
            <CardContent className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                  <ClipboardCheck size={24} />
                </div>
                <div>
                  <p className="font-black text-foreground">{t('games.diagnosticTitle')}</p>
                  <p className="text-sm text-muted-foreground font-medium">
                    {t('games.diagnosticDesc')}
                  </p>
                  {player?.diagnosticDone && (
                    <Badge variant="secondary" className="mt-2 font-bold">
                      {t('games.diagnosticDone')}
                    </Badge>
                  )}
                </div>
              </div>
              <Button
                onClick={onDiagnostic}
                disabled={terms.length === 0}
                className="h-11 px-5 rounded-xl font-bold bg-primary-gradient text-primary-foreground shrink-0"
              >
                <Sparkles size={16} className="mr-2" />
                {player?.diagnosticDone
                  ? t('games.diagnosticAgain')
                  : t('games.diagnosticRun')}
              </Button>
            </CardContent>
          </Card>

          <p className="text-sm font-medium text-muted-foreground mb-4">
            {t('games.trainersHint')}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {GAMES.map((game) => {
              const Icon = ICONS[game.icon] || Gamepad2;
              const available = readiness[game.id];
              return (
                <Card
                  key={game.id}
                  className="group overflow-hidden border border-border hover:border-primary/40 hover:shadow-lg transition-all duration-300 hover:-translate-y-1"
                >
                  <CardContent className="p-0 flex flex-col h-full">
                    <div className={cn('bg-gradient-to-br p-4 text-white', game.accent)}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center backdrop-blur-sm">
                          <Icon size={22} />
                        </div>
                        <Badge className="bg-white/20 text-white border-0 font-bold">
                          {gameSubtitle(game)}
                        </Badge>
                      </div>
                      <h3 className="text-lg font-black mt-3">{gameTitle(game)}</h3>
                    </div>

                    <div className="p-4 flex flex-col flex-1 gap-3">
                      <p className="text-sm text-muted-foreground font-medium leading-relaxed">
                        {gameDescription(game)}
                      </p>
                      <div className="rounded-xl bg-accent/60 p-3 text-xs font-medium text-foreground leading-relaxed">
                        <span className="font-black text-primary">中文: </span>
                        {gameNote(game)}
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-auto pt-1">
                        {gameSkills(game).map((skill) => (
                          <Badge key={skill} variant="outline" className="font-bold text-[11px]">
                            {skill}
                          </Badge>
                        ))}
                      </div>
                      <Button
                        onClick={() => onPlay(game.id)}
                        disabled={!available}
                        variant="outline"
                        className="w-full h-10 rounded-xl font-bold mt-2"
                      >
                        <Play size={15} className="mr-2" />
                        {available ? t('games.play') : t('games.noData')}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
