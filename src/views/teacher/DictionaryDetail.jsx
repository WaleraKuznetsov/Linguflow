import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Download,
  Edit3,
  FileSpreadsheet,
  Globe2,
  Lock,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  CheckCircle2,
  Volume2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useDecks } from '@/context/DecksContext';
import { useConfirm } from '@/context/ConfirmContext';
import { useToast } from '@/context/ToastContext';
import { exportDeck } from '@/lib/db';
import TermEditorDialog from './TermEditorDialog';
import ImportWizard from './ImportWizard';

const POS_LABELS = {
  noun: 'сущ.',
  verb: 'глагол',
  adj: 'прил.',
  phrase: 'фраза',
};

const GENDER_LABELS = { m: 'м.', f: 'ж.', n: 'ср.' };

export default function DictionaryDetail({ deck, user, onBack, onDeleteDeck }) {
  const { addCard, updateCard, deleteCard, refreshDeck, updateDeck } = useDecks();
  const confirm = useConfirm();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [newRu, setNewRu] = useState('');
  const [newZh, setNewZh] = useState('');
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState('');
  const [editingTerm, setEditingTerm] = useState(null);
  const [isTermOpen, setIsTermOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isEditDeckOpen, setIsEditDeckOpen] = useState(false);
  const [deckForm, setDeckForm] = useState({
    title: deck.title,
    description: deck.description || '',
    level: deck.level || '',
    is_public: deck.is_public,
  });

  const owner = Number(deck.owner_id) === Number(user?.id);
  const terms = useMemo(() => deck.terms || [], [deck.terms]);

  const filtered = useMemo(() => {
    const value = query.trim().toLowerCase();
    return terms.filter((term) => {
      if (filter === 'needs_review' && term.status !== 'needs_review') return false;
      if (filter === 'published' && term.status !== 'published') return false;
      if (!value) return true;
      return (
        term.ru.toLowerCase().includes(value) ||
        (term.en || '').toLowerCase().includes(value) ||
        (term.zh || '').includes(value) ||
        (term.pinyin || '').toLowerCase().includes(value)
      );
    });
  }, [terms, query, filter]);

  const stats = useMemo(
    () => ({
      total: terms.length,
      withHanzi: terms.filter((term) => term.zh).length,
      verbs: terms.filter((term) => term.aspect_pair).length,
      nouns: terms.filter((term) => term.case_forms?.sg).length,
      needsReview: terms.filter((term) => term.status === 'needs_review').length,
    }),
    [terms],
  );

  const handleAdd = async () => {
    if (!newRu.trim()) return;
    setAdding(true);
    setMessage('');
    const result = await addCard(deck.id, newRu.trim(), newZh.trim());
    setAdding(false);
    if (result?.error) {
      setMessage(result.error);
      return;
    }
    setNewRu('');
    setNewZh('');
    setMessage('');
    toast.success('Термин добавлен');
  };

  const handleSaveTerm = async (form) => {
    if (editingTerm) {
      return updateCard(deck.id, editingTerm.id, form);
    }
    return { error: 'Термин не выбран' };
  };

  const handleSaveDeck = async () => {
    const result = await updateDeck(deck.id, {
      title: deckForm.title.trim(),
      description: deckForm.description.trim(),
      level: deckForm.level.trim(),
      is_public: deckForm.is_public,
    });
    if (result?.error) {
      toast.error(result.error);
      return;
    }
    setIsEditDeckOpen(false);
    toast.success('Словарь обновлён');
  };

  const handleDeleteTerm = async (term) => {
    const ok = await confirm({
      title: 'Удалить термин?',
      description: `Термин «${term.ru}» будет удалён вместе с прогрессом по нему.`,
      confirmLabel: 'Удалить термин',
    });
    if (!ok) return;
    const result = await deleteCard(deck.id, term.id);
    if (result?.error) {
      toast.error(result.error);
      return;
    }
    toast.success('Термин удалён');
  };

  const handleDeleteDeck = async () => {
    const ok = await confirm({
      title: 'Удалить словарь?',
      description: `Словарь «${deck.title}» и все ${stats.total} терминов будут удалены. Связанные задания и прогресс студентов тоже исчезнут.`,
      confirmLabel: 'Удалить словарь',
    });
    if (!ok) return;
    await onDeleteDeck();
  };


  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-5xl mx-auto">
      <Button
        onClick={onBack}
        variant="ghost"
        className="mb-6 text-muted-foreground font-bold hover:text-foreground hover:bg-accent"
      >
        <ArrowLeft size={18} className="mr-2" />
        К словарям
      </Button>

      <Card className="mb-6">
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl bg-accent text-primary flex items-center justify-center shrink-0">
                <BookOpen size={28} />
              </div>
              <div>
                <h1 className="text-3xl font-black text-foreground tracking-tight">
                  {deck.title}
                </h1>
                <p className="text-muted-foreground font-medium mt-1">
                  {deck.description || 'Без описания'}
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  {deck.level && <Badge variant="outline" className="font-bold">{deck.level}</Badge>}
                  <Badge variant={deck.is_public ? 'secondary' : 'outline'} className="font-bold">
                    {deck.is_public ? (
                      <><Globe2 size={12} className="mr-1" /> Публичный</>
                    ) : (
                      <><Lock size={12} className="mr-1" /> Личный</>
                    )}
                  </Badge>
                  <Badge className="font-bold">{stats.total} терминов</Badge>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {owner && (
                <Button
                  variant="outline"
                  onClick={() => setIsEditDeckOpen(true)}
                  className="h-10 rounded-xl font-bold"
                >
                  <Edit3 size={16} className="mr-2" />
                  Изменить
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => exportDeck(deck.id, 'csv').catch((err) => setMessage(err.message))}
                className="h-10 rounded-xl font-bold"
              >
                <Download size={16} className="mr-2" />
                CSV
              </Button>
              <Button
                variant="outline"
                onClick={() => exportDeck(deck.id, 'xlsx').catch((err) => setMessage(err.message))}
                className="h-10 rounded-xl font-bold"
              >
                <FileSpreadsheet size={16} className="mr-2" />
                Excel
              </Button>
              {owner && (
                <Button
                  onClick={() => setIsImportOpen(true)}
                  className="h-10 rounded-xl font-bold bg-primary-gradient text-primary-foreground shadow-md transition-all hover:-translate-y-0.5 hover:shadow-xl hover:brightness-105 active:translate-y-0 active:scale-[0.98]"
                >
                  <Upload size={16} className="mr-2" />
                  Импорт
                </Button>
              )}
              {owner && (
                <Button
                  variant="outline"
                  onClick={handleDeleteDeck}
                  aria-label="Удалить словарь"
                  className="h-10 w-10 rounded-xl text-muted-foreground transition-all hover:scale-105 hover:bg-destructive/10 hover:text-destructive active:scale-95"
                >
                  <Trash2 size={16} />
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
        {[
          { label: 'Всего', value: stats.total },
          { label: 'С иероглифом', value: stats.withHanzi },
          { label: 'Глаголы с видом', value: stats.verbs },
          { label: 'С падежами', value: stats.nouns },
          { label: 'Проверить', value: stats.needsReview },
        ].map((item) => (
          <Card key={item.label}>
            <CardContent className="py-4 px-4">
              <p className="text-2xl font-black text-foreground">{item.value}</p>
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {item.label}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {owner && (
        <Card className="mb-6">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-black">Добавить термин</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                value={newRu}
                onChange={(event) => setNewRu(event.target.value)}
                placeholder="Русский термин * (например, репозиторий)"
                className="h-11 rounded-xl flex-1"
              />
              <Input
                value={newZh}
                onChange={(event) => setNewZh(event.target.value)}
                placeholder="Иероглиф (можно оставить пустым)"
                className="h-11 rounded-xl flex-1"
              />
              <Button
                onClick={handleAdd}
                disabled={adding || !newRu.trim()}
                className="h-11 px-5 rounded-xl font-bold bg-primary text-primary-foreground"
              >
                <Plus size={18} className="mr-1" />
                Добавить
              </Button>
            </div>
            <p className="text-xs text-muted-foreground font-medium flex items-center gap-1.5">
              <Sparkles size={14} className="text-primary" />
              Пиньинь, род, падежи, ударение и иероглиф подставятся автоматически.
            </p>
            {message && (
              <p className="text-sm font-medium text-primary bg-primary/10 rounded-xl p-3">
                {message}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-2xl font-black text-foreground">
            Термины {owner ? '' : '(только просмотр)'}
          </h2>
          <div className="flex gap-1">
            {[
              { id: 'all', label: 'Все' },
              { id: 'needs_review', label: 'Проверить' },
              { id: 'published', label: 'Опубликованные' },
            ].map((item) => (
              <Button
                key={item.id}
                size="sm"
                variant={filter === item.id ? 'default' : 'outline'}
                onClick={() => setFilter(item.id)}
                className="rounded-lg font-bold"
              >
                {item.label}
              </Button>
            ))}
          </div>
        </div>
        <div className="relative w-full sm:w-72">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Поиск по терминам…"
            className="h-10 rounded-xl pl-9"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <BookOpen size={44} className="mx-auto text-muted-foreground/30 mb-3" />
            <p className="font-bold text-muted-foreground">
              {terms.length === 0 ? 'В словаре пока нет терминов' : 'Ничего не найдено'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((term) => (
            <div
              key={term.id}
              className="group rounded-xl border border-border bg-card p-4 hover:border-primary/50 transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-lg font-black text-foreground break-words">
                      {term.stress || term.ru}
                    </p>
                    {term.en && (
                      <span className="text-sm font-medium text-muted-foreground">
                        {term.en}
                      </span>
                    )}
                    {term.audio_url && <Volume2 size={14} className="text-primary" />}
                    <Badge variant="outline" className="font-bold">
                      {POS_LABELS[term.pos] || term.pos}
                    </Badge>
                    {term.status === 'needs_review' && (
                      <Badge variant="destructive" className="font-bold">
                        Требует проверки
                      </Badge>
                    )}
                    {term.status === 'draft' && (
                      <Badge variant="outline" className="font-bold">
                        Черновик
                      </Badge>
                    )}
                    {term.gender && (
                      <Badge variant="secondary" className="font-bold">
                        {GENDER_LABELS[term.gender] || term.gender}
                      </Badge>
                    )}
                    {term.plurale_tantum && (
                      <Badge variant="outline" className="font-bold">только мн.</Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-sm">
                    {term.zh && (
                      <span className="font-bold text-foreground">
                        {term.zh}
                        {term.pinyin && (
                          <span className="text-muted-foreground font-medium"> · {term.pinyin}</span>
                        )}
                      </span>
                    )}
                    {term.case_forms?.sg?.gen && (
                      <span className="text-muted-foreground font-medium">
                        род. п.: {term.case_forms.sg.gen}
                      </span>
                    )}
                    {term.aspect_pair?.perfective && (
                      <span className="text-muted-foreground font-medium">
                        вид: {term.aspect_pair.imperfective} / {term.aspect_pair.perfective}
                      </span>
                    )}
                  </div>
                </div>

                {owner && (
                  <div className="flex gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setEditingTerm(term);
                        setIsTermOpen(true);
                      }}
                      className="text-muted-foreground hover:text-primary"
                    >
                      <Edit3 size={16} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDeleteTerm(term)}
                      aria-label="Удалить термин"
                      className="text-muted-foreground transition-all hover:scale-110 hover:bg-destructive/10 hover:text-destructive active:scale-95"
                    >
                      <Trash2 size={16} />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <TermEditorDialog
        open={isTermOpen}
        onOpenChange={setIsTermOpen}
        term={editingTerm}
        onSave={handleSaveTerm}
      />

      <ImportWizard
        open={isImportOpen}
        onOpenChange={setIsImportOpen}
        deck={deck}
        onDone={() => refreshDeck(deck.id)}
      />

      <Dialog open={isEditDeckOpen} onOpenChange={setIsEditDeckOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black tracking-tight">
              Редактировать словарь
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Input
              value={deckForm.title}
              onChange={(event) => setDeckForm((prev) => ({ ...prev, title: event.target.value }))}
              className="h-11 rounded-xl"
              placeholder="Название"
            />
            <Input
              value={deckForm.description}
              onChange={(event) => setDeckForm((prev) => ({ ...prev, description: event.target.value }))}
              className="h-11 rounded-xl"
              placeholder="Описание"
            />
            <Input
              value={deckForm.level}
              onChange={(event) => setDeckForm((prev) => ({ ...prev, level: event.target.value }))}
              className="h-11 rounded-xl"
              placeholder="Уровень"
            />
            {user?.role === 'teacher' && (
              <label className="flex items-center gap-3 rounded-xl border border-border p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={deckForm.is_public}
                  onChange={(event) =>
                    setDeckForm((prev) => ({ ...prev, is_public: event.target.checked }))
                  }
                  className="h-4 w-4 accent-[var(--primary)]"
                />
                <span className="text-sm font-medium text-foreground">
                  Опубликовать для студентов
                </span>
              </label>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDeckOpen(false)} className="h-12 rounded-xl font-bold">
              Отмена
            </Button>
            <Button
              onClick={handleSaveDeck}
              className="h-12 px-8 rounded-xl font-bold bg-primary-gradient text-primary-foreground"
            >
              <CheckCircle2 size={16} className="mr-2" />
              Сохранить
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
