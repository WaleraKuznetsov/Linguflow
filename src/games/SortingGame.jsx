import { useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { ArrowLeft, CheckCircle2, Code2, Database, Network, RotateCcw, ShieldCheck, Trophy, Undo2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/lib/utils';
import { buildSortingRound, canPlaySorting, classifyTerm } from '@/lib/games/sorting';
import { useArcadeResult } from './arcade/useArcadeResult';

const ICONS = { Database, Network, Code2, ShieldCheck };
const PER_CATEGORY = 2;

function DraggableCard({ card, disabled, selected, onTap }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: card.id,
    disabled,
  });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  return (
    <button
      ref={setNodeRef}
      type="button"
      style={style}
      {...listeners}
      {...attributes}
      onClick={() => onTap(card)}
      className={cn(
        'touch-none select-none rounded-xl border-2 bg-card px-3 py-2.5 text-center shadow-sm transition-all',
        'cursor-grab active:cursor-grabbing',
        isDragging && 'opacity-40',
        selected && 'border-primary bg-primary/10 ring-2 ring-primary/40',
        !selected && 'border-border hover:border-primary/50 hover:shadow-md',
      )}
    >
      <span className="block text-xl sm:text-2xl font-black leading-tight text-foreground">
        {card.zh}
      </span>
      {card.en && (
        <span className="mt-0.5 block text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
          {card.en}
        </span>
      )}
    </button>
  );
}

function SortBin({ category, placed, onSelect, lang }) {
  const { setNodeRef, isOver } = useDroppable({ id: category.id });
  const Icon = ICONS[category.icon] || Database;
  const title = lang === 'zh' ? category.zh : category.ru;

  return (
    <div
      ref={setNodeRef}
      onClick={() => onSelect?.(category.id)}
      className={cn(
        'flex min-h-[132px] flex-col rounded-2xl border-2 border-dashed p-3 transition-all',
        isOver
          ? 'border-primary bg-primary/10 scale-[1.02] shadow-lg'
          : 'border-border bg-muted/40',
      )}
    >
      <div className="mb-2 flex items-center gap-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon size={17} />
        </span>
        <p className="text-sm font-black leading-tight text-foreground">{title}</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {placed.map((card) => (
          <span
            key={card.id}
            className="animate-in zoom-in-95 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-2 py-1 text-sm font-black text-emerald-700 dark:text-emerald-300"
          >
            {card.zh}
          </span>
        ))}
        {placed.length === 0 && (
          <span className="text-xs font-medium text-muted-foreground">
            {lang === 'zh' ? '拖到这里' : 'Перетащите сюда'}
          </span>
        )}
      </div>
    </div>
  );
}

export default function SortingGame({ deck, onExit, onRestart }) {
  const { t, lang } = useLanguage();
  const terms = useMemo(() => deck?.terms || [], [deck]);
  const [seed, setSeed] = useState(() => Date.now());
  const round = useMemo(
    () => buildSortingRound(terms, { perCategory: PER_CATEGORY, seed }),
    [terms, seed],
  );

  const { save } = useArcadeResult({ gameId: 'sorting', deckId: deck?.id });
  const [placed, setPlaced] = useState({});
  const [wrongId, setWrongId] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [attempts, setAttempts] = useState(0);
  const [finished, setFinished] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );

  const placedIds = new Set(Object.values(placed).flat().map((card) => card.id));
  const remaining = round.cards.filter((card) => !placedIds.has(card.id));
  const totalCards = round.cards.length;
  const selectedCard = round.cards.find((card) => card.id === selectedId) || null;
  const activeCard = round.cards.find((card) => card.id === activeId) || null;

  const placeCard = (card, categoryId) => {
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    const correct = classifyTerm(card.term) === categoryId;
    if (!correct) {
      setWrongId(card.id);
      window.setTimeout(() => setWrongId(null), 500);
      return false;
    }

    const next = { ...placed, [categoryId]: [...(placed[categoryId] || []), card] };
    setPlaced(next);

    const nextIds = new Set(Object.values(next).flat().map((item) => item.id));
    if (round.cards.every((item) => nextIds.has(item.id))) {
      setFinished(true);
      save({
        score: totalCards,
        total: totalCards,
        answers: round.cards.map((item) => ({
          termId: item.term?.id || null,
          category: `sort:${item.category}`,
          isCorrect: true,
          chosen: item.category,
          correct: item.category,
        })),
        details: { attempts: nextAttempts, perfect: nextAttempts === totalCards },
      });
    }
    return true;
  };

  const handleDragEnd = (event) => {
    setActiveId(null);
    const card = round.cards.find((item) => item.id === event.active.id);
    const target = event.over?.id;
    if (!card || !target) return;
    if (!round.categories.some((category) => category.id === target)) return;
    placeCard(card, target);
  };

  const handleTapCard = (card) => {
    if (placedIds.has(card.id)) return;
    setSelectedId((value) => (value === card.id ? null : card.id));
  };

  const handleTapBin = (categoryId) => {
    if (!selectedCard) return;
    const ok = placeCard(selectedCard, categoryId);
    if (ok) setSelectedId(null);
  };

  const restart = () => {
    setSeed(Date.now());
    setPlaced({});
    setWrongId(null);
    setSelectedId(null);
    setActiveId(null);
    setAttempts(0);
    setFinished(false);
    onRestart?.();
  };

  if (!canPlaySorting(terms, PER_CATEGORY)) {
    return (
      <div className="max-w-xl mx-auto">
        <Card>
          <CardContent className="py-12 text-center">
            <Trophy size={44} className="mx-auto text-muted-foreground/40 mb-4" />
            <h2 className="text-xl font-black text-foreground mb-2">{t('session.notEnoughTitle')}</h2>
            <p className="text-muted-foreground font-medium mb-6">{t('sorting.notEnough')}</p>
            <Button onClick={onExit} variant="outline" className="h-11 rounded-xl font-bold">
              {t('session.toGames')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (finished) {
    return (
      <div className="max-w-xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
        <Card className="overflow-hidden">
          <div className="bg-gradient-to-br from-indigo-500 via-violet-500 to-purple-600 px-6 py-7 text-center text-white">
            <div className="mb-2 flex justify-center">
              <CheckCircle2 size={64} />
            </div>
            <h2 className="text-2xl font-black">{t('sorting.win')}</h2>
          </div>
          <CardContent className="py-7 text-center">
            <p className="mb-1 text-4xl font-black text-foreground tabular-nums">
              {totalCards}/{totalCards}
            </p>
            <p className="mb-6 text-sm font-medium text-muted-foreground">
              {t('sorting.attempts', { count: attempts })}
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                onClick={restart}
                className="flex-1 h-12 rounded-xl font-bold bg-primary-gradient text-primary-foreground"
              >
                <RotateCcw size={18} className="mr-2" />
                {t('arcade.playAgain')}
              </Button>
              <Button onClick={onExit} variant="outline" className="flex-1 h-12 rounded-xl font-bold">
                {t('session.toGames')}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Button
          onClick={onExit}
          variant="ghost"
          className="text-muted-foreground font-bold hover:bg-accent hover:text-foreground"
        >
          <ArrowLeft size={18} className="mr-2" />
          {t('session.toGames')}
        </Button>
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="font-bold tabular-nums">
            {placedIds.size} / {totalCards}
          </Badge>
          <Badge className="font-bold">{t('games.tabTrainers')}</Badge>
        </div>
      </div>

      <p className="mb-3 text-sm font-medium text-muted-foreground">{t('sorting.hint')}</p>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={(event) => setActiveId(event.active.id)}
        onDragCancel={() => setActiveId(null)}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
          {round.categories.map((category) => (
            <SortBin
              key={category.id}
              category={category}
              placed={placed[category.id] || []}
              onSelect={handleTapBin}
              lang={lang}
            />
          ))}
        </div>

        <Card>
          <CardContent className="py-4">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">
                {t('sorting.pool')}
              </p>
              {selectedCard && (
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="flex items-center gap-1 text-xs font-bold text-muted-foreground hover:text-foreground"
                >
                  <Undo2 size={13} /> {t('sorting.cancel')}
                </button>
              )}
            </div>

            {remaining.length === 0 ? (
              <p className="py-6 text-center text-sm font-bold text-emerald-600">
                {t('sorting.allPlaced')}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {remaining.map((card) => (
                  <div key={card.id} className={cn('w-[calc(33.333%-0.5rem)] sm:w-28')}>
                    <DraggableCard
                      card={card}
                      disabled={false}
                      selected={selectedId === card.id}
                      onTap={handleTapCard}
                    />
                  </div>
                ))}
              </div>
            )}

            {wrongId && (
              <p className="mt-3 text-center text-xs font-bold text-destructive">
                {t('sorting.wrongBin')}
              </p>
            )}
            {!wrongId && selectedCard && (
              <p className="mt-3 text-center text-xs font-bold text-primary">
                {t('sorting.tapBin')}
              </p>
            )}
          </CardContent>
        </Card>

        <DragOverlay dropAnimation={null}>
          {activeCard && (
            <div className="rounded-xl border-2 border-primary bg-card px-4 py-3 shadow-2xl">
              <span className="block text-2xl font-black text-foreground">{activeCard.zh}</span>
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
