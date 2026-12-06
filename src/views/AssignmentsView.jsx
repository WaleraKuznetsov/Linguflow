import { useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Play,
  Users,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLanguage } from '@/context/LanguageContext';
import { GAMES, ARCADE_GAMES } from '@/games/meta';
import { api } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { cn } from '@/lib/utils';

function formatDate(value, lang) {
  if (!value) return null;
  return new Date(value).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'ru-RU', {
    day: 'numeric',
    month: 'long',
  });
}

export default function AssignmentsView({ onPlay }) {
  const { t, lang } = useLanguage();
  const toast = useToast();
  const [assignments, setAssignments] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [assignmentData, groupData] = await Promise.all([
        api.get('/assignments'),
        api.get('/groups'),
      ]);
      setAssignments(assignmentData);
      setGroups(groupData);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const joinGroup = async () => {
    if (!code.trim()) return;
    setJoining(true);
    setMessage('');
    setError('');
    try {
      const group = await api.post('/groups/join', { code: code.trim() });
      setMessage(`${t('assignments.joined')}: ${group.name}`);
      toast.success(`${t('assignments.joined')}: ${group.name}`);
      setCode('');
      await load();
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="mb-8">
        <h1 className="text-4xl font-black text-foreground tracking-tight">
          {t('assignments.title')}
        </h1>
        <p className="text-muted-foreground font-medium mt-1">
          {t('assignments.subtitle')}
        </p>
      </div>

      <Card className="mb-6">
        <CardContent className="py-5">
          <p className="font-black text-foreground mb-3 flex items-center gap-2">
            <Users size={18} className="text-primary" />
            {t('assignments.joinTitle')}
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder={t('assignments.joinPlaceholder')}
              className="h-11 rounded-xl flex-1 font-mono font-bold tracking-widest"
            />
            <Button
              onClick={joinGroup}
              disabled={joining || !code.trim()}
              className="h-11 px-6 rounded-xl font-bold bg-primary-gradient text-primary-foreground"
            >
              {joining ? <Loader2 size={16} className="animate-spin" /> : t('assignments.joinButton')}
            </Button>
          </div>
          {message && (
            <p className="mt-3 text-sm font-bold text-emerald-600 dark:text-emerald-400">
              {message}
            </p>
          )}
          {error && (
            <p className="mt-3 text-sm font-bold text-destructive">{error}</p>
          )}
          {groups.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-3">
              {groups.map((group) => (
                <Badge key={group.id} variant="secondary" className="font-bold">
                  <Users size={12} className="mr-1" />
                  {group.name}
                  {group.teacher_name ? ` · ${group.teacher_name}` : ''}
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : assignments.length === 0 ? (
        <Card className="text-center py-16">
          <CardContent>
            <ClipboardList size={56} className="mx-auto text-muted-foreground/30 mb-4" />
            <h3 className="text-xl font-black text-foreground mb-2">
              {t('assignments.noAssignments')}
            </h3>
            <p className="text-muted-foreground font-medium">
              {t('assignments.noAssignmentsDesc')}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {assignments.map((assignment) => {
            const percent = Math.min(
              100,
              Math.round((assignment.games / assignment.required_games) * 100),
            );
            const due = formatDate(assignment.due_at, lang);
            const gameIds =
              assignment.game_types?.length > 0
                ? assignment.game_types
                : [...ARCADE_GAMES, ...GAMES].map((game) => game.id);
            const games = gameIds
              .map((id) => [...ARCADE_GAMES, ...GAMES].find((game) => game.id === id))
              .filter(Boolean);
            const overdue =
              assignment.due_at &&
              !assignment.completed &&
              new Date(assignment.due_at) < new Date();
            return (
              <Card
                key={assignment.id}
                className={cn(
                  'border-2',
                  assignment.completed
                    ? 'border-emerald-400/60 bg-emerald-500/5'
                    : 'border-border',
                )}
              >
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        {assignment.group_name}
                      </p>
                      <h3 className="text-xl font-black text-foreground leading-tight">
                        {assignment.title}
                      </h3>
                      <p className="text-sm text-muted-foreground font-medium mt-1">
                        {assignment.deck_title}
                        {assignment.deck_level ? ` · ${assignment.deck_level}` : ''}
                      </p>
                    </div>
                    {assignment.completed ? (
                      <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                        <CheckCircle2 size={12} className="mr-1" />
                        {t('assignments.completed')}
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="font-bold">
                        {t('assignments.inProgress')}
                      </Badge>
                    )}
                  </div>

                  {assignment.description && (
                    <p className="text-sm text-muted-foreground font-medium">
                      {assignment.description}
                    </p>
                  )}

                  <div>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span className="text-foreground">
                        {t('assignments.progress')}: {Math.min(assignment.games, assignment.required_games)} / {assignment.required_games}
                      </span>
                      <span className="text-muted-foreground">{percent}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all',
                          assignment.completed ? 'bg-emerald-500' : 'bg-primary',
                        )}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {games.map((game) => (
                      <button
                        key={game.id}
                        type="button"
                        onClick={() => onPlay(assignment.deck_id, game.id)}
                        className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-bold text-foreground transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:bg-primary/5 hover:shadow-sm active:translate-y-0 active:scale-[0.98]"
                      >
                        {lang === 'zh' ? game.titleZh || game.title : game.title}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span
                      className={cn(
                        'text-xs font-bold flex items-center gap-1',
                        overdue ? 'text-destructive' : 'text-muted-foreground',
                      )}
                    >
                      <CalendarClock size={14} />
                      {due ? `${t('assignments.due')}: ${due}` : t('assignments.noDue')}
                    </span>
                    <Button
                      onClick={() => onPlay(assignment.deck_id, games[0]?.id)}
                      className="h-10 px-4 rounded-xl font-bold bg-primary-gradient text-primary-foreground shadow-md transition-all hover:-translate-y-0.5 hover:shadow-lg hover:brightness-105 active:translate-y-0 active:scale-[0.98]"
                    >
                      <Play size={15} className="mr-1.5" />
                      {t('assignments.play')}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
