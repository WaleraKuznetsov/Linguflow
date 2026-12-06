import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Copy,
  Loader2,
  Plus,
  Trash2,
  Users,
  BookOpen,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { api } from '@/lib/api';
import { useConfirm } from '@/context/ConfirmContext';
import { useToast } from '@/context/ToastContext';
import { GAMES, ARCADE_GAMES } from '@/games/meta';
import { cn } from '@/lib/utils';

function formatDate(value) {
  if (!value) return 'без срока';
  return new Date(value).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function GroupsView({ decks }) {
  const confirm = useConfirm();
  const toast = useToast();
  const [groups, setGroups] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [isAssignmentOpen, setIsAssignmentOpen] = useState(false);
  const [assignment, setAssignment] = useState({
    deckId: '',
    title: '',
    description: '',
    requiredGames: 2,
    gameTypes: [...ARCADE_GAMES, ...GAMES].map((game) => game.id),
    dueAt: '',
  });
  const [copied, setCopied] = useState(false);

  const loadGroups = async () => {
    setLoading(true);
    try {
      const data = await api.get('/groups');
      setGroups(data);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadDetail = async (groupId) => {
    try {
      const data = await api.get(`/groups/${groupId}`);
      setDetail(data);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadGroups();
  }, []);

  const openGroup = (groupId) => {
    setSelectedId(groupId);
    loadDetail(groupId);
  };

  const createGroup = async () => {
    if (!groupName.trim()) return;
    try {
      const group = await api.post('/groups', { name: groupName.trim() });
      setGroupName('');
      setIsCreateOpen(false);
      await loadGroups();
      openGroup(group.id);
      toast.success('Группа создана');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    }
  };

  const deleteGroup = async (groupId, groupName) => {
    const ok = await confirm({
      title: 'Удалить группу?',
      description: `Группа «${groupName}» и все её задания будут удалены. Студенты потеряют доступ к заданиям, но их аккаунты сохранятся.`,
      confirmLabel: 'Удалить группу',
    });
    if (!ok) return;
    try {
      await api.del(`/groups/${groupId}`);
      setSelectedId(null);
      setDetail(null);
      await loadGroups();
      toast.success('Группа удалена');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    }
  };

  const createAssignment = async () => {
    if (!assignment.deckId || !assignment.title.trim()) return;
    try {
      await api.post(`/groups/${selectedId}/assignments`, {
        deckId: Number(assignment.deckId),
        title: assignment.title.trim(),
        description: assignment.description.trim(),
        requiredGames: Number(assignment.requiredGames) || 1,
        gameTypes: assignment.gameTypes,
        dueAt: assignment.dueAt || null,
      });
      setAssignment({
        deckId: '',
        title: '',
        description: '',
        requiredGames: 2,
        gameTypes: [...ARCADE_GAMES, ...GAMES].map((game) => game.id),
        dueAt: '',
      });
      setIsAssignmentOpen(false);
      await loadDetail(selectedId);
      toast.success('Задание создано');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    }
  };

  const deleteAssignment = async (assignmentId, title) => {
    const ok = await confirm({
      title: 'Удалить задание?',
      description: `Задание «${title}» будет удалено. Прогресс студентов по нему перестанет отображаться.`,
      confirmLabel: 'Удалить задание',
    });
    if (!ok) return;
    try {
      await api.del(`/groups/${selectedId}/assignments/${assignmentId}`);
      await loadDetail(selectedId);
      toast.success('Задание удалено');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    }
  };

  const copyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success('Код скопирован');
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard может быть недоступен
    }
  };

  if (selectedId && detail) {
    const { group, members, assignments } = detail;
    return (
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-5xl mx-auto">
        <Button
          onClick={() => {
            setSelectedId(null);
            setDetail(null);
          }}
          variant="ghost"
          className="mb-6 text-muted-foreground font-bold hover:text-foreground hover:bg-accent"
        >
          <ArrowLeft size={18} className="mr-2" />
          К группам
        </Button>

        <Card className="mb-6">
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="w-14 h-14 rounded-2xl bg-accent text-primary flex items-center justify-center shrink-0">
                  <Users size={28} />
                </div>
                <div>
                  <h1 className="text-3xl font-black text-foreground tracking-tight">
                    {group.name}
                  </h1>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <Badge variant="secondary" className="font-bold">
                      {members.length} студентов
                    </Badge>
                    <button
                      type="button"
                      onClick={() => copyCode(group.join_code)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 text-primary px-3 py-1 text-sm font-black tracking-widest transition-all hover:-translate-y-0.5 hover:bg-primary/20 hover:shadow-sm active:translate-y-0"
                    >
                      <Copy size={14} />
                      {group.join_code}
                      {copied && <span className="text-xs font-bold">скопировано</span>}
                    </button>
                  </div>
                </div>
              </div>
              <Button
                onClick={() => setIsAssignmentOpen(true)}
                className="h-11 rounded-xl font-bold bg-primary-gradient text-primary-foreground"
              >
                <Plus size={18} className="mr-2" />
                Новое задание
              </Button>
            </div>
          </CardContent>
        </Card>

        {error && (
          <p className="mb-4 text-sm font-bold text-destructive bg-destructive/10 rounded-xl p-3">
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg font-black">Студенты группы</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {members.length === 0 ? (
                <p className="text-sm text-muted-foreground font-medium py-4">
                  Пока никто не присоединился. Передайте студентам код {group.join_code}.
                </p>
              ) : (
                members.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border p-3"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-foreground truncate">
                        {member.name || 'Студент'}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {member.email}
                      </p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <Badge variant="outline" className="font-bold">
                        {member.games} игр
                      </Badge>
                      <Badge className="font-bold">{member.points} очков</Badge>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg font-black">Задания</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {assignments.length === 0 ? (
                <p className="text-sm text-muted-foreground font-medium py-4">
                  Заданий пока нет. Создайте первое задание по словарю.
                </p>
              ) : (
                assignments.map((item) => {
                  const completedCount = (item.completions || []).filter(
                    (completion) => completion.completed,
                  ).length;
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-border p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-black text-foreground">{item.title}</p>
                          <p className="text-xs text-muted-foreground font-medium flex items-center gap-1.5 mt-0.5">
                            <BookOpen size={13} /> {item.deck_title}
                            <CalendarClock size={13} className="ml-1" />
                            {formatDate(item.due_at)}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => deleteAssignment(item.id, item.title)}
                          aria-label="Удалить задание"
                          className="shrink-0 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 size={16} />
                        </Button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant="secondary" className="font-bold">
                          {completedCount}/{members.length} выполнили
                        </Badge>
                        <Badge variant="outline" className="font-bold">
                          нужно игр: {item.required_games}
                        </Badge>
                        {(item.game_types || []).map((gameId) => {
                          const game = GAMES.find((entry) => entry.id === gameId);
                          return (
                            <Badge key={gameId} variant="secondary" className="font-bold">
                              {game?.title || gameId}
                            </Badge>
                          );
                        })}
                      </div>
                      {item.completions && item.completions.length > 0 && (
                        <div className="space-y-1 pt-1">
                          {item.completions.map((completion) => {
                            const member = members.find(
                              (m) => Number(m.id) === Number(completion.student_id),
                            );
                            return (
                              <div
                                key={completion.student_id}
                                className="flex items-center justify-between text-xs"
                              >
                                <span className="text-muted-foreground font-medium truncate">
                                  {member?.name || member?.email || 'Студент'}
                                </span>
                                <span
                                  className={cn(
                                    'font-bold',
                                    completion.completed
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-muted-foreground',
                                  )}
                                >
                                  {completion.completed && (
                                    <CheckCircle2 size={12} className="inline mr-1" />
                                  )}
                                  {Math.min(completion.games, item.required_games)} /{' '}
                                  {item.required_games}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>

        <div className="mt-6 flex justify-end">
          <Button
            variant="outline"
            onClick={() => deleteGroup(group.id, group.name)}
            className="rounded-xl font-bold text-muted-foreground hover:text-destructive"
          >
            <Trash2 size={16} className="mr-2" />
            Удалить группу
          </Button>
        </div>

        <Dialog open={isAssignmentOpen} onOpenChange={setIsAssignmentOpen}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="text-2xl font-black tracking-tight">
                Новое задание
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <select
                value={assignment.deckId}
                onChange={(event) =>
                  setAssignment((prev) => ({ ...prev, deckId: event.target.value }))
                }
                className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-medium outline-none focus:border-primary"
              >
                <option value="">Выберите словарь</option>
                {decks.map((deck) => (
                  <option key={deck.id} value={deck.id}>
                    {deck.title} ({deck.terms?.length || 0} терминов)
                  </option>
                ))}
              </select>
              <Input
                value={assignment.title}
                onChange={(event) =>
                  setAssignment((prev) => ({ ...prev, title: event.target.value }))
                }
                className="h-11 rounded-xl"
                placeholder="Название задания"
              />
              <Input
                value={assignment.description}
                onChange={(event) =>
                  setAssignment((prev) => ({ ...prev, description: event.target.value }))
                }
                className="h-11 rounded-xl"
                placeholder="Описание (опционально)"
              />
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">
                    Сколько игр
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={20}
                    value={assignment.requiredGames}
                    onChange={(event) =>
                      setAssignment((prev) => ({
                        ...prev,
                        requiredGames: event.target.value,
                      }))
                    }
                    className="h-11 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">
                    Дедлайн
                  </label>
                  <Input
                    type="date"
                    value={assignment.dueAt}
                    onChange={(event) =>
                      setAssignment((prev) => ({ ...prev, dueAt: event.target.value }))
                    }
                    className="h-11 rounded-xl"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-muted-foreground uppercase">
                    Какие игры
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setAssignment((prev) => ({
                          ...prev,
                          gameTypes: [...ARCADE_GAMES, ...GAMES].map((game) => game.id),
                        }))
                      }
                      className="text-xs font-bold text-primary hover:underline"
                    >
                      Все
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setAssignment((prev) => ({ ...prev, gameTypes: [] }))
                      }
                      className="text-xs font-bold text-muted-foreground hover:text-foreground hover:underline"
                    >
                      Снять
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl border border-border p-3">
                  {[...ARCADE_GAMES, ...GAMES].map((game) => {
                    const checked = assignment.gameTypes.includes(game.id);
                    return (
                      <label
                        key={game.id}
                        className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium transition-colors hover:bg-accent"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(event) =>
                            setAssignment((prev) => ({
                              ...prev,
                              gameTypes: event.target.checked
                                ? [...prev.gameTypes, game.id]
                                : prev.gameTypes.filter((id) => id !== game.id),
                            }))
                          }
                          className="h-4 w-4 accent-[var(--primary)]"
                        />
                        <span>{game.title}</span>
                      </label>
                    );
                  })}
                </div>
                {assignment.gameTypes.length === 0 && (
                  <p className="text-xs font-bold text-destructive">
                    Выберите хотя бы одну игру
                  </p>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setIsAssignmentOpen(false)}
                className="h-12 rounded-xl font-bold"
              >
                Отмена
              </Button>
              <Button
                onClick={createAssignment}
                disabled={
                  !assignment.deckId ||
                  !assignment.title.trim() ||
                  assignment.gameTypes.length === 0
                }
                className="h-12 px-8 rounded-xl font-bold bg-primary-gradient text-primary-foreground"
              >
                Создать
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-4xl font-black text-foreground tracking-tight">Группы</h1>
          <p className="text-muted-foreground font-medium mt-1">
            Классы, коды присоединения и задания для студентов
          </p>
        </div>
        <Button
          onClick={() => setIsCreateOpen(true)}
          className="h-12 px-6 rounded-xl font-bold bg-primary-gradient text-primary-foreground"
        >
          <Plus size={20} className="mr-2" />
          Создать группу
        </Button>
      </div>

      {error && (
        <p className="mb-4 text-sm font-bold text-destructive bg-destructive/10 rounded-xl p-3">
          {error}
        </p>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : groups.length === 0 ? (
        <Card className="text-center py-16">
          <CardContent>
            <Users size={56} className="mx-auto text-muted-foreground/30 mb-4" />
            <h3 className="text-xl font-black text-foreground mb-2">Групп пока нет</h3>
            <p className="text-muted-foreground font-medium mb-6">
              Создайте группу и передайте студентам код присоединения
            </p>
            <Button
              onClick={() => setIsCreateOpen(true)}
              className="bg-primary-gradient text-primary-foreground"
            >
              <Plus size={18} className="mr-2" />
              Создать группу
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {groups.map((group) => (
            <Card
              key={group.id}
              className="hover:border-primary/40 hover:shadow-md transition-all"
            >
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-accent text-primary flex items-center justify-center">
                    <Users size={24} />
                  </div>
                  <Badge variant="secondary" className="font-black tracking-widest">
                    {group.join_code}
                  </Badge>
                </div>
                <div>
                  <h3 className="text-xl font-black text-foreground">{group.name}</h3>
                  <p className="text-sm text-muted-foreground font-medium">
                    {group.members_count} студентов · {group.assignments_count} заданий
                  </p>
                </div>
                <Button
                  onClick={() => openGroup(group.id)}
                  className="w-full h-11 rounded-xl font-bold bg-primary-gradient text-primary-foreground"
                >
                  Открыть группу
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black tracking-tight">
              Новая группа
            </DialogTitle>
          </DialogHeader>
          <div className="py-2">
            <Input
              autoFocus
              value={groupName}
              onChange={(event) => setGroupName(event.target.value)}
              className="h-12 rounded-xl"
              placeholder="Например: ИТ-11, группа B1"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsCreateOpen(false)}
              className="h-12 rounded-xl font-bold"
            >
              Отмена
            </Button>
            <Button
              onClick={createGroup}
              disabled={!groupName.trim()}
              className="h-12 px-8 rounded-xl font-bold bg-primary-gradient text-primary-foreground"
            >
              Создать
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
