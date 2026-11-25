import { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { generateQuestions } from '@/lib/games/generators';
import { api } from '@/lib/api';
import { GAME_BY_ID, DIAGNOSTIC_META } from './meta';
import CaseGame from './CaseGame';
import StressGame from './StressGame';
import HanziGame from './HanziGame';
import AspectGame from './AspectGame';
import OrthoGame from './OrthoGame';
import SentenceGame from './SentenceGame';
import NumeralGame from './NumeralGame';
import ListeningGame from './ListeningGame';
import PairsGame from './PairsGame';
import FindErrorGame from './FindErrorGame';
import DiagnosticGame from './DiagnosticGame';

const COMPONENTS = {
  case: CaseGame,
  stress: StressGame,
  hanzi: HanziGame,
  aspect: AspectGame,
  ortho: OrthoGame,
  sentence: SentenceGame,
  numeral: NumeralGame,
  listening: ListeningGame,
  pairs: PairsGame,
  errorfind: FindErrorGame,
  diagnostic: DiagnosticGame,
};

export default function GameRunner({ gameId, deck, onExit, onRestart }) {
  const meta = GAME_BY_ID[gameId] || (gameId === 'diagnostic' ? DIAGNOSTIC_META : null);
  const Component = COMPONENTS[gameId];
  const [profile, setProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(true);

  useEffect(() => {
    let mounted = true;
    api
      .get(`/games/profile${deck?.id ? `?deckId=${deck.id}` : ''}`)
      .then((data) => {
        if (mounted) setProfile(data);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoadingProfile(false);
      });
    return () => {
      mounted = false;
    };
  }, [deck?.id]);

  const questions = useMemo(
    () =>
      loadingProfile
        ? []
        : generateQuestions(
            gameId,
            deck?.terms || [],
            gameId === 'diagnostic' ? 12 : 10,
            profile,
          ),
    [loadingProfile, profile, gameId, deck?.terms],
  );

  if (!meta || !Component || !deck) return null;

  if (loadingProfile) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <Component
      deck={deck}
      questions={questions}
      onExit={onExit}
      onRestart={onRestart}
    />
  );
}
