import { useState } from 'react';
import { CheckCircle2, Timer, MoveRight } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { GAME_BY_ID } from './meta';
import { useLanguage } from '@/context/LanguageContext';
import { questionExplanation } from './localize';
import GameSession from './GameSession';

const ZONES = [
  {
    id: 'perfective',
    labelKey: 'aspect.perfective',
    descriptionKey: 'aspect.perfectiveDesc',
    chinese: '了',
    icon: CheckCircle2,
    color: 'border-violet-400 bg-violet-500/5',
    activeColor: 'border-violet-500 bg-violet-500/15',
  },
  {
    id: 'imperfective',
    labelKey: 'aspect.imperfective',
    descriptionKey: 'aspect.imperfectiveDesc',
    chinese: '着',
    icon: Timer,
    color: 'border-sky-400 bg-sky-500/5',
    activeColor: 'border-sky-500 bg-sky-500/15',
  },
];

export default function AspectGame({ deck, questions, onExit, onRestart }) {
  const { t, lang } = useLanguage();
  const [dragOver, setDragOver] = useState(null);

  return (
    <GameSession
      meta={GAME_BY_ID.aspect}
      deck={deck}
      questions={questions}
      onExit={onExit}
      onRestart={onRestart}
    >
      {(session) => {
        const question = session.current;
        const choose = (zoneId) => {
          if (session.answered) return;
          session.submit(zoneId === question.correct, zoneId);
        };

        return (
          <Card>
            <CardContent className="py-8 space-y-7">
              <div className="flex flex-col items-center gap-4">
                <Badge variant="secondary" className="font-bold px-3 py-1">
                  <MoveRight size={14} className="mr-1.5" />
                  {t('aspect.question')}
                </Badge>

                <div
                  draggable={!session.answered}
                  onDragStart={(event) => {
                    event.dataTransfer.setData('text/plain', question.prompt);
                    event.dataTransfer.effectAllowed = 'move';
                  }}
                  className={cn(
                    'select-none rounded-2xl border-2 border-primary/30 bg-primary/5 px-8 py-5 text-3xl sm:text-4xl font-black text-foreground shadow-sm',
                    !session.answered && 'cursor-grab active:cursor-grabbing',
                  )}
                >
                  {question.prompt}
                </div>
                <p className="text-sm text-muted-foreground font-medium text-center">
                  {t('aspect.dragHint')}
                  {question.term.zh ? ` · ${question.term.zh}` : ''}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {ZONES.map((zone) => {
                  const Icon = zone.icon;
                  const isCorrectZone = session.answered && question.correct === zone.id;
                  const isWrongSelected =
                    session.answered &&
                    session.selected === zone.id &&
                    question.correct !== zone.id;

                  return (
                    <button
                      key={zone.id}
                      type="button"
                      disabled={session.answered}
                      onClick={() => choose(zone.id)}
                      onDragOver={(event) => {
                        event.preventDefault();
                        setDragOver(zone.id);
                      }}
                      onDragLeave={() => setDragOver(null)}
                      onDrop={(event) => {
                        event.preventDefault();
                        setDragOver(null);
                        choose(zone.id);
                      }}
                      className={cn(
                        'rounded-2xl border-2 p-5 text-left transition-all min-h-36',
                        zone.color,
                        dragOver === zone.id && zone.activeColor,
                        !session.answered && 'hover:scale-[1.01] hover:shadow-md',
                        isCorrectZone && 'border-emerald-500 bg-emerald-500/10',
                        isWrongSelected && 'border-destructive bg-destructive/10',
                      )}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <Icon size={26} className="text-foreground" />
                        <span className="text-2xl font-black text-muted-foreground/50">
                          {zone.chinese}
                        </span>
                      </div>
                      <p className="text-xl font-black text-foreground">{t(zone.labelKey)}</p>
                      <p className="text-sm text-muted-foreground font-medium mt-1">
                        {t(zone.descriptionKey)}
                      </p>
                    </button>
                  );
                })}
              </div>

              {session.answered && (
                <div className="rounded-xl bg-accent/60 p-4 text-sm font-medium text-foreground">
                  {questionExplanation(question, lang)}
                </div>
              )}
            </CardContent>
          </Card>
        );
      }}
    </GameSession>
  );
}
