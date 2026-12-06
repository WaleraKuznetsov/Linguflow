import { ArrowLeft, Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function GameShell({ title, accent, onExit, backLabel, hud, children, footer }) {
  return (
    <div
      className={cn(
        'flex h-[100dvh] w-full flex-col overflow-hidden',
        'bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950',
      )}
    >
      <div
        className={cn(
          'flex shrink-0 items-center justify-between gap-2 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 sm:px-5',
          'bg-gradient-to-r text-white',
          accent,
        )}
      >
        <Button
          onClick={onExit}
          variant="ghost"
          className="h-9 shrink-0 gap-1.5 rounded-lg px-2.5 font-bold text-white/85 hover:bg-white/15 hover:text-white"
        >
          <ArrowLeft size={17} />
          <span className="hidden sm:inline">{backLabel}</span>
        </Button>
        <p className="truncate text-center text-sm font-black tracking-tight sm:text-base">
          {title}
        </p>
        <div className="flex min-w-[72px] shrink-0 items-center justify-end gap-2">{hud}</div>
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col">{children}</div>

      {footer && (
        <div className="shrink-0 pb-[max(0.5rem,env(safe-area-inset-bottom))]">{footer}</div>
      )}
    </div>
  );
}

export function Hearts({ lives, max = 3 }) {
  return (
    <div className="flex items-center gap-0.5" aria-label={`${lives}/${max}`}>
      {Array.from({ length: max }).map((_, index) => (
        <Heart
          key={index}
          size={17}
          className={cn(
            index < lives ? 'fill-rose-400 text-rose-400' : 'text-white/30',
          )}
        />
      ))}
    </div>
  );
}

export function HudPill({ children, tone = 'slate' }) {
  const tones = {
    slate: 'bg-white/15 text-white',
    cyan: 'bg-cyan-400/20 text-cyan-100',
    amber: 'bg-amber-400/20 text-amber-100',
    rose: 'bg-rose-500/25 text-rose-100',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-black tabular-nums',
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

export function StartScreen({ accent, icon, title, text, bullets, onStart, onExit, startLabel, exitLabel }) {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-4">
      <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white/5 ring-1 ring-white/10 backdrop-blur">
        <div className={cn('bg-gradient-to-br px-6 py-7 text-center text-white', accent)}>
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20">
            {icon}
          </div>
          <h2 className="text-2xl font-black">{title}</h2>
        </div>
        <div className="p-6">
          <p className="mb-5 text-center text-sm font-medium text-white/70">{text}</p>
          {bullets?.length > 0 && (
            <ul className="mb-6 space-y-2">
              {bullets.map((item) => (
                <li key={item} className="flex items-center gap-2 text-sm font-medium text-white/80">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-white/50" />
                  {item}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-col gap-2.5">
            <Button
              onClick={onStart}
              className="h-12 w-full rounded-xl bg-white font-black text-slate-900 hover:bg-white/90"
            >
              {startLabel}
            </Button>
            <Button
              onClick={onExit}
              variant="outline"
              className="h-11 w-full rounded-xl border-white/25 bg-transparent font-bold text-white hover:bg-white/10 hover:text-white"
            >
              {exitLabel}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ResultScreen({ accent, emoji, title, subtitle, stats, onRestart, onExit, restartLabel, exitLabel, saving }) {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-4">
      <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white/5 ring-1 ring-white/10 backdrop-blur">
        <div className={cn('bg-gradient-to-br px-6 py-6 text-center text-white', accent)}>
          {emoji && <div className="mb-1 text-5xl">{emoji}</div>}
          <h2 className="text-2xl font-black">{title}</h2>
          {subtitle && <p className="mt-1 text-sm font-medium text-white/70">{subtitle}</p>}
        </div>
        <div className="p-6">
          {stats?.length > 0 && (
            <div className="mb-6 grid gap-2.5" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
              {stats.map((item) => (
                <div key={item.label} className="rounded-xl bg-white/10 py-3 text-center">
                  <p className={cn('text-2xl font-black tabular-nums', item.tone || 'text-white')}>
                    {item.value}
                  </p>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>
          )}
          {saving && <p className="mb-3 text-center text-xs text-white/50">…</p>}
          <div className="flex flex-col gap-2.5">
            <Button
              onClick={onRestart}
              className="h-12 w-full rounded-xl bg-white font-black text-slate-900 hover:bg-white/90"
            >
              {restartLabel}
            </Button>
            <Button
              onClick={onExit}
              variant="outline"
              className="h-11 w-full rounded-xl border-white/25 bg-transparent font-bold text-white hover:bg-white/10 hover:text-white"
            >
              {exitLabel}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
