import { useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  Globe2,
  Lock,
  Plus,
  Trash2,
  UserRound,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import DictionaryDetail from './teacher/DictionaryDetail';
import { useLanguage } from '@/context/LanguageContext';
import { useConfirm } from '@/context/ConfirmContext';
import { useToast } from '@/context/ToastContext';

export default function DictionariesView({ decks, user, onCreate, onDelete, initialDeckId = null }) {
  const { t } = useLanguage();
  const confirm = useConfirm();
  const toast = useToast();
  const [openDeckId, setOpenDeckId] = useState(initialDeckId);
  const [query, setQuery] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [level, setLevel] = useState('');
  const [isPublic, setIsPublic] = useState(user?.role === 'teacher');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const openDeck = decks.find((deck) => deck.id === openDeckId);
  const filteredDecks = query.trim()
    ? decks.filter((deck) => {
        const value = query.trim().toLowerCase();
        return (
          deck.title.toLowerCase().includes(value) ||
          (deck.description || '').toLowerCase().includes(value) ||
          (deck.level || '').toLowerCase().includes(value)
        );
      })
    : decks;

  const removeDeck = async (deck) => {
    const ok = await confirm({
      title: t('confirm.deleteDeckTitle'),
      description: t('confirm.deleteDeckDesc', { title: deck.title }),
      confirmLabel: t('common.delete'),
    });
    if (!ok) return;
    const result = await onDelete(deck.id);
    if (result?.error) {
      toast.error(result.error);
      return;
    }
    toast.success(t('toast.deckDeleted'));
  };

  const handleCreate = async () => {
    if (!title.trim()) return;
    setSaving(true);
    setError('');
    const result = await onCreate(title.trim(), description.trim(), {
      level: level.trim() || null,
      is_public: isPublic,
    });
    setSaving(false);
    if (result?.error) {
      setError(result.error);
      return;
    }
    setTitle('');
    setDescription('');
    setLevel('');
    setIsCreateOpen(false);
    toast.success(t('toast.deckCreated'));
  };

  if (openDeck) {
    return (
      <DictionaryDetail
        deck={openDeck}
        user={user}
        onBack={() => setOpenDeckId(null)}
        onDeleteDeck={async () => {
          const result = await onDelete(openDeck.id);
          if (result?.error) {
            toast.error(result.error);
            return;
          }
          toast.success(t('toast.deckDeleted'));
          setOpenDeckId(null);
        }}
      />
    );
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-4xl font-black text-foreground tracking-tight">{t('dictionaries.title')}</h1>
          <p className="text-muted-foreground font-medium mt-1">
            {t('dictionaries.subtitle')}
          </p>
        </div>
        <Button
          onClick={() => setIsCreateOpen(true)}
          className="h-12 px-6 rounded-xl font-bold bg-primary-gradient text-primary-foreground shadow-md hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all"
        >
          <Plus size={20} className="mr-2" />
          {t('dictionaries.create')}
        </Button>
      </div>

      {decks.length > 0 && (
        <div className="relative mb-5 max-w-sm">
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('dictionaries.searchPlaceholder')}
            className="h-11 rounded-xl"
          />
        </div>
      )}

      {decks.length === 0 ? (
        <Card className="text-center py-16">
          <CardContent>
            <BookOpen size={64} className="mx-auto text-muted-foreground/30 mb-6" />
            <h3 className="text-xl font-black text-foreground mb-2">{t('dictionaries.emptyTitle')}</h3>
            <p className="text-muted-foreground font-medium mb-6">
              {t('dictionaries.emptyDesc')}
            </p>
            <Button
              onClick={() => setIsCreateOpen(true)}
              className="bg-primary-gradient text-primary-foreground"
            >
              <Plus size={18} className="mr-2" />
              {t('dictionaries.create')}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredDecks.length === 0 ? (
            <Card className="text-center py-12 md:col-span-2">
              <CardContent>
                <BookOpen size={44} className="mx-auto text-muted-foreground/30 mb-3" />
                <p className="font-bold text-muted-foreground">{t('dictionaries.noResults')}</p>
                <p className="text-sm text-muted-foreground font-medium mt-1">
                  {t('dictionaries.noResultsDesc')}
                </p>
              </CardContent>
            </Card>
          ) : filteredDecks.map((deck) => {
            const owner = Number(deck.owner_id) === Number(user?.id);
            return (
              <Card
                key={deck.id}
                className="group hover:border-primary/40 hover:shadow-md transition-all duration-300"
              >
                <CardContent className="p-5 flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-accent text-primary flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                      <BookOpen size={24} />
                    </div>
                    <div className="flex flex-wrap gap-1.5 justify-end">
                      {deck.level && (
                        <Badge variant="outline" className="font-bold">
                          {deck.level}
                        </Badge>
                      )}
                      <Badge
                        variant={deck.is_public ? 'secondary' : 'outline'}
                        className="font-bold"
                      >
                        {deck.is_public ? (
                          <><Globe2 size={12} className="mr-1" /> {t('common.public')}</>
                        ) : (
                          <><Lock size={12} className="mr-1" /> {t('common.private')}</>
                        )}
                      </Badge>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xl font-black text-foreground leading-tight">
                      {deck.title}
                    </h3>
                    <p className="text-sm text-muted-foreground font-medium mt-1">
                      {deck.description || t('common.noDescription')}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <Badge variant="secondary" className="font-bold px-3 py-1">
                      {t('dictionaries.terms', { count: deck.terms_count ?? deck.terms?.length ?? 0 })}
                    </Badge>
                    <span className="text-muted-foreground font-medium flex items-center gap-1">
                      <UserRound size={14} />
                      {owner ? t('common.owner') : deck.owner_name || t('common.teacher')}
                    </span>
                  </div>

                  <div className="flex gap-2 mt-auto">
                    <Button
                      onClick={() => setOpenDeckId(deck.id)}
                      className="flex-1 h-11 rounded-xl font-bold bg-primary-gradient text-primary-foreground shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:brightness-105 active:translate-y-0 active:scale-[0.98]"
                    >
                      {t('dictionaries.open')}
                      <ChevronRight size={16} className="ml-1" />
                    </Button>
                    {owner && (
                      <Button
                        variant="outline"
                        onClick={() => removeDeck(deck)}
                        aria-label={t('common.delete')}
                        className="h-11 w-11 rounded-xl text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 size={18} />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="w-12 h-12 bg-accent text-primary rounded-xl flex items-center justify-center mb-4">
              <BookOpen size={24} />
            </div>
            <DialogTitle className="text-2xl font-black tracking-tight">{t('dictionaries.createTitle')}</DialogTitle>
            <DialogDescription>
              {t('dictionaries.createDesc')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {error && (
              <p className="text-sm font-medium text-destructive bg-destructive/10 rounded-xl p-3">
                {error}
              </p>
            )}
            <div className="space-y-2">
              <label className="text-sm font-semibold text-foreground">{t('dictionaries.nameLabel')}</label>
              <Input
                autoFocus
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="h-12 rounded-xl"
                placeholder={t('dictionaries.namePlaceholder')}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-foreground">{t('dictionaries.descLabel')}</label>
              <Input
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className="h-12 rounded-xl"
                placeholder={t('dictionaries.descPlaceholder')}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-foreground">{t('dictionaries.levelLabel')}</label>
              <Input
                value={level}
                onChange={(event) => setLevel(event.target.value)}
                className="h-12 rounded-xl"
                placeholder="A1, B1, B2…"
              />
            </div>
            {user?.role === 'teacher' && (
              <label className="flex items-center gap-3 rounded-xl border border-border p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(event) => setIsPublic(event.target.checked)}
                  className="h-4 w-4 accent-[var(--primary)]"
                />
                <span className="text-sm font-medium text-foreground">
                  {t('dictionaries.publishLabel')}
                </span>
              </label>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsCreateOpen(false)}
              className="h-12 rounded-xl font-bold"
            >
              {t('common.cancel')}
            </Button>
            <Button
              onClick={handleCreate}
              disabled={saving || !title.trim()}
              className="h-12 px-8 rounded-xl font-bold bg-primary-gradient text-primary-foreground"
            >
              {saving ? t('dictionaries.creating') : t('common.create')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
