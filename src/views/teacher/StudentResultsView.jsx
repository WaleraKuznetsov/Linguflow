import { useEffect, useState } from 'react';
import { Loader2, Trophy, Users, Target } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api';
import { GAME_BY_ID, LEGACY_GAME_TITLES } from '@/games/meta';
import { categoryLabel } from '@/games/categories';

export default function StudentResultsView() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [heatmap, setHeatmap] = useState({ categories: [], terms: [] });

  useEffect(() => {
    let mounted = true;
    Promise.all([
      api.get('/teacher/results?limit=100'),
      api.get('/teacher/heatmap'),
    ])
      .then(([results, mapData]) => {
        if (mounted) {
          setRows(results);
          setHeatmap(mapData);
        }
      })
      .catch((err) => {
        if (mounted) setError(err.message);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const uniqueStudents = new Set(rows.map((row) => row.user_id)).size;
  const avgPercent = rows.length
    ? Math.round(
        rows.reduce(
          (sum, row) => sum + (row.total ? (row.score / row.total) * 100 : 0),
          0,
        ) / rows.length,
      )
    : 0;
  const perfect = rows.filter((row) => row.total > 0 && row.score === row.total).length;

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="mb-8">
        <h1 className="text-4xl font-black text-foreground tracking-tight">
          Результаты студентов
        </h1>
        <p className="text-muted-foreground font-medium mt-1">
          Последние игровые сессии по вашим словарям
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Сессий', value: rows.length, icon: Trophy },
          { label: 'Студентов', value: uniqueStudents, icon: Users },
          { label: 'Средний результат', value: `${avgPercent}%`, icon: Target },
          { label: 'Идеальных', value: perfect, icon: Trophy },
        ].map((item) => (
          <Card key={item.label}>
            <CardContent className="py-4">
              <item.icon size={18} className="text-primary mb-2" />
              <p className="text-2xl font-black text-foreground">{item.value}</p>
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {item.label}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : error ? (
        <Card>
          <CardContent className="py-10 text-center text-destructive font-bold">
            {error}
          </CardContent>
        </Card>
      ) : rows.length === 0 ? (
        <Card className="text-center py-16">
          <CardContent>
            <Trophy size={48} className="mx-auto text-muted-foreground/30 mb-4" />
            <p className="font-bold text-muted-foreground">
              Пока нет результатов. Студенты ещё не проходили игры по вашим словарям.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-black">Последние 100 сессий</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/60">
                  <tr className="text-left">
                    <th className="p-3 font-bold">Студент</th>
                    <th className="p-3 font-bold">Словарь</th>
                    <th className="p-3 font-bold">Игра</th>
                    <th className="p-3 font-bold">Результат</th>
                    <th className="p-3 font-bold">Дата</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const game = GAME_BY_ID[row.game_type];
                    const percent = row.total
                      ? Math.round((row.score / row.total) * 100)
                      : 0;
                    return (
                      <tr key={row.id} className="border-t border-border">
                        <td className="p-3">
                          <p className="font-bold text-foreground">
                            {row.student_name || 'Студент'}
                          </p>
                          <p className="text-xs text-muted-foreground">{row.student_email}</p>
                        </td>
                        <td className="p-3 font-medium">{row.deck_title}</td>
                        <td className="p-3">
                          <Badge variant="secondary" className="font-bold">
                            {game?.title || LEGACY_GAME_TITLES[row.game_type] || row.game_type}
                          </Badge>
                        </td>
                        <td className="p-3">
                          <span
                            className={`font-black ${
                              percent >= 80
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : percent >= 50
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-destructive'
                            }`}
                          >
                            {row.score}/{row.total}
                          </span>
                          <span className="text-xs text-muted-foreground ml-1">({percent}%)</span>
                        </td>
                        <td className="p-3 text-xs text-muted-foreground font-medium">
                          {new Date(row.created_at).toLocaleString('ru-RU')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {(heatmap.categories.length > 0 || heatmap.terms.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg font-black">Точность по темам</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {heatmap.categories
                .map((item) => ({
                  ...item,
                  percent: item.total
                    ? Math.round((item.correct / item.total) * 100)
                    : 0,
                }))
                .sort((a, b) => a.percent - b.percent)
                .map((item) => (
                  <div key={item.category}>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span className="text-foreground">
                        {categoryLabel(item.category, 'ru')}
                      </span>
                      <span className="text-muted-foreground">
                        {item.correct}/{item.total} · {item.percent}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className={
                          item.percent >= 70
                            ? 'h-full rounded-full bg-emerald-500'
                            : item.percent >= 40
                              ? 'h-full rounded-full bg-amber-500'
                              : 'h-full rounded-full bg-destructive'
                        }
                        style={{ width: `${item.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg font-black">Сложные термины</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {heatmap.terms.length === 0 ? (
                <p className="text-sm text-muted-foreground font-medium py-4">
                  Пока нет ошибок — студенты отлично справляются.
                </p>
              ) : (
                heatmap.terms.map((term) => (
                  <div
                    key={term.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border p-3"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-foreground truncate">{term.ru}</p>
                      <p className="text-xs text-muted-foreground font-medium truncate">
                        {term.zh ? `${term.zh} · ` : ''}
                        {term.deck_title}
                      </p>
                    </div>
                    <Badge variant="destructive" className="font-bold shrink-0">
                      {term.wrong} / {term.total} ошибок
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
