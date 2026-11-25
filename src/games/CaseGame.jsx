import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useLanguage } from '@/context/LanguageContext';
import { GAME_BY_ID } from './meta';
import { questionCaseLabel, questionExplanation, termHint } from './localize';
import GameSession from './GameSession';
import ChoiceList from './ChoiceList';
import BlankPrompt from './BlankPrompt';

export default function CaseGame({ deck, questions, onExit, onRestart }) {
  const { t, lang } = useLanguage();
  return (
    <GameSession
      meta={GAME_BY_ID.case}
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
              <div className="flex flex-col items-center gap-3">
                <Badge variant="secondary" className="font-bold px-3 py-1">
                  {questionCaseLabel(question, lang)}
                </Badge>
                <BlankPrompt text={question.prompt} />
                <p className="text-sm text-muted-foreground font-medium">
                  {termHint(question.term, lang)
                    ? `${t('game.hintPrefix')}: ${termHint(question.term, lang)}`
                    : t('game.chooseCaseForm')}
                </p>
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
              />

              {session.answered && (
                <div className="rounded-xl bg-accent/60 p-4 text-sm font-medium text-foreground">
                  {questionExplanation(question, lang)}
                  {question.caseKey === 'prep' && (
                    <span className="block text-muted-foreground mt-1">
                      {t('game.noteNoCases')}
                    </span>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        );
      }}
    </GameSession>
  );
}
