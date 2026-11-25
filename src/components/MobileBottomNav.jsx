import { cn } from '@/lib/utils';

export default function MobileBottomNav({ view, setView, items }) {
  const primary = items.slice(0, 5);
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg lg:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-5 gap-1 px-2 py-2">
        {primary.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setView(item.id)}
            aria-current={view === item.id ? 'page' : undefined}
            className={cn(
              'flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10px] font-bold transition-all',
              view === item.id
                ? 'bg-primary/10 text-primary'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground active:scale-95',
            )}
          >
            <item.icon size={20} />
            <span className="w-full truncate text-center">{item.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
