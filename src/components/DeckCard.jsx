import { Layers, Trash2, Edit3, Brain, RefreshCw, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/context/LanguageContext';

const DeckCard = ({ deck, progress, onStudy, onReview, onManage, onDelete, canManage = true }) => {
  const { t } = useLanguage();
  const p = progress || { total: deck.cards.length, learned: 0, dueToday: 0, percent: 0 };

  return (
    <Card className="group relative overflow-hidden border border-border shadow-sm hover:shadow-md dark:shadow-none transition-all duration-300 hover:-translate-y-1 bg-card hover:border-primary/50">
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between">
          <div className="w-14 h-14 bg-accent text-primary group-hover:bg-primary group-hover:text-primary-foreground rounded-2xl flex items-center justify-center transition-all duration-300">
            <Layers size={28} strokeWidth={2} />
          </div>
          {canManage && (
            <TooltipProvider delay={400}>
              <Tooltip>
                <TooltipTrigger
                  render={<span className="inline-flex" />}
                  onClick={(e) => { e.stopPropagation(); onDelete(); }}
                >
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('cards.deleteDeck')}
                    className="opacity-100 lg:opacity-0 group-hover:opacity-100 transition-all text-muted-foreground hover:scale-110 hover:text-destructive hover:bg-destructive/10 active:scale-95 dark:hover:bg-destructive/20 focus:opacity-100"
                  >
                    <Trash2 size={18} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{t('cards.deleteDeck')}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
        <CardTitle className="text-xl font-black text-foreground mt-4 leading-tight group-hover:text-primary transition-colors">
          {deck.title}
        </CardTitle>
        <CardDescription className="text-muted-foreground font-medium group-hover:text-primary/80 transition-colors">
          {deck.description || t('cards.userDeck')}
        </CardDescription>
      </CardHeader>
      <CardContent className="pb-3 space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="secondary" className="bg-accent text-accent-foreground font-bold px-3 py-1">
            {t('cards.termsCount', { count: p.total })}
          </Badge>
          {p.dueToday > 0 && (
            <Badge variant="outline" className="font-bold px-3 py-1 text-amber-600 dark:text-amber-400 border-amber-300 dark:border-amber-700">
              <AlertCircle size={12} className="mr-1" />
              {t('cards.dueShort', { count: p.dueToday })}
            </Badge>
          )}
        </div>
        <div>
            <div className="flex justify-between mb-1">
              <span className="text-xs font-bold text-muted-foreground">{t('cards.learned')}</span>
              <span className="text-xs font-black text-primary">{p.percent}%</span>
            </div>
            <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-500",
                  p.percent >= 80 ? "bg-emerald-500" : p.percent >= 40 ? "bg-primary" : "bg-primary/60"
                )}
                style={{ width: `${p.percent}%` }}
              />
            </div>
          </div>
      </CardContent>
      <CardFooter className="flex gap-2 pt-0">
        <Button 
          onClick={onStudy}
          className="flex-1 h-11 rounded-xl font-bold text-sm bg-primary-gradient text-primary-foreground shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:brightness-105 active:translate-y-0 active:scale-[0.98]"
        >
          <Brain size={18} className="mr-2" />
          {t('cards.study')}
        </Button>
        <TooltipProvider delay={400}>
          <Tooltip>
            <TooltipTrigger render={<span className="inline-flex" />}>
              <Button 
                onClick={onReview}
                variant="outline"
                className="h-11 w-11 rounded-xl border-border transition-all hover:-translate-y-0.5 hover:bg-accent hover:shadow-md active:translate-y-0"
              >
                <RefreshCw size={18} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t('cards.reviewSrs')}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
        {canManage && (
          <TooltipProvider delay={400}>
            <Tooltip>
              <TooltipTrigger render={<span className="inline-flex" />}>
                <Button 
                  onClick={onManage}
                  variant="outline"
                  size="icon"
                  className="h-11 w-11 rounded-xl border-border transition-all hover:-translate-y-0.5 hover:bg-accent hover:shadow-md active:translate-y-0"
                >
                  <Edit3 size={18} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{t('cards.manageWords')}</TooltipContent>
              </Tooltip>
          </TooltipProvider>
        )}
      </CardFooter>
    </Card>
  );
};

export default DeckCard;
