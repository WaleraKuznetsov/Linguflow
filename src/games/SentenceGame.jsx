import { useState } from 'react';
import { ListOrdered, RotateCcw } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/context/LanguageContext';
import { GAME_BY_ID } from './meta';
import { questionCaseLabel, questionExplanation, questionSub } from './localize';
import GameSession from './GameSession';

export default function SentenceGame({ deck, questions, onExit, onRestart }) {
  return (
    <GameSession
      meta={GAME_BY_ID.sentence}
      deck={deck}
      questions={questions}
      onExit={onExit}
      onRestart={onRestart}
    >
      {(session) => (
        <SentenceQuestion key={session.current?.id} session={session} />
      )}
    </GameSession>
  );
}

function SentenceQuestion({ session }) {
  const { t, lang } = useLanguage();
  const question = session.current;
  const [picked, setPicked] = useState([]);


  const addToken = (tokenIndex) => {
    if (session.answered) return;
    if (picked.includes(tokenIndex)) return;
    setPicked((prev) => [...prev, tokenIndex]);
  };

  const removeAt = (position) => {
    if (session.answered) return;
    setPicked((prev) => prev.filter((_, index) => index !== position));
  };

  const check = () => {
    if (session.answered || picked.length !== question.tokens.length) return;
    const answer = picked.map((index) => question.tokens[index]);
    session.submit(answer.join(' ') === question.correct, answer.join(' '));
  };

  return (
    <Card>
      <CardContent className="py-8 space-y-7">
        <div className="flex flex-col items-center gap-3">
          <Badge variant="secondary" className="font-bold px-3 py-1">
            <ListOrdered size={14} className="mr-1.5" />
            {t('game.sentenceBadge')}
          </Badge>
          <h2 className="text-2xl sm:text-3xl font-black text-foreground text-center">
            {t('game.sentencePrompt')}
          </h2>
          {questionSub(question, lang) && (
            <p className="text-sm text-muted-foreground font-medium">{questionSub(question, lang)}</p>
          )}
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
            {questionCaseLabel(question, lang)}
          </p>
        </div>

        <div
          className={cn(
            'min-h-24 rounded-2xl border-2 border-dashed p-4 flex flex-wrap items-center gap-2',
            session.answered
              ? 'border-primary/40 bg-primary/5'
              : 'border-border bg-muted/30',
          )}
        >
          {picked.length === 0 && (
            <span className="text-sm font-medium text-muted-foreground px-2">
              {t('game.sentenceHint')}
            </span>
          )}
          {picked.map((tokenIndex, position) => (
            <button
              key={`${tokenIndex}-${position}`}
              type="button"
              onClick={() => removeAt(position)}
              disabled={session.answered}
              className="rounded-xl bg-primary text-primary-foreground px-3 py-2 text-base font-bold shadow-sm hover:bg-primary/90 disabled:opacity-100"
            >
              {question.tokens[tokenIndex]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 justify-center">
          {question.tokens.map((token, index) => {
            const used = picked.includes(index);
            return (
              <button
                key={`${token}-${index}`}
                type="button"
                onClick={() => addToken(index)}
                disabled={used || session.answered}
                className={cn(
                  'rounded-xl border-2 px-4 py-2 text-base font-bold transition-all',
                  used
                    ? 'border-border bg-muted text-muted-foreground/40'
                    : 'border-border bg-card hover:border-primary hover:bg-primary/5 active:scale-95',
                )}
              >
                {token}
              </button>
            );
          })}
        </div>

        {!session.answered && (
          <div className="flex justify-center">
            <Button
              onClick={check}
              disabled={picked.length !== question.tokens.length}
              className="h-11 rounded-xl font-bold bg-primary-gradient text-primary-foreground disabled:opacity-40"
            >
              <RotateCcw size={16} className="mr-2" />
              {t('game.check')}
            </Button>
          </div>
        )}

        {session.answered && (
          <div className="rounded-xl bg-accent/60 p-4 text-sm font-medium text-foreground space-y-1">
            <p>{questionExplanation(question, lang)}</p>
            <p className="text-muted-foreground">
              {t('game.noteSvo')}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
