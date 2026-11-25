import { useState, useEffect } from 'react';
import { BarChart3, TrendingUp, Brain, Layers, RefreshCw, BookOpen, Gamepad2 } from 'lucide-react';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { fetchStatistics, fetchProgressStats } from '@/lib/db';
import { useLanguage } from '@/context/LanguageContext';

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-xl px-4 py-3 shadow-xl">
      <p className="text-sm font-bold text-foreground mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-xs font-medium" style={{ color: p.color }}>
          {p.name}: {p.value}
        </p>
      ))}
    </div>
  );
};

const StatsView = ({ userId, decksCount, totalCards }) => {
  const { t, lang } = useLanguage();
  const [stats, setStats] = useState([]);
  const [progressStats, setProgressStats] = useState({ total: 0, learned: 0, dueToday: 0, avgEase: 0 });
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState(7);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const [statsData, progressData] = await Promise.all([
          fetchStatistics(userId, period),
          fetchProgressStats(userId)
        ]);
        setStats(statsData);
        setProgressStats(progressData);
      } catch (err) {
        console.error('Error loading stats:', err);
      } finally {
        setLoading(false);
      }
    };

    if (userId) loadData();
  }, [userId, period]);

  const totalLearned = stats.reduce((sum, s) => sum + s.cards_learned, 0);
  const totalReviewed = stats.reduce((sum, s) => sum + s.cards_reviewed, 0);
  const totalGames = stats.reduce((sum, s) => sum + (s.games_played || 0), 0);
  const totalPoints = stats.reduce((sum, s) => sum + (s.game_points || 0), 0);
  const streak = calculateStreak(stats);
  const localizedStats = stats.map((item) => ({
    ...item,
    day: new Date(`${item.date}T00:00:00`).toLocaleDateString(
      lang === 'zh' ? 'zh-CN' : 'ru-RU',
      { weekday: 'short', day: 'numeric' },
    ),
  }));

  const summaryCards = [
    { label: t('stats.dictionaries'), value: decksCount, icon: Layers, color: 'text-primary' },
    { label: t('stats.terms'), value: totalCards, icon: BookOpen, color: 'text-primary' },
    { label: t('stats.learned'), value: progressStats.learned, icon: TrendingUp, color: 'text-emerald-500 dark:text-emerald-400' },
    { label: t('stats.review'), value: progressStats.dueToday, icon: RefreshCw, color: 'text-amber-500 dark:text-amber-400' },
    { label: t('stats.streak'), value: streak, icon: Brain, color: 'text-primary' }
  ];

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="mb-8">
        <h2 className="text-3xl font-black text-foreground tracking-tight">{t('stats.title')}</h2>
        <p className="text-muted-foreground font-medium mt-1">{t('stats.subtitle')}</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-8">
        {summaryCards.map(card => (
          <Card key={card.label} className="shadow-sm">
            <CardContent className="py-5 text-center">
              <card.icon size={24} className={cn("mx-auto mb-2", card.color)} />
              <div className="text-2xl font-black text-foreground">{card.value}</div>
              <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider mt-1">{card.label}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {totalGames > 0 && (
        <Card className="mb-6 border-primary/20 bg-primary/5 shadow-sm">
          <CardContent className="py-4 flex flex-wrap items-center gap-x-6 gap-y-2">
            <div className="flex items-center gap-2">
              <Gamepad2 size={20} className="text-primary" />
              <span className="text-sm font-bold text-muted-foreground">{t('stats.gamesPeriod')}:</span>
              <span className="text-lg font-black text-foreground">{totalGames}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-muted-foreground">{t('stats.points')}:</span>
              <span className="text-lg font-black text-primary">{totalPoints}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Period Selector */}
      <div className="flex gap-2 mb-6">
        {[7, 14, 30].map(days => (
          <Button
            key={days}
            onClick={() => setPeriod(days)}
            variant={period === days ? 'default' : 'outline'}
            size="sm"
            className="rounded-xl font-bold"
          >
            {days} {t('stats.days')}
          </Button>
        ))}
      </div>

      {loading ? (
        <Card className="py-16 text-center">
          <CardContent>
            <p className="text-muted-foreground font-medium">{t('stats.loading')}</p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* AreaChart — Изученные и повторённые карточки */}
          <Card className="mb-6 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg font-black">{t('stats.activity')}</CardTitle>
              <CardDescription>{t('stats.activityDesc')} · {t('stats.periodDesc', { days: period })}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-64 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={localizedStats}>
                    <defs>
                      <linearGradient id="learnedGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--color-primary)" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="var(--color-primary)" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="reviewedGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--color-chart-3)" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="var(--color-chart-3)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Area type="monotone" dataKey="cards_learned" name={t('stats.learnedLabel')} stroke="var(--color-primary)" fill="url(#learnedGradient)" strokeWidth={2} />
                    <Area type="monotone" dataKey="cards_reviewed" name={t('stats.reviewedLabel')} stroke="var(--color-chart-3)" fill="url(#reviewedGradient)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* BarChart — По дням */}
          <Card className="mb-6 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg font-black">{t('stats.cardsByDay')}</CardTitle>
              <CardDescription>{t('stats.cardsByDayDesc')}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-48 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={localizedStats}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="cards_learned" name={t('stats.learnedLabel')} fill="var(--color-primary)" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="cards_reviewed" name={t('stats.reviewedLabel')} fill="var(--color-chart-3)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Bottom Row: PieChart + Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg font-black">{t('stats.avgInterval')}</CardTitle>
                <CardDescription>{t('stats.avgIntervalDesc')}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-center h-48">
                  <div className="text-center">
                    <div className="text-5xl font-black text-primary mb-2">
                      {progressStats.avgEase > 0 ? progressStats.avgEase.toFixed(1) : '—'}
                    </div>
                    <p className="text-sm text-muted-foreground font-medium">
                      {progressStats.avgEase >= 2.5 ? t('stats.memoryExcellent') :
                       progressStats.avgEase >= 2.0 ? t('stats.memoryGood') :
                       progressStats.avgEase > 0 ? t('stats.memoryMore') : t('stats.memoryStart')}
                    </p>
                    <div className="mt-4 w-full bg-muted rounded-full h-3 overflow-hidden">
                      <div
                        className="h-full bg-primary-gradient rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, (progressStats.avgEase / 3) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg font-black">{t('stats.totalProgress')}</CardTitle>
                <CardDescription>{t('stats.totalProgressDesc')}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6 py-4">
                  <div>
                    <div className="flex justify-between mb-2">
                      <span className="text-sm font-bold text-foreground">{t('stats.learnedLabel')}</span>
                      <Badge variant="secondary" className="font-bold">{totalLearned}</Badge>
                    </div>
                    <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
                      <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${totalCards > 0 ? Math.min(100, (totalLearned / totalCards) * 100) : 0}%` }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between mb-2">
                      <span className="text-sm font-bold text-foreground">{t('stats.reviewedLabel')}</span>
                      <Badge variant="secondary" className="font-bold">{totalReviewed}</Badge>
                    </div>
                    <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
                      <div className="h-full bg-chart-3 rounded-full transition-all" style={{ width: `${totalCards > 0 ? Math.min(100, (totalReviewed / totalCards) * 100) : 0}%` }} />
                    </div>
                  </div>
                  <div className="pt-2 border-t border-border">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <BarChart3 size={16} />
                      <span className="text-sm font-medium">
                        {totalCards > 0
                          ? t('stats.percentDone', {
                              percent: Math.round(
                                ((totalLearned + totalReviewed) / totalCards) * 100,
                              ),
                            })
                          : t('stats.startLearning')
                        }
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
};

function calculateStreak(stats) {
  let streak = 0;
  const today = new Date().toISOString().split('T')[0];

  const sorted = [...stats].reverse();
  for (const s of sorted) {
    if (s.cards_learned > 0 || s.cards_reviewed > 0) {
      streak++;
    } else if (s.date < today) {
      break;
    }
  }
  return streak;
}

export default StatsView;
