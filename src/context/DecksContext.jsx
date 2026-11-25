import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import {
  fetchDecks,
  fetchDeckTerms,
  createDeck as dbCreateDeck,
  updateDeck as dbUpdateDeck,
  deleteDeck as dbDeleteDeck,
  addCard as dbAddCard,
  updateCard as dbUpdateCard,
  deleteCard as dbDeleteCard,
  upsertCardProgress,
} from '@/lib/db';

const DecksContext = createContext({});

export const useDecks = () => {
  const context = useContext(DecksContext);
  if (!context) {
    throw new Error('useDecks must be used within DecksProvider');
  }
  return context;
};

function attachTerms(deck, terms) {
  return { ...deck, terms, cards: terms, terms_count: terms.length };
}

export const DecksProvider = ({ children }) => {
  const { user } = useAuth();
  const [decks, setDecks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDeckTerms = useCallback(async (deckId) => {
    try {
      return await fetchDeckTerms(deckId);
    } catch (err) {
      console.error('Error loading terms:', err.message);
      return [];
    }
  }, []);

  const loadDecks = useCallback(async () => {
    setLoading(true);
    try {
      const loaded = await fetchDecks();
      const withTerms = await Promise.all(
        loaded.map(async (deck) => attachTerms(deck, await loadDeckTerms(deck.id))),
      );
      setDecks(withTerms);
      setError(null);
    } catch (err) {
      console.error('Error loading decks:', err.message);
      setError(err.message);
      setDecks([]);
    } finally {
      setLoading(false);
    }
  }, [loadDeckTerms]);

  useEffect(() => {
    if (!user) {
      setDecks([]);
      setLoading(false);
      return;
    }
    loadDecks();
  }, [user, loadDecks]);

  const createDeck = async (title, description = '', options = {}) => {
    if (!user) return { error: 'Not authenticated' };
    const normalized =
      typeof options === 'string' ? { level: options } : options || {};
    const { data, error: createError } = await dbCreateDeck(
      user.id,
      title,
      description,
      normalized,
    );
    if (createError) return { error: createError };
    if (data) setDecks((prev) => [...prev, attachTerms(data, [])]);
    return { data };
  };

  const updateDeck = async (deckId, updates) => {
    const { data, error: updateError } = await dbUpdateDeck(deckId, updates);
    if (updateError) return { error: updateError };
    setDecks((prev) =>
      prev.map((deck) => (deck.id === deckId ? { ...deck, ...data } : deck)),
    );
    return { data };
  };

  const deleteDeck = async (deckId) => {
    const { error: deleteError } = await dbDeleteDeck(deckId);
    if (deleteError) return { error: deleteError };
    setDecks((prev) => prev.filter((deck) => deck.id !== deckId));
    return { success: true };
  };

  const refreshDeck = async (deckId) => {
    const terms = await loadDeckTerms(deckId);
    setDecks((prev) =>
      prev.map((deck) => (deck.id === deckId ? attachTerms(deck, terms) : deck)),
    );
    return terms;
  };

  const addCard = async (deckId, front, back, extra = {}) => {
    if (!user) return { error: 'Not authenticated' };
    const { data, error: addError } = await dbAddCard(deckId, front, back, extra);
    if (addError) return { error: addError };
    if (data) {
      setDecks((prev) =>
        prev.map((deck) => {
          if (deck.id !== deckId) return deck;
          const terms = [...(deck.terms || []), data];
          return attachTerms(deck, terms);
        }),
      );
    }
    return { data };
  };

  const updateCard = async (deckId, termId, updates) => {
    const { data, error: updateError } = await dbUpdateCard(termId, updates);
    if (updateError) return { error: updateError };
    setDecks((prev) =>
      prev.map((deck) => {
        if (deck.id !== deckId) return deck;
        const terms = (deck.terms || []).map((term) =>
          term.id === termId ? { ...term, ...data } : term,
        );
        return attachTerms(deck, terms);
      }),
    );
    return { data };
  };

  const deleteCard = async (deckId, termId) => {
    const { error: deleteError } = await dbDeleteCard(termId);
    if (deleteError) return { error: deleteError };
    setDecks((prev) =>
      prev.map((deck) => {
        if (deck.id !== deckId) return deck;
        return attachTerms(
          deck,
          (deck.terms || []).filter((term) => term.id !== termId),
        );
      }),
    );
    return { success: true };
  };

  const rateCard = async (cardId, rating) => {
    if (!user) return { error: 'Not authenticated' };
    const { data, error: rateError } = await upsertCardProgress(user.id, cardId, rating);
    if (rateError) return { error: rateError };
    setDecks((prev) =>
      prev.map((deck) => {
        if (!(deck.terms || []).some((term) => term.id === cardId)) return deck;
        return attachTerms(
          deck,
          (deck.terms || []).map((term) =>
            term.id === cardId ? { ...term, progress: data } : term,
          ),
        );
      }),
    );
    return { data };
  };

  const fetchDueCardsForDeck = async (deckId) => {
    const deck = decks.find((item) => item.id === deckId);
    const terms = deck?.terms?.length ? deck.terms : await loadDeckTerms(deckId);
    const now = new Date();
    return terms.filter(
      (term) =>
        !term.progress ||
        (term.progress.next_review && new Date(term.progress.next_review) <= now),
    );
  };

  const value = {
    decks,
    loading,
    error,
    createDeck,
    updateDeck,
    deleteDeck,
    addCard,
    updateCard,
    deleteCard,
    rateCard,
    fetchDueCardsForDeck,
    refreshDecks: loadDecks,
    refreshDeck,
  };

  return <DecksContext.Provider value={value}>{children}</DecksContext.Provider>;
};
