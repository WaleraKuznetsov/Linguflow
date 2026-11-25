import { useRef, useState } from 'react';
import { Download, FileSpreadsheet, Loader2, Upload, CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { previewImport, confirmImport, downloadTemplate } from '@/lib/db';

export default function ImportWizard({ open, onOpenChange, deck, onDone }) {
  const inputRef = useRef(null);
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const reset = () => {
    setFileName('');
    setPreview(null);
    setError('');
    setResult(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleFile = async (file) => {
    if (!file) return;
    setFileName(file.name);
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const data = await previewImport(deck.id, file);
      setPreview(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async () => {
    if (!preview) return;
    const rows = preview.rows.filter((row) => !row.error && !row.duplicate);
    if (rows.length === 0) {
      setError('Нет строк, готовых к импорту');
      return;
    }
    setImporting(true);
    setError('');
    try {
      const data = await confirmImport(
        deck.id,
        rows.map((row) => ({ input: row.input })),
      );
      setResult(data);
      await onDone?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) reset();
        onOpenChange(value);
      }}
    >
      <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto custom-scrollbar">
        <DialogHeader>
          <DialogTitle className="text-2xl font-black tracking-tight">
            Импорт CSV / Excel
          </DialogTitle>
          <DialogDescription>
            Обязательна только колонка «Русский термин». Иероглиф, пиньинь, род,
            ударение и падежи подставятся автоматически из локального
            IT-глоссария (186 терминов), морфологии и словаря ударений.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {error && (
            <p className="text-sm font-medium text-destructive bg-destructive/10 rounded-xl p-3">
              {error}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => downloadTemplate(deck.id, 'csv').catch((err) => setError(err.message))}
              className="h-10 rounded-xl font-bold"
            >
              <Download size={16} className="mr-2" />
              Шаблон CSV
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => downloadTemplate(deck.id, 'xlsx').catch((err) => setError(err.message))}
              className="h-10 rounded-xl font-bold"
            >
              <Download size={16} className="mr-2" />
              Шаблон Excel
            </Button>
          </div>

          <div
            className="rounded-2xl border-2 border-dashed border-border bg-muted/20 p-8 text-center cursor-pointer hover:border-primary/50 transition-colors"
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              handleFile(event.dataTransfer.files?.[0]);
            }}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".csv,.xlsx,text/csv"
              className="hidden"
              onChange={(event) => handleFile(event.target.files?.[0])}
            />
            {loading ? (
              <div className="flex flex-col items-center gap-2">
                <Loader2 size={32} className="animate-spin text-primary" />
                <p className="text-sm font-bold text-foreground">Читаем файл…</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <FileSpreadsheet size={36} className="text-primary" />
                <p className="font-bold text-foreground">
                  {fileName || 'Перетащите файл сюда или нажмите для выбора'}
                </p>
                <p className="text-xs text-muted-foreground font-medium">
                  Поддерживаются .csv и .xlsx, до 10 МБ
                </p>
              </div>
            )}
          </div>

          {preview && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary" className="font-bold">
                  Всего строк: {preview.rows.length}
                </Badge>
                <Badge className="font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 size={12} className="mr-1" />
                  К импорту: {preview.validCount}
                </Badge>
                {preview.duplicateCount > 0 && (
                  <Badge variant="outline" className="font-bold">
                    Дубли: {preview.duplicateCount}
                  </Badge>
                )}
                {preview.errorCount > 0 && (
                  <Badge variant="destructive" className="font-bold">
                    <AlertTriangle size={12} className="mr-1" />
                    Ошибки: {preview.errorCount}
                  </Badge>
                )}
              </div>

              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/60">
                    <tr className="text-left">
                      <th className="p-2 font-bold">#</th>
                      <th className="p-2 font-bold">Русский термин</th>
                      <th className="p-2 font-bold">English</th>
                      <th className="p-2 font-bold">Иероглиф</th>
                      <th className="p-2 font-bold">Пиньинь</th>
                      <th className="p-2 font-bold">Ударение</th>
                      <th className="p-2 font-bold">Род</th>
                      <th className="p-2 font-bold">Статус</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.map((row) => (
                      <tr key={row.rowNumber} className="border-t border-border">
                        <td className="p-2 text-muted-foreground">{row.rowNumber}</td>
                        <td className="p-2 font-bold text-foreground">
                          {row.term?.ru || row.input?.ru || '—'}
                        </td>
                        <td className="p-2">{row.term?.en || '—'}</td>
                        <td className="p-2">{row.term?.zh || '—'}</td>
                        <td className="p-2">{row.term?.pinyin || '—'}</td>
                        <td className="p-2">{row.term?.stress || '—'}</td>
                        <td className="p-2">{row.term?.gender || '—'}</td>
                        <td className="p-2">
                          {row.error ? (
                            <Badge variant="destructive" className="font-bold">
                              {row.error}
                            </Badge>
                          ) : row.duplicate ? (
                            <Badge variant="outline" className="font-bold">
                              Дубль
                            </Badge>
                          ) : row.term?.status === 'needs_review' ? (
                            <Badge variant="outline" className="font-bold">
                              Проверить
                            </Badge>
                          ) : (
                            <Badge className="font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                              OK
                            </Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {result && (
            <div className="rounded-xl bg-emerald-500/10 p-4 text-sm font-medium text-emerald-700 dark:text-emerald-300">
              Импортировано: {result.imported}. Пропущено: {result.skipped}.
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} className="h-12 rounded-xl font-bold">
            Закрыть
          </Button>
          <Button
            onClick={handleImport}
            disabled={!preview || importing || preview.validCount === 0}
            className="h-12 px-8 rounded-xl font-bold bg-primary-gradient text-primary-foreground"
          >
            {importing ? (
              <Loader2 size={18} className="mr-2 animate-spin" />
            ) : (
              <Upload size={18} className="mr-2" />
            )}
            {importing ? 'Импортируем…' : `Импортировать (${preview?.validCount || 0})`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
