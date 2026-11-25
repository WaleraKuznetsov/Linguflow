import { AudioLines } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useLanguage } from '@/context/LanguageContext';
import { GAME_BY_ID } from './meta';
import { questionExplanation, termHint } from './localize';
import GameSession from './GameSession';
import ChoiceList from './ChoiceList';
import AudioButton from './AudioButton';

export default function StressGame({ deck, questions, onExit, onRestart }) {
  const { t, lang } = useLanguage();
  return (
    <GameSession
      meta={GAME_BY_ID.stress}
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
                  <AudioLines size={14} className="mr-1.5" />
                  {t('game.stressBadge')}
                </Badge>
                <h2 className="text-4xl sm:text-5xl font-black text-foreground text-center break-words">
                  {question.term.ru}
                </h2>
                <p className="text-sm text-muted-foreground font-medium">
                  {termHint(question.term, lang)
                    ? `${t('game.hintPrefix')}: ${termHint(question.term, lang)}`
                    : t('game.chooseStress')}
                </p>
                <AudioButton term={question.term} />
              </div>

              <ChoiceList
                options={question.options}
                correctIndex={question.correctIndex}
                selected={session.selected}
                answered={session.answered}
                onSelect={(option, index) =>
                  session.submit(index === question.correctIndex, option)
                }
                columns="grid-cols-1"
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
