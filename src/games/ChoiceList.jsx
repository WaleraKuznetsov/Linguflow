import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function ChoiceList({
  options,
  correctIndex,
  selected,
  answered,
  onSelect,
  columns = 'grid-cols-1',
  large = false,
}) {
  return (
    <div className={cn('grid gap-3', columns)}>
      {options.map((option, index) => {
        const isCorrect = index === correctIndex;
        const isSelected = option === selected;
        const showCorrect = answered && isCorrect;
        const showWrong = answered && isSelected && !isCorrect;

        return (
          <button
            key={`${option}-${index}`}
            type="button"
            disabled={answered}
            onClick={() => onSelect(option, index)}
            className={cn(
              'group flex items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left font-bold transition-all',
              large ? 'text-xl' : 'text-base',
              !answered && 'border-border bg-card hover:border-primary hover:bg-primary/5 active:scale-[0.99]',
              showCorrect && 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
              showWrong && 'border-destructive bg-destructive/10 text-destructive',
              answered && !showCorrect && !showWrong && 'border-border bg-card opacity-60',
            )}
          >
            <span className="break-words">{option}</span>
            {showCorrect && <Check size={20} className="shrink-0 text-emerald-600" />}
            {showWrong && <X size={20} className="shrink-0 text-destructive" />}
          </button>
        );
      })}
    </div>
  );
}
