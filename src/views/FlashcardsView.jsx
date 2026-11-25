import { useState } from 'react';
import { Layers, Plus, RefreshCw, Search } from 'lucide-react';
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
import DeckCard from '@/components/DeckCard';
import { useLanguage } from '@/context/LanguageContext';
import { useToast } from '@/context/ToastContext';
import { useConfirm } from '@/context/ConfirmContext';

export default function FlashcardsView({
  decks,
  onCreate,
  onStudy,
  onReview,
  onManage,
  onDelete,
  user,
}) {
  const { t } = useLanguage();
  const toast = useToast();
  const confirm = useConfirm();
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = query
    ? decks.filter((deck) => deck.title.toLowerCase().includes(query.toLowerCase()))
    : decks;

  const totalDue = decks.reduce((sum, deck) => sum + (deck.due_today || 0), 0);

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
    const result = await onCreate(title.trim(), description.trim());
    setSaving(false);
    if (result?.error) {
      toast.error(result.error);
      return;
    }
    setTitle('');
    setDescription('');
    setIsOpen(false);
    toast.success(t('toast.deckCreated'));
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h1 className="text-4xl font-black text-foreground tracking-tight">{t('cards.title')}</h1>
          <p className="text-muted-foreground font-medium mt-1">
            {t('cards.subtitle')}
          </p>
        </div>
        <Button
          onClick={() => setIsOpen(true)}
          className="h-12 px-6 rounded-xl font-bold bg-primary-gradient text-primary-foreground shadow-md transition-all duration-300 hover:shadow-xl hover:scale-[1.02] active:scale-[0.98]"
        >
          <Plus size={20} className="mr-2" />
          {t('cards.create')}
        </Button>
      </div>

      {totalDue > 0 && (
        <Card className="mb-6 border-primary/30 bg-primary/5">
          <CardContent className="py-4 flex items-center gap-3">
            <RefreshCw size={20} className="text-primary animate-pulse" />
            <span className="font-bold text-foreground">
              {t('cards.totalDue', { count: totalDue })}
            </span>
          </CardContent>
        </Card>
      )}

      {decks.length > 3 && (
        <div className="mb-6 relative max-w-sm">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('cards.searchPlaceholder')}
            className="h-11 rounded-xl pl-9"
          />
        </div>
      )}

      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filtered.map((deck) => {
            const total = deck.terms_count || deck.terms?.length || 0;
            const learned = deck.learned || 0;
            return (
              <DeckCard
                key={deck.id}
                deck={{ ...deck, cards: deck.terms || [] }}
                progress={{
                  total,
                  learned,
                  dueToday: deck.due_today || 0,
                  percent: total > 0 ? Math.round((learned / total) * 100) : 0,
                }}
                onStudy={() => onStudy(deck.id, 'all')}
                onReview={() => onReview(deck.id, 'review')}
                onManage={() => onManage(deck.id)}
                onDelete={() => removeDeck(deck)}
                canManage={Number(deck.owner_id) === Number(user?.id)}
              />
            );
          })}
        </div>
      ) : (
        <Card className="text-center py-16">
          <CardContent>
            <Layers size={64} className="mx-auto text-muted-foreground/30 mb-6" />
            <h3 className="text-xl font-black text-foreground mb-2">
              {query ? t('cards.noResults') : t('cards.noDecks')}
            </h3>
            <p className="text-muted-foreground font-medium mb-6">
              {query
                ? t('cards.noResultsDesc')
                : t('cards.noDecksDesc')}
            </p>
            {!query && (
              <Button
                onClick={() => setIsOpen(true)}
                className="bg-primary-gradient text-primary-foreground"
              >
                <Plus size={18} className="mr-2" />
                {t('cards.create')}
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="w-12 h-12 bg-accent text-primary rounded-xl flex items-center justify-center mb-4">
              <Layers size={24} />
            </div>
            <DialogTitle className="text-2xl font-black tracking-tight">{t('cards.createTitle')}</DialogTitle>
            <DialogDescription>
              {t('cards.createDesc')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-semibold text-foreground">{t('cards.nameLabel')}</label>
              <Input
                autoFocus
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="h-12 rounded-xl"
                placeholder={t('cards.namePlaceholder')}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-foreground">
                {t('cards.descLabel')}
              </label>
              <Input
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className="h-12 rounded-xl"
                placeholder={t('cards.descPlaceholder')}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsOpen(false)} className="h-12 rounded-xl font-bold">
              {t('common.cancel')}
            </Button>
            <Button
              onClick={handleCreate}
              disabled={saving || !title.trim()}
              className="h-12 px-8 rounded-xl font-bold bg-primary-gradient text-primary-foreground"
            >
              {saving ? t('cards.creating') : t('common.create')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
