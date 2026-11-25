import { Headphones } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useLanguage } from '@/context/LanguageContext';
import { GAME_BY_ID } from './meta';
import { questionExplanation } from './localize';
import GameSession from './GameSession';
import ChoiceList from './ChoiceList';
import AudioButton from './AudioButton';

export default function ListeningGame({ deck, questions, onExit, onRestart }) {
  const { t, lang } = useLanguage();
  return (
    <GameSession
      meta={GAME_BY_ID.listening}
      deck={deck}
      questions={questions}
      onExit={onExit}
      onRestart={onRestart}
    >
      {(session) => {
        const question = session.current;
        return (
          <Card>
            <CardContent className="py-8 space-y-7">
              <div className="flex flex-col items-center gap-4">
                <Badge variant="secondary" className="font-bold px-3 py-1">
                  <Headphones size={14} className="mr-1.5" />
                  {t('game.listeningBadge')}
                </Badge>
                <div className="w-24 h-24 rounded-3xl bg-primary/10 text-primary flex items-center justify-center">
                  <Headphones size={42} />
                </div>
                <p className="text-sm text-muted-foreground font-medium text-center">
                  {t('game.listeningInstruction')}
                </p>
                <AudioButton term={question.term} />
                {session.answered && (
                  <p className="text-xl font-black text-foreground">
                    {question.term.stress || question.term.ru}
                    {question.term.zh ? ` · ${question.term.zh}` : ''}
                  </p>
                )}
              </div>

              <ChoiceList
                options={question.options}
                correctIndex={question.correctIndex}
                selected={session.selected}
                answered={session.answered}
                onSelect={(option, index) =>
                  session.submit(index === question.correctIndex, option)
                }
                columns="grid-cols-1 sm:grid-cols-2"
                large
              />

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
