import { useEffect, useRef, useState } from 'react';
import { Sparkles, Save, Upload, Trash2, Volume2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { autofillTerm, uploadTermAudio, deleteTermAudio } from '@/lib/db';
import { useConfirm } from '@/context/ConfirmContext';
import { useLanguage } from '@/context/LanguageContext';
import { useToast } from '@/context/ToastContext';

const POS_OPTIONS = [
  { value: 'noun', label: 'Существительное' },
  { value: 'verb', label: 'Глагол' },
  { value: 'adj', label: 'Прилагательное' },
  { value: 'phrase', label: 'Словосочетание' },
];

const GENDER_OPTIONS = [
  { value: '', label: 'Не указан' },
  { value: 'm', label: 'Мужской' },
  { value: 'f', label: 'Женский' },
  { value: 'n', label: 'Средний' },
];

function emptyForm() {
  return {
    ru: '',
    en: '',
    zh: '',
    pinyin: '',
    stress: '',
    pos: 'noun',
    gender: '',
    plurale_tantum: false,
    indeclinable: false,
    aspect: '',
    aspectImperfective: '',
    aspectPerfective: '',
    example_ru: '',
    example_zh: '',
    status: 'published',
  };
}

export default function TermEditorDialog({ open, onOpenChange, term, onSave }) {
  const [form, setForm] = useState(emptyForm());
  const [preview, setPreview] = useState(null);
  const [autofilling, setAutofilling] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [glossaryMatch, setGlossaryMatch] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [audioLoading, setAudioLoading] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [touched, setTouched] = useState({});
  const [filledFields, setFilledFields] = useState([]);
  const [missingFields, setMissingFields] = useState([]);
  const [pluralPreview, setPluralPreview] = useState(null);
  const confirm = useConfirm();
  const toast = useToast();
  const { t } = useLanguage();
  const fileRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    if (term) {
      setForm({
        ru: term.ru || '',
        en: term.en || '',
        zh: term.zh || '',
        pinyin: term.pinyin || '',
        stress: term.stress || '',
        pos: term.pos || 'noun',
        gender: term.gender || '',
        plurale_tantum: Boolean(term.plurale_tantum),
        indeclinable: Boolean(term.indeclinable),
        aspect: term.aspect || '',
        aspectImperfective: term.aspect_pair?.imperfective || '',
        aspectPerfective: term.aspect_pair?.perfective || '',
        example_ru: term.example_ru || '',
        example_zh: term.example_zh || '',
        status: term.status || 'published',
      });
      setPreview(term.case_forms || null);
      setAudioUrl(term.audio_url || null);
    } else {
      setForm(emptyForm());
      setPreview(null);
      setAudioUrl(null);
    }
    setError('');
    setGlossaryMatch(null);
    setDirty(false);
    setTouched({});
    setFilledFields([]);
    setMissingFields([]);
    setPluralPreview(term?.plural || null);
  }, [open, term]);

  const update = (field) => (event) => {
    setDirty(true);
    setTouched((prev) => ({ ...prev, [field]: true }));
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
  };

  const handleAutofill = async () => {
    if (!form.ru.trim()) return;
    setAutofilling(true);
    setError('');
    try {
      const result = await autofillTerm(form.ru, {
        en: form.en || undefined,
        zh: form.zh || undefined,
        pinyin: form.pinyin || undefined,
        stress: form.stress || undefined,
        pos: touched.pos ? form.pos : undefined,
        gender: touched.gender ? form.gender : undefined,
        indeclinable: touched.indeclinable ? form.indeclinable : undefined,
        plurale_tantum: touched.plurale_tantum ? form.plurale_tantum : undefined,
        aspect: touched.aspect ? form.aspect : undefined,
        example_ru: form.example_ru || undefined,
        example_zh: form.example_zh || undefined,
      });
      const merged = result.term || {};
      setForm((prev) => ({
        ...prev,
        en: merged.en || prev.en,
        zh: merged.zh || prev.zh,
        pinyin: merged.pinyin || prev.pinyin,
        stress: merged.stress || prev.stress,
        pos: merged.pos || prev.pos,
        gender: merged.gender || prev.gender,
        plurale_tantum: Boolean(merged.plurale_tantum),
        indeclinable: Boolean(merged.indeclinable),
        aspect: merged.aspect || prev.aspect,
        aspectImperfective:
          merged.aspect_pair?.imperfective || prev.aspectImperfective,
        aspectPerfective:
          merged.aspect_pair?.perfective || prev.aspectPerfective,
        example_ru: merged.example_ru || prev.example_ru,
        example_zh: merged.example_zh || prev.example_zh,
        status: merged.status || prev.status,
      }));
      setPreview(merged.case_forms || null);
      setPluralPreview(merged.plural || null);
      setGlossaryMatch(Boolean(result.glossaryMatch));
      setFilledFields(result.filledFields || []);
      setMissingFields(result.missingFields || []);
      setDirty(true);
      toast.success(
        result.glossaryMatch
          ? 'Поля заполнены из глоссария и морфологии'
          : 'Слова нет в глоссарии — заполнены вычисляемые поля, проверьте данные',
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setAutofilling(false);
    }
  };

  const handleSave = async () => {
    if (!form.ru.trim()) {
      setError('Русский термин обязателен');
      return;
    }
    setSaving(true);
    setError('');
    const aspectPair =
      form.pos === 'verb' &&
      form.aspectImperfective.trim() &&
      form.aspectPerfective.trim()
        ? {
            imperfective: form.aspectImperfective.trim(),
            perfective: form.aspectPerfective.trim(),
            past_imperfective: term?.aspect_pair?.past_imperfective || null,
            past_perfective: term?.aspect_pair?.past_perfective || null,
          }
        : term?.aspect_pair || null;

    const result = await onSave({
      ...form,
      gender: form.gender || null,
      plurale_tantum: Boolean(form.plurale_tantum),
      indeclinable: Boolean(form.indeclinable),
      aspect:
        form.pos === 'verb' ? form.aspect || (aspectPair ? 'imperfective' : null) : null,
      aspect_pair: aspectPair,
    });
    setSaving(false);
    if (result?.error) {
      setError(result.error);
      toast.error(result.error);
      return;
    }
    setDirty(false);
    toast.success(term ? t('toast.termUpdated') : t('toast.termAdded'));
    onOpenChange(false);
  };

  const handleAudioUpload = async (file) => {
    if (!file || !term?.id) return;
    setAudioLoading(true);
    setError('');
    try {
      const updated = await uploadTermAudio(term.id, file);
      setAudioUrl(updated.audio_url);
      toast.success(t('toast.audioUploaded'));
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setAudioLoading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleAudioDelete = async () => {
    if (!term?.id) return;
    const ok = await confirm({
      title: t('confirm.deleteAudioTitle'),
      description: t('confirm.deleteAudioDesc'),
      confirmLabel: t('common.delete'),
    });
    if (!ok) return;
    setAudioLoading(true);
    try {
      await deleteTermAudio(term.id);
      setAudioUrl(null);
      toast.success(t('toast.audioDeleted'));
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setAudioLoading(false);
    }
  };

  const handleOpenChange = async (nextOpen) => {
    if (!nextOpen && dirty) {
      const ok = await confirm({
        title: t('confirm.unsavedTitle'),
        description: t('confirm.unsavedDesc'),
        confirmLabel: t('common.close'),
      });
      if (!ok) return;
    }
    onOpenChange(nextOpen);
  };

  const sg = preview?.sg;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto custom-scrollbar">
        <DialogHeader>
          <DialogTitle className="text-2xl font-black tracking-tight">
            {term ? 'Редактировать термин' : 'Новый термин'}
          </DialogTitle>
          <DialogDescription>
            Русский термин обязателен — остальное можно заполнить автоматически
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {error && (
            <p className="text-sm font-medium text-destructive bg-destructive/10 rounded-xl p-3">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className="text-sm font-semibold text-foreground">Русский термин *</label>
              <Input value={form.ru} onChange={update('ru')} className="h-11 rounded-xl" placeholder="репозиторий" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-foreground">English</label>
              <Input value={form.en} onChange={update('en')} className="h-11 rounded-xl" placeholder="repository" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-foreground">Китайский иероглиф</label>
              <Input value={form.zh} onChange={update('zh')} className="h-11 rounded-xl" placeholder="仓库" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-foreground">Статус</label>
              <select
                value={form.status}
                onChange={update('status')}
                className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-medium outline-none focus:border-primary"
              >
                <option value="published">Опубликован</option>
                <option value="needs_review">Требует проверки</option>
                <option value="draft">Черновик</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-foreground">Пиньинь</label>
              <Input value={form.pinyin} onChange={update('pinyin')} className="h-11 rounded-xl" placeholder="cāng kù" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-foreground">Ударение</label>
              <Input value={form.stress} onChange={update('stress')} className="h-11 rounded-xl" placeholder="репозито́рий" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-foreground">Часть речи</label>
              <select
                value={form.pos}
                onChange={update('pos')}
                className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-medium outline-none focus:border-primary"
              >
                {POS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-foreground">Род</label>
              <select
                value={form.gender}
                onChange={update('gender')}
                className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-medium outline-none focus:border-primary"
              >
                {GENDER_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            {(form.pos === 'noun' || form.pos === 'phrase') && (
              <div className="sm:col-span-2 flex flex-wrap gap-4 rounded-xl border border-border p-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.plurale_tantum}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, plurale_tantum: event.target.checked }))
                    }
                    className="h-4 w-4 accent-[var(--primary)]"
                  />
                  <span className="text-sm font-medium text-foreground">
                    Только множественное число (данные, права)
                  </span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.indeclinable}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, indeclinable: event.target.checked }))
                    }
                    className="h-4 w-4 accent-[var(--primary)]"
                  />
                  <span className="text-sm font-medium text-foreground">
                    Не склоняется (меню, прокси)
                  </span>
                </label>
              </div>
            )}
            {form.pos === 'verb' && (
              <>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-foreground">
                    Несовершенный вид
                  </label>
                  <Input
                    value={form.aspectImperfective}
                    onChange={update('aspectImperfective')}
                    className="h-11 rounded-xl"
                    placeholder="коммитить"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-foreground">
                    Совершенный вид
                  </label>
                  <Input
                    value={form.aspectPerfective}
                    onChange={update('aspectPerfective')}
                    className="h-11 rounded-xl"
                    placeholder="закоммитить"
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <label className="text-sm font-semibold text-foreground">Вид глагола</label>
                  <select
                    value={form.aspect}
                    onChange={update('aspect')}
                    className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-medium outline-none focus:border-primary"
                  >
                    <option value="">Не указан</option>
                    <option value="imperfective">Несовершенный</option>
                    <option value="perfective">Совершенный</option>
                  </select>
                </div>
              </>
            )}
            <div className="space-y-2 sm:col-span-2">
              <label className="text-sm font-semibold text-foreground">Пример на русском</label>
              <Input value={form.example_ru} onChange={update('example_ru')} className="h-11 rounded-xl" placeholder="Разработчик запушил код в репозиторий." />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <label className="text-sm font-semibold text-foreground">Пример на китайском</label>
              <Input value={form.example_zh} onChange={update('example_zh')} className="h-11 rounded-xl" placeholder="Например: 「提交」是常见的 IT 术语。" />
            </div>
          </div>

          {term?.id && (
            <div className="rounded-xl border border-border p-3 space-y-2">
              <p className="text-sm font-black text-foreground">Аудио произношения</p>
              <div className="flex flex-wrap items-center gap-2">
                {audioUrl ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => new Audio(audioUrl).play().catch(() => {})}
                      className="h-10 rounded-xl font-bold"
                    >
                      <Volume2 size={16} className="mr-2" />
                      Прослушать
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleAudioDelete}
                      disabled={audioLoading}
                      className="h-10 rounded-xl font-bold text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 size={16} className="mr-2" />
                      Удалить
                    </Button>
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground font-medium">
                    Аудио пока нет. Загрузите запись — она будет использоваться в играх.
                  </p>
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(event) => handleAudioUpload(event.target.files?.[0])}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileRef.current?.click()}
                  disabled={audioLoading}
                  className="h-10 rounded-xl font-bold"
                >
                  <Upload size={16} className="mr-2" />
                  {audioLoading ? 'Загружаем…' : audioUrl ? 'Заменить' : 'Загрузить'}
                </Button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2 items-center">
            <Button
              type="button"
              variant="outline"
              onClick={handleAutofill}
              disabled={autofilling || !form.ru.trim()}
              className="h-11 rounded-xl font-bold"
            >
              <Sparkles size={16} className="mr-2" />
              {autofilling ? 'Заполняем…' : 'Автозаполнить'}
            </Button>
            {glossaryMatch !== null && (
              <Badge variant={glossaryMatch ? 'secondary' : 'outline'} className="font-bold">
                {glossaryMatch ? 'Найдено в IT-глоссарии' : 'Глоссарий не нашёл — проверьте поля'}
              </Badge>
            )}
            {filledFields.length > 0 && (
              <Badge variant="outline" className="font-bold">
                Заполнено: {filledFields.length}
              </Badge>
            )}
            {missingFields.length > 0 && (
              <Badge variant="outline" className="font-bold text-amber-600 dark:text-amber-400">
                Нет данных: {missingFields.join(', ')}
              </Badge>
            )}
          </div>

          <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs font-medium leading-relaxed text-muted-foreground">
            <span className="font-black text-foreground">IT-глоссарий</span> — это локальный
            учебный словарь проекта на 186 терминов, а не внешний переводчик. Если слова нет
            в глоссарии, автозаполнение использует морфологию, пиньинь и эвристику ударения,
            а термин получает статус «требует проверки».
          </div>

          {sg && (
            <div className="rounded-xl border border-border bg-muted/30 p-4">
              <p className="text-sm font-black text-foreground mb-2">Падежные формы (авто)</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-medium text-muted-foreground">
                {Object.entries(sg).map(([key, value]) => (
                  <div key={key} className="rounded-lg bg-card border border-border px-2 py-1.5">
                    <span className="text-foreground font-bold">{key}</span>: {value}
                  </div>
                ))}
              </div>
              {pluralPreview && (
                <p className="mt-2 text-xs font-medium text-muted-foreground">
                  Множественное число: {pluralPreview.nom} · род. п.: {pluralPreview.gen}
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} className="h-12 rounded-xl font-bold">
            Отмена
          </Button>
          <Button
            onClick={handleSave}
            disabled={saving || !form.ru.trim()}
            className="h-12 px-8 rounded-xl font-bold bg-primary-gradient text-primary-foreground"
          >
            <Save size={16} className="mr-2" />
            {saving ? 'Сохраняем…' : 'Сохранить'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
