import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookMarked,
  BookOpen,
  ClipboardList,
  CheckCircle2,
  Gamepad2,
  Info,
  Languages,
  Layers,
  Loader2,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
  User,
  Users,
} from 'lucide-react';

import { useAuth } from '@/context/AuthContext';
import { useDecks } from '@/context/DecksContext';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import { useToast } from '@/context/ToastContext';
import AuthScreen from '@/components/AuthScreen';
import Flashcard from '@/components/Flashcard';
import MobileNav from '@/components/MobileNav';
import MobileBottomNav from '@/components/MobileBottomNav';
import StatsView from '@/components/StatsView';
import AchievementsView from '@/components/AchievementsView';
import EditProfileDialog from '@/components/EditProfileDialog';

import GameHub from '@/games/GameHub';
import GameRunner from '@/games/GameRunner';
import { ARCADE_BY_ID } from '@/games/meta';
import FlashcardsView from '@/views/FlashcardsView';
import DictionariesView from '@/views/DictionariesView';
import ProfileView from '@/views/ProfileView';
import AboutView from '@/views/AboutView';
import StudentResultsView from '@/views/teacher/StudentResultsView';
import GroupsView from '@/views/teacher/GroupsView';
import AssignmentsView from '@/views/AssignmentsView';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  fetchProfile,
  upsertProfile,
  incrementStatistics,
} from '@/lib/db';

const STUDENT_NAV = [
  { id: 'games', icon: Gamepad2, labelKey: 'nav.games' },
  { id: 'assignments', icon: ClipboardList, labelKey: 'nav.assignments' },
  { id: 'dictionaries', icon: BookOpen, labelKey: 'nav.dictionaries' },
  { id: 'cards', icon: Layers, labelKey: 'nav.cards' },
  { id: 'stats', icon: BarChart3, labelKey: 'nav.stats' },
  { id: 'profile', icon: User, labelKey: 'nav.profile' },
  { id: 'about', icon: Info, labelKey: 'nav.about' },
];

const TEACHER_NAV = [
  { id: 'games', icon: Gamepad2, labelKey: 'nav.games' },
  { id: 'groups', icon: Users, labelKey: 'nav.groups' },
  { id: 'dictionaries', icon: BookOpen, labelKey: 'nav.dictionaries' },
  { id: 'cards', icon: Layers, labelKey: 'nav.cards' },
  { id: 'stats', icon: BarChart3, labelKey: 'nav.stats' },
  { id: 'teacher-results', icon: Users, labelKey: 'nav.results' },
  { id: 'profile', icon: User, labelKey: 'nav.profile' },
  { id: 'about', icon: Info, labelKey: 'nav.about' },
];

export default function App() {
  const { user, loading, signOut } = useAuth();
  const {
    decks,
    loading: decksLoading,
    createDeck,
    deleteDeck,
    rateCard,
    fetchDueCardsForDeck,
  } = useDecks();
  const { theme, toggleTheme } = useTheme();
  const { t, lang, toggleLang } = useLanguage();
  const toast = useToast();

  const [view, setView] = useState('games');
  const [selectedDeckId, setSelectedDeckId] = useState(null);
  const [activeGame, setActiveGame] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [manageDeckId, setManageDeckId] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);

  const [studyDeckId, setStudyDeckId] = useState(null);
  const [studyMode, setStudyMode] = useState('all');
  const [studyCards, setStudyCards] = useState([]);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [cardsRated, setCardsRated] = useState(0);
  const [studyStartTime, setStudyStartTime] = useState(null);
  const [cardStartTime, setCardStartTime] = useState(null);
  const [studyDuration, setStudyDuration] = useState(0);

  const navItems = (user?.role === 'teacher' ? TEACHER_NAV : STUDENT_NAV).map(
    (item) => ({ ...item, label: t(item.labelKey) }),
  );

  const termWord = (count) => {
    if (lang === 'zh') return t('cards.term');
    if (count === 1) return t('cards.term');
    if (count < 5) return t('cards.terms2');
    return t('cards.terms5');
  };

  const selectedDeck = decks.find((deck) => deck.id === selectedDeckId) || decks[0];
  const studyDeck = decks.find((deck) => deck.id === studyDeckId);
  const isPlaying = Boolean(
    view === 'games' && activeGame && selectedDeck && ARCADE_BY_ID[activeGame],
  );

  useEffect(() => {
    if (!user) return;
    fetchProfile().then((data) => setProfile(data));
  }, [user]);


  const navigate = (nextView) => {
    setActiveGame(null);
    if (nextView !== 'dictionaries') setManageDeckId(null);
    setView(nextView);
  };

  const handleSaveProfile = async (updates) => {
    const { data, error } = await upsertProfile(user.id, updates);
    if (error) {
      toast.error(error);
      return;
    }
    if (data) setProfile(data);
    toast.success(t('toast.saved'));
  };

  const startStudy = async (deckId, mode) => {
    const deck = decks.find((item) => item.id === deckId);
    if (!deck) return;

    const startTime = Date.now();
    const cards =
      mode === 'review'
        ? await fetchDueCardsForDeck(deckId)
        : [...(deck.terms || [])].sort(() => Math.random() - 0.5);

    setStudyDeckId(deckId);
    setStudyMode(mode);
    setStudyCards(cards);
    setCurrentCardIndex(0);
    setCardsRated(0);
    setStudyStartTime(startTime);
    setCardStartTime(startTime);
    setStudyDuration(0);
    setView('study');
  };

  const handleRate = async (rating) => {
    const card = studyCards[currentCardIndex];
    if (!card) return;

    const now = Date.now();
    const timeSpentSec = cardStartTime ? Math.round((now - cardStartTime) / 1000) : 0;

    await rateCard(card.id, rating);

    if (timeSpentSec > 0) {
      const minutes = Math.max(1, Math.round(timeSpentSec / 60));
      await incrementStatistics(user.id, 'time_spent_minutes', minutes);
    }

    setCardsRated((prev) => prev + 1);
    setCardStartTime(now);

    if (currentCardIndex < studyCards.length - 1) {
      setCurrentCardIndex((index) => index + 1);
    } else if (studyStartTime) {
      setStudyDuration(Math.round((now - studyStartTime) / 60000));
    }
  };

  const isStudyComplete =
    studyCards.length > 0 &&
    cardsRated >= studyCards.length &&
    currentCardIndex >= studyCards.length - 1;

  const startGame = (gameId) => {
    setActiveGame(gameId);
    setAttempt((value) => value + 1);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) return <AuthScreen />;

  return (
    <div className="flex min-h-screen bg-background font-sans">
      <aside
        className={cn(
          'w-72 bg-card border-r border-border flex-col p-6 lg:h-screen lg:sticky lg:top-0 shrink-0 shadow-lg overflow-y-auto custom-scrollbar',
          isPlaying ? 'hidden' : 'hidden lg:flex',
        )}
      >
        <div className="flex items-center gap-3 mb-10 px-2">
          <div className="w-12 h-12 bg-primary-gradient rounded-xl flex items-center justify-center shadow-lg">
            <BookOpen className="text-primary-foreground w-7 h-7" strokeWidth={2.5} />
          </div>
          <div>
            <span className="font-black text-xl tracking-tight text-foreground block leading-none">
              LinguFlow
            </span>
            <span className="text-[11px] font-bold text-muted-foreground">
              {t('app.tagline')}
            </span>
          </div>
        </div>

        <nav className="flex-1 space-y-2">
          {navItems.map((item) => (
            <Button
              key={item.id}
              onClick={() => navigate(item.id)}
              variant={view === item.id ? 'default' : 'ghost'}
              className={cn(
                'w-full justify-start gap-3 h-12 rounded-xl font-bold transition-all duration-300',
                view === item.id
                  ? 'bg-primary-gradient text-primary-foreground shadow-lg'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <item.icon size={20} />
              {item.label}
            </Button>
          ))}
        </nav>

        <div className="mt-auto pt-6 border-t border-border space-y-2">
          <div className="rounded-xl bg-accent/60 p-3 mb-2">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {user.role === 'teacher' ? t('common.teacher') : t('common.student')}
            </p>
            <p className="text-sm font-black text-foreground truncate">
              {profile?.username || user.name || user.email}
            </p>
          </div>
          <Button
            onClick={toggleLang}
            variant="ghost"
            className="w-full justify-start gap-3 h-12 text-muted-foreground hover:text-foreground hover:bg-accent"
          >
            <Languages size={20} />
            {lang === 'ru' ? '中文' : 'Русский'}
          </Button>
          <Button
            onClick={toggleTheme}
            variant="ghost"
            className="w-full justify-start gap-3 h-12 text-muted-foreground hover:text-foreground hover:bg-accent"
          >
            {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
            {theme === 'dark' ? t('common.lightTheme') : t('common.darkTheme')}
          </Button>
          <Button
            onClick={() => signOut()}
            variant="ghost"
            className="w-full justify-start gap-3 h-12 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
          >
            <LogOut size={20} />
            {t('common.signOut')}
          </Button>
        </div>
      </aside>

      <main className={cn('flex-1 overflow-x-hidden custom-scrollbar', isPlaying ? 'h-[100dvh]' : 'min-h-screen')}>
        <header
          className={cn(
            'lg:hidden sticky top-0 z-40 bg-background/80 backdrop-blur-lg border-b border-border px-6 py-4 items-center justify-between',
            isPlaying ? 'hidden' : 'flex',
          )}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary-gradient rounded-xl flex items-center justify-center shadow-lg">
              <BookOpen className="text-primary-foreground w-6 h-6" strokeWidth={2.5} />
            </div>
            <span className="font-black text-lg text-foreground">LinguFlow</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleLang}
              className="h-10 w-10"
              title={lang === 'ru' ? '中文' : 'Русский'}
            >
              <Languages size={20} />
            </Button>
            <MobileNav
              view={view}
              setView={navigate}
              onLogout={() => signOut()}
              theme={theme}
              onToggleTheme={toggleTheme}
              items={navItems}
              lang={lang}
              onToggleLang={toggleLang}
            />
          </div>
        </header>

        <div
          className={cn(
            isPlaying
              ? 'h-full w-full'
              : 'max-w-6xl mx-auto px-5 py-8 lg:py-10 pb-28 lg:pb-10',
          )}
        >
          {decksLoading ? (
            <div className="flex items-center justify-center py-24">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : (
            <>
              {view === 'games' &&
                (activeGame && selectedDeck ? (
                  <GameRunner
                    key={`${activeGame}-${attempt}-${selectedDeck.id}`}
                    gameId={activeGame}
                    deck={selectedDeck}
                    onExit={() => setActiveGame(null)}
                    onRestart={() => setAttempt((value) => value + 1)}
                  />
                ) : (
                  <GameHub
                    decks={decks}
                    selectedDeckId={selectedDeck?.id}
                    onSelectDeck={setSelectedDeckId}
                    onPlay={startGame}
                    onDiagnostic={() => startGame('diagnostic')}
                  />
                ))}

              {view === 'assignments' && (
                <AssignmentsView
                  onPlay={(deckId, gameId = null) => {
                    setSelectedDeckId(deckId);
                    setActiveGame(gameId);
                    setAttempt((value) => value + 1);
                    setView('games');
                  }}
                />
              )}

              {view === 'groups' && user.role === 'teacher' && (
                <GroupsView
                  decks={decks.filter(
                    (deck) => Number(deck.owner_id) === Number(user.id),
                  )}
                />
              )}

              {view === 'dictionaries' && (
                <DictionariesView
                  key={`dictionaries-${manageDeckId || 'list'}`}
                  decks={decks}
                  user={user}
                  initialDeckId={manageDeckId}
                  onCreate={createDeck}
                  onDelete={deleteDeck}
                />
              )}

              {view === 'cards' && (
                <FlashcardsView
                  decks={decks}
                  user={user}
                  onCreate={createDeck}
                  onStudy={startStudy}
                  onReview={startStudy}
                  onManage={(deckId) => {
                    setManageDeckId(deckId);
                    setView('dictionaries');
                  }}
                  onDelete={deleteDeck}
                />
              )}

              {view === 'study' && studyDeck && (
                <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 flex flex-col items-center">
                  <div className="w-full flex justify-between items-center mb-8">
                    <Button
                      onClick={() => navigate('cards')}
                      variant="ghost"
                      className="text-muted-foreground font-bold hover:text-foreground hover:bg-accent"
                    >
                      <ArrowLeft size={20} className="mr-2" />
                      {t('cards.backToCards')}
                    </Button>
                    <div className="flex items-center gap-3">
                      <Badge
                        variant={studyMode === 'review' ? 'default' : 'secondary'}
                        className="font-bold px-4 py-1.5"
                      >
                        {studyMode === 'review' ? (
                          <><RefreshCw size={14} className="mr-1.5" /> {t('cards.reviewMode')}</>
                        ) : (
                          <><BookMarked size={14} className="mr-1.5" /> {t('cards.allCards')}</>
                        )}
                      </Badge>
                      <Card>
                        <CardContent className="px-5 py-2.5">
                          <span className="text-sm font-black text-muted-foreground uppercase tracking-widest">
                            {Math.min(currentCardIndex + 1, studyCards.length)} / {studyCards.length}
                          </span>
                        </CardContent>
                      </Card>
                    </div>
                  </div>

                  {isStudyComplete ? (
                    <Card className="w-full max-w-md text-center">
                      <CardContent className="py-14">
                        <div className="text-6xl mb-6">🎉</div>
                        <h2 className="text-2xl font-black text-foreground mb-2">
                          {t('cards.completeTitle')}
                        </h2>
                        <p className="text-muted-foreground font-medium mb-6">
                          {t('cards.completeDesc', {
                            count: cardsRated,
                            word: termWord(cardsRated),
                          })}
                        </p>
                        {studyDuration > 0 && (
                          <p className="text-sm text-muted-foreground bg-accent rounded-xl p-4 mb-6">
                            {t('cards.time', { minutes: studyDuration })}
                          </p>
                        )}
                        <Button
                          onClick={() => navigate('cards')}
                          className="bg-primary-gradient text-primary-foreground transition-all hover:-translate-y-0.5 hover:shadow-lg hover:brightness-105 active:translate-y-0"
                        >
                          {t('cards.backToCards')}
                        </Button>
                      </CardContent>
                    </Card>
                  ) : studyCards.length > 0 && studyCards[currentCardIndex] ? (
                    <Flashcard
                      key={studyCards[currentCardIndex].id}
                      card={studyCards[currentCardIndex]}
                      onRate={handleRate}
                    />
                  ) : (
                    <Card className="w-full max-w-md">
                      <CardContent className="py-12 text-center">
                        {studyMode === 'review' ? (
                          <>
                            <CheckCircle2 size={48} className="mx-auto text-primary mb-4" />
                            <p className="text-foreground font-bold text-lg mb-1">
                              {t('cards.everythingReviewed')}
                            </p>
                            <p className="text-muted-foreground font-medium mb-4">
                              {t('cards.everythingReviewedDesc')}
                            </p>
                            <Button
                              onClick={() => navigate('cards')}
                              variant="outline"
                              className="mt-2 transition-all hover:-translate-y-0.5 hover:shadow-md active:translate-y-0"
                            >
                              {t('cards.backToCards')}
                            </Button>
                          </>
                        ) : (
                          <>
                            <Layers size={48} className="mx-auto text-muted-foreground mb-4" />
                            <p className="text-muted-foreground font-bold text-lg">
                              {t('cards.emptyDeck')}
                            </p>
                            <Button
                              onClick={() => navigate('dictionaries')}
                              variant="outline"
                              className="mt-4 transition-all hover:-translate-y-0.5 hover:shadow-md active:translate-y-0"
                            >
                              {t('cards.toDictionaries')}
                            </Button>
                          </>
                        )}
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}

              {view === 'stats' && (
                <StatsView
                  userId={user.id}
                  decksCount={decks.length}
                  totalCards={decks.reduce(
                    (sum, deck) => sum + (deck.terms_count || deck.terms?.length || 0),
                    0,
                  )}
                />
              )}

              {view === 'profile' && (
                <ProfileView
                  user={user}
                  profile={profile}
                  onEditProfile={() => setIsEditProfileOpen(true)}
                  onAchievements={() => setView('achievements')}
                />
              )}

              {view === 'achievements' && (
                <div>
                  <Button
                    onClick={() => setView('profile')}
                    variant="ghost"
                    className="mb-4 text-muted-foreground font-bold hover:text-foreground hover:bg-accent"
                  >
                    <ArrowLeft size={18} className="mr-2" />
                    {t('profile.backToProfile')}
                  </Button>
                  <AchievementsView userId={user.id} />
                </div>
              )}

              {view === 'teacher-results' && user.role === 'teacher' && (
                <StudentResultsView />
              )}

              {view === 'about' && <AboutView />}
            </>
          )}
        </div>
      </main>

      <EditProfileDialog
        key={`${profile?.username || ''}-${profile?.avatar_style || ''}-${isEditProfileOpen}`}
        open={isEditProfileOpen}
        onOpenChange={setIsEditProfileOpen}
        profile={profile}
        email={user?.email}
        onSave={handleSaveProfile}
      />

      {!isPlaying && <MobileBottomNav view={view} setView={navigate} items={navItems} />}
    </div>
  );
}
