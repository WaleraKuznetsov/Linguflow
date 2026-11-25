import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, RotateCcw, Trophy, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { useLanguage } from '@/context/LanguageContext';
import { useGameSession } from './useGameSession';
import { categoryLabel } from './categories';
import { questionExplanation, questionHint } from './localize';

function categoryStats(answers) {
  const map = new Map();
  for (const answer of answers) {
    if (!answer.category) continue;
    const current = map.get(answer.category) || { total: 0, correct: 0 };
    current.total += 1;
    if (answer.isCorrect) current.correct += 1;
    map.set(answer.category, current);
  }
  return [...map.entries()]
    .map(([category, stats]) => ({
      category,
      ...stats,
      percent: stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0,
    }))
    .sort((a, b) => a.percent - b.percent);
}

function ResultScreen({ session, meta, onExit, onRestart }) {
  const { t, lang } = useLanguage();
  const percent = session.total
    ? Math.round((session.score / session.total) * 100)
    : 0;
  const message =
    percent >= 90
      ? t('session.excellent')
      : percent >= 60
        ? t('session.good')
        : t('session.keepGoing');

  const categories = categoryStats(session.answers || []).filter(
    (item) => item.total > 0,
  );

  return (
    <div className="max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <Card>
        <CardContent className="py-10 text-center">
          <div className="w-20 h-20 rounded-3xl bg-primary/10 text-primary flex items-center justify-center mx-auto mb-5">
            <Trophy size={38} />
          </div>
          <p className="text-sm font-bold uppercase tracking-widest text-muted-foreground mb-2">
            {lang === 'zh' ? meta.titleZh || meta.title : meta.title}
          </p>
          <h2 className="text-5xl font-black text-foreground mb-3">
            {session.score} / {session.total}
          </h2>
          <p className="text-lg font-bold text-primary mb-2">{percent}%</p>
          <p className="text-muted-foreground font-medium mb-6">{message}</p>
          {session.saving && (
            <p className="flex items-center justify-center gap-2 text-xs text-muted-foreground mb-4">
              <Loader2 size={14} className="animate-spin" /> {t('session.saving')}
            </p>
          )}

          {categories.length > 1 && (
            <div className="text-left mt-6 rounded-xl border border-border bg-card p-4">
              <h3 className="font-black text-foreground mb-3">
                {t('session.byCategory')}
              </h3>
              <div className="space-y-2">
                {categories.map((item) => (
                  <div key={item.category}>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span className="text-foreground">
                        {categoryLabel(item.category, lang)}
                      </span>
                      <span className="text-muted-foreground">
                        {item.correct}/{item.total} · {item.percent}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          item.percent >= 70
                            ? 'bg-emerald-500'
                            : item.percent >= 40
                              ? 'bg-amber-500'
                              : 'bg-destructive'
                        }`}
                        style={{ width: `${item.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {session.mistakes.length > 0 && (
            <div className="text-left mt-8">
              <h3 className="font-black text-foreground mb-3">
                {t('session.mistakes')} ({session.mistakes.length})
              </h3>
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1 custom-scrollbar">
                {session.mistakes.map((mistake, index) => (
                  <div
                    key={`${mistake.termId}-${index}`}
                    className="rounded-xl border border-border bg-card p-3"
                  >
                    <div className="flex items-start gap-2">
                      <XCircle size={16} className="text-destructive mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-bold text-foreground break-words">
                          {mistake.ru}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1 break-words">
                          {t('session.yourAnswer')}:{' '}
                          <span className="text-destructive font-semibold">{mistake.chosen}</span>
                          {' · '}
                          {t('session.correctAnswer')}:{' '}
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{mistake.correct}</span>
                        </p>
                        {questionExplanation(mistake.question, lang) && (
                          <p className="text-xs text-muted-foreground mt-1">{questionExplanation(mistake.question, lang)}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 mt-8">
            <Button
              onClick={onRestart}
              className="flex-1 h-12 rounded-xl font-bold bg-primary-gradient text-primary-foreground"
            >
              <RotateCcw size={18} className="mr-2" />
              {t('session.restart')}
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

export default function GameSession({ meta, deck, questions, onExit, onRestart, children }) {
  const { t, lang } = useLanguage();
  const session = useGameSession(questions, {
    gameId: meta.id,
    deckId: deck?.id,
  });

  if (!questions.length) {
    return (
      <div className="max-w-xl mx-auto">
        <Card>
          <CardContent className="py-12 text-center">
            <CheckCircle2 size={44} className="mx-auto text-muted-foreground/40 mb-4" />
            <h2 className="text-xl font-black text-foreground mb-2">
              {t('session.notEnoughTitle')}
            </h2>
            <p className="text-muted-foreground font-medium mb-6">
              {t('session.notEnoughText')}
            </p>
            <Button onClick={onExit} variant="outline" className="h-11 rounded-xl font-bold">
              {t('session.toGames')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (session.finished) {
    return (
      <ResultScreen
        session={session}
        meta={meta}
        onExit={onExit}
        onRestart={onRestart}
      />
    );
  }

  const progress = Math.round(
    ((session.index + (session.answered ? 1 : 0)) / session.total) * 100,
  );

  return (
    <div className="max-w-3xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col gap-4 mb-6">
        <div className="flex items-center justify-between gap-3">
          <Button
            onClick={onExit}
            variant="ghost"
            className="text-muted-foreground font-bold hover:text-foreground hover:bg-accent"
          >
            <ArrowLeft size={18} className="mr-2" />
            {t('session.toGames')}
          </Button>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            <Badge variant="secondary" className="font-bold px-3 py-1">
              {deck?.title}
            </Badge>
            <Badge className="font-bold px-3 py-1">
              {session.score} / {session.total}
            </Badge>
            <Badge variant="outline" className="font-bold px-3 py-1">
              {Math.min(session.index + 1, session.total)} / {session.total}
            </Badge>
          </div>
        </div>
        <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 bg-gradient-to-r ${meta.accent}`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {children(session)}

      <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground font-medium">
          {session.answered
            ? t('session.answerAccepted')
            : questionHint(session.current, lang) || t('session.chooseOption')}
        </p>
        <Button
          onClick={session.next}
          disabled={!session.answered}
          className="w-full sm:w-auto h-12 px-8 rounded-xl font-bold bg-primary-gradient text-primary-foreground disabled:opacity-40"
        >
          {session.isLast ? t('common.finish') : t('common.next')}
          <ArrowRight size={18} className="ml-2" />
        </Button>
      </div>
    </div>
  );
}
