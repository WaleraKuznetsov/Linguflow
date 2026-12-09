import { ArrowLeft, Heart, Loader2, Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const THEME = {
  dark: {
    shell: 'bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950',
    header: 'bg-gradient-to-r text-white',
    headerExtra: '',
    back: 'text-white/85 hover:bg-white/15 hover:text-white',
    title: 'text-white',
    card: 'bg-white/5 ring-1 ring-white/10 backdrop-blur',
    bodyText: 'text-white/70',
    bullet: 'text-white/80',
    bulletDot: 'bg-white/50',
    primary: 'bg-white text-slate-900 hover:bg-white/90',
    secondary: 'border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white',
    stat: 'bg-white/10',
    statLabel: 'text-white/50',
    mutedText: 'text-white/50',
  },
  light: {
    shell: 'bg-gradient-to-b from-sky-50 via-white to-emerald-50',
    header: 'bg-white/90 backdrop-blur border-b border-slate-200 shadow-sm',
    headerExtra: '',
    back: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
    title: 'text-slate-800',
    card: 'bg-white ring-1 ring-slate-200 shadow-2xl shadow-sky-100',
    bodyText: 'text-slate-600',
    bullet: 'text-slate-700',
    bulletDot: 'bg-emerald-400',
    primary: 'bg-emerald-500 text-white hover:bg-emerald-600 shadow-lg shadow-emerald-200',
    secondary: 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900',
    stat: 'bg-slate-50 ring-1 ring-slate-100',
    statLabel: 'text-slate-400',
    mutedText: 'text-slate-400',
  },
};

function t(theme) {
  return THEME[theme] || THEME.dark;
}

export function GameShell({
  title,
  accent,
  onExit,
  backLabel,
  hud,
  children,
  footer,
  theme = 'dark',
  background,
}) {
  const styles = t(theme);
  return (
    <div className={cn('flex h-[100dvh] w-full flex-col overflow-hidden', background || styles.shell)}>
      <div
        className={cn(
          'relative flex shrink-0 items-center justify-between gap-2 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 sm:px-5',
          theme === 'light' ? styles.header : cn(styles.header, accent),
          styles.headerExtra,
        )}
      >
        <Button
          onClick={onExit}
          variant="ghost"
          className={cn('h-9 shrink-0 gap-1.5 rounded-lg px-2.5 font-bold', styles.back)}
        >
          <ArrowLeft size={17} />
          <span className="hidden sm:inline">{backLabel}</span>
        </Button>
        <p className={cn('truncate text-center text-sm font-black tracking-tight sm:text-base', styles.title)}>
          {title}
        </p>
        <div className="flex min-w-[72px] shrink-0 items-center justify-end gap-2">{hud}</div>
        {theme === 'light' && (
          <span className={cn('pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-gradient-to-r', accent)} />
        )}
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col">{children}</div>

      {footer && (
        <div className="shrink-0 pb-[max(0.5rem,env(safe-area-inset-bottom))]">{footer}</div>
      )}
    </div>
  );
}

export function Hearts({ lives, max = 3, theme = 'dark' }) {
  const light = theme === 'light';
  return (
    <div className="flex items-center gap-0.5" aria-label={`${lives}/${max}`}>
      {Array.from({ length: max }).map((_, index) => (
        <Heart
          key={index}
          size={18}
          className={cn(
            index < lives
              ? light
                ? 'fill-rose-500 text-rose-500 drop-shadow-sm'
                : 'fill-rose-400 text-rose-400'
              : light
                ? 'fill-slate-200 text-slate-200'
                : 'text-white/30',
          )}
        />
      ))}
    </div>
  );
}

export function HudPill({ children, tone = 'slate', theme = 'dark' }) {
  const dark = {
    slate: 'bg-white/15 text-white',
    cyan: 'bg-cyan-400/20 text-cyan-100',
    amber: 'bg-amber-400/20 text-amber-100',
    rose: 'bg-rose-500/25 text-rose-100',
    emerald: 'bg-emerald-400/25 text-emerald-100',
    violet: 'bg-violet-400/25 text-violet-100',
  };
  const light = {
    slate: 'bg-slate-100 text-slate-700',
    cyan: 'bg-cyan-100 text-cyan-700',
    amber: 'bg-amber-100 text-amber-700',
    rose: 'bg-rose-100 text-rose-600',
    emerald: 'bg-emerald-100 text-emerald-700',
    violet: 'bg-violet-100 text-violet-700',
  };
  const tones = theme === 'light' ? light : dark;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-black tabular-nums',
        tones[tone] || tones.slate,
      )}
    >
      {children}
    </span>
  );
}

export function SoundButton({ muted, onToggle, theme = 'dark' }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={muted ? 'Unmute' : 'Mute'}
      className={cn(
        'inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors',
        theme === 'light'
          ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          : 'bg-white/10 text-white/80 hover:bg-white/20',
      )}
    >
      {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
    </button>
  );
}

export function StartScreen({
  accent,
  icon,
  title,
  text,
  bullets,
  extra,
  onStart,
  onExit,
  startLabel,
  exitLabel,
  theme = 'dark',
}) {
  const styles = t(theme);
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-4">
      <div className={cn('w-full max-w-md overflow-hidden rounded-[2rem]', styles.card)}>
        <div className={cn('bg-gradient-to-br px-6 py-8 text-center text-white', accent)}>
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/25 shadow-inner">
            {icon}
          </div>
          <h2 className="text-2xl font-black tracking-tight">{title}</h2>
        </div>
        <div className="p-6">
          <p className={cn('mb-5 text-center text-sm font-semibold', styles.bodyText)}>{text}</p>
          {bullets?.length > 0 && (
            <ul className="mb-6 space-y-2.5">
              {bullets.map((item) => (
                <li key={item} className={cn('flex items-center gap-2.5 text-sm font-semibold', styles.bullet)}>
                  <span className={cn('h-2 w-2 shrink-0 rounded-full', styles.bulletDot)} />
                  {item}
                </li>
              ))}
            </ul>
          )}
          {extra && <div className="mb-6">{extra}</div>}
          <div className="flex flex-col gap-2.5">
            <Button
              onClick={onStart}
              className={cn('h-12 w-full rounded-2xl text-base font-black', styles.primary)}
            >
              {startLabel}
            </Button>
            <Button
              onClick={onExit}
              variant="outline"
              className={cn('h-11 w-full rounded-2xl font-bold', styles.secondary)}
            >
              {exitLabel}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ResultScreen({
  accent,
  emoji,
  title,
  subtitle,
  stats,
  onRestart,
  onExit,
  restartLabel,
  exitLabel,
  saving,
  theme = 'dark',
}) {
  const styles = t(theme);
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-4">
      <div className={cn('w-full max-w-md overflow-hidden rounded-[2rem]', styles.card)}>
        <div className={cn('bg-gradient-to-br px-6 py-7 text-center text-white', accent)}>
          {emoji && <div className="mb-1 text-5xl drop-shadow">{emoji}</div>}
          <h2 className="text-2xl font-black tracking-tight">{title}</h2>
          {subtitle && <p className="mt-1 text-sm font-semibold text-white/80">{subtitle}</p>}
        </div>
        <div className="p-6">
          {stats?.length > 0 && (
            <div className="mb-6 grid gap-2.5" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
              {stats.map((item) => (
                <div key={item.label} className={cn('rounded-2xl py-3 text-center', styles.stat)}>
                  <p className={cn('text-2xl font-black tabular-nums', item.tone || (theme === 'light' ? 'text-slate-800' : 'text-white'))}>
                    {item.value}
                  </p>
                  <p className={cn('text-[10px] font-bold uppercase tracking-wider', styles.statLabel)}>
                    {item.label}
                  </p>
                </div>
              ))}
            </div>
          )}
          {saving && <p className={cn('mb-3 text-center text-xs', styles.mutedText)}>…</p>}
          <div className="flex flex-col gap-2.5">
            <Button
              onClick={onRestart}
              className={cn('h-12 w-full rounded-2xl text-base font-black', styles.primary)}
            >
              {restartLabel}
            </Button>
            <Button
              onClick={onExit}
              variant="outline"
              className={cn('h-11 w-full rounded-2xl font-bold', styles.secondary)}
            >
              {exitLabel}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LoadingOverlay({ label, theme = 'dark' }) {
  return (
    <div
      className={cn(
        'pointer-events-none absolute inset-0 z-20 flex items-center justify-center',
        theme === 'light' ? 'bg-white/70' : 'bg-slate-950/60',
      )}
    >
      <div className="flex flex-col items-center gap-2">
        <Loader2
          className={cn('h-7 w-7 animate-spin', theme === 'light' ? 'text-emerald-500' : 'text-white')}
        />
        <span className={cn('text-xs font-bold', theme === 'light' ? 'text-slate-500' : 'text-white/70')}>
          {label}
        </span>
      </div>
    </div>
  );
}
