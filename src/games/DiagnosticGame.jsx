import { ClipboardCheck } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useLanguage } from '@/context/LanguageContext';
import { DIAGNOSTIC_META } from './meta';
import GameSession from './GameSession';
import ChoiceList from './ChoiceList';
import { categoryLabel } from './categories';
import { questionExplanation, questionPrompt, questionSub } from './localize';

export default function DiagnosticGame({ deck, questions, onExit, onRestart }) {
  const { t, lang } = useLanguage();

  return (
    <GameSession
      meta={DIAGNOSTIC_META}
      deck={deck}
      questions={questions}
      onExit={onExit}
      onRestart={onRestart}
    >
      {(session) => {
        const question = session.current;
        const isAspectQuestion =
          question.options?.[0]?.startsWith('Совершенный вид');
        const options =
          isAspectQuestion && lang === 'zh'
            ? ['完成体（结果）', '未完成体（过程）']
            : question.options;
        return (
          <Card>
            <CardContent className="py-8 space-y-7">
              <div className="flex flex-col items-center gap-3">
                <Badge variant="secondary" className="font-bold px-3 py-1">
                  <ClipboardCheck size={14} className="mr-1.5" />
                  {categoryLabel(question.category, lang)}
                </Badge>
                <h2 className="text-2xl sm:text-3xl font-black text-foreground text-center leading-snug">
                  {questionPrompt(question, lang)}
                </h2>
                {questionSub(question, lang) && (
                  <p className="text-sm text-muted-foreground font-medium text-center">
                    {questionSub(question, lang)}
                  </p>
                )}
              </div>

              <ChoiceList
                options={options}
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
                  <p className="text-xs text-muted-foreground mt-2">
                    {t('games.diagnosticDesc')}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        );
      }}
    </GameSession>
  );
}
