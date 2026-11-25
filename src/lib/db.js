import { api, downloadFile } from './api';

export async function fetchDecks() {
  return api.get('/decks');
}

export async function createDeck(_userId, title, description = '', options = {}) {
  try {
    const data = await api.post('/decks', {
      title,
      description,
      level: options.level || null,
      is_public: options.is_public,
    });
    return { data: { ...data, terms: [], cards: [] } };
  } catch (error) {
    return { error: error.message };
  }
}

export async function updateDeck(deckId, updates) {
  try {
    const data = await api.patch(`/decks/${deckId}`, updates);
    return { data };
  } catch (error) {
    return { error: error.message };
  }
}

export async function deleteDeck(deckId) {
  try {
    await api.del(`/decks/${deckId}`);
    return { success: true };
  } catch (error) {
    return { error: error.message };
  }
}

export async function fetchDeckTerms(deckId) {
  return api.get(`/decks/${deckId}/terms`);
}

export async function addCard(deckId, front, back, extra = {}) {
  try {
    const data = await api.post(`/decks/${deckId}/terms`, {
      ru: front,
      zh: back,
      ...extra,
    });
    return { data };
  } catch (error) {
    return { error: error.message };
  }
}

export async function updateCard(termId, updates) {
  try {
    const data = await api.patch(`/terms/${termId}`, updates);
    return { data };
  } catch (error) {
    return { error: error.message };
  }
}

export async function deleteCard(termId) {
  try {
    await api.del(`/terms/${termId}`);
    return { success: true };
  } catch (error) {
    return { error: error.message };
  }
}

export async function upsertCardProgress(_userId, termId, rating) {
  try {
    const data = await api.post('/progress', { termId, rating });
    return { data };
  } catch (error) {
    return { error: error.message };
  }
}

export async function fetchDueCards(deckId) {
  const terms = await fetchDeckTerms(deckId);
  const now = new Date();
  return terms.filter((term) => {
    if (!term.progress) return true;
    return term.progress.next_review && new Date(term.progress.next_review) <= now;
  });
}

export async function incrementStatistics(_userId, field, amount = 1) {
  if (field !== 'time_spent_minutes') return;
  try {
    await api.post('/stats/time', { minutes: amount });
  } catch (error) {
    console.error('Error updating statistics:', error.message);
  }
}

export async function fetchStatistics(_userId, days = 30) {
  try {
    const data = await api.get(`/stats?days=${days}`);
    return data.daily || [];
  } catch (error) {
    console.error('Error fetching statistics:', error.message);
    return [];
  }
}

export async function fetchProgressStats(_userId) {
  try {
    const data = await api.get('/stats?days=7');
    return data.progress || { total: 0, learned: 0, dueToday: 0, avgEase: 0 };
  } catch (error) {
    console.error('Error fetching progress stats:', error.message);
    return { total: 0, learned: 0, dueToday: 0, avgEase: 0 };
  }
}

export async function fetchProfile() {
  try {
    const data = await api.get('/auth/me');
    return {
      ...data.user,
      username: data.user.name,
    };
  } catch (error) {
    console.error('Error fetching profile:', error.message);
    return null;
  }
}

export async function upsertProfile(_userId, updates) {
  try {
    const payload = {};
    if (updates.username !== undefined) payload.name = updates.username;
    if (updates.avatar_style !== undefined) payload.avatar_style = updates.avatar_style;
    const data = await api.patch('/auth/me', payload);
    return { data: { ...data.user, username: data.user.name } };
  } catch (error) {
    return { error: error.message };
  }
}

export async function fetchAchievements() {
  try {
    return await api.get('/achievements');
  } catch (error) {
    console.error('Error fetching achievements:', error.message);
    return [];
  }
}

export async function fetchAllDecksProgress() {
  try {
    const decks = await api.get('/decks');
    const result = {};
    for (const deck of decks) {
      const total = deck.terms_count || 0;
      const learned = deck.learned || 0;
      result[deck.id] = {
        total,
        learned,
        dueToday: deck.due_today || 0,
        percent: total > 0 ? Math.round((learned / total) * 100) : 0,
      };
    }
    return result;
  } catch (error) {
    console.error('Error fetching decks progress:', error.message);
    return {};
  }
}

export async function uploadTermAudio(termId, file) {
  const form = new FormData();
  form.append('audio', file);
  return api.post(`/terms/${termId}/audio`, form);
}

export async function deleteTermAudio(termId) {
  return api.del(`/terms/${termId}/audio`);
}

export async function fetchAssignments() {
  return api.get('/assignments');
}

export async function fetchGroups() {
  return api.get('/groups');
}

export async function joinGroup(code) {
  return api.post('/groups/join', { code });
}

export async function fetchGameResults(limit = 20) {
  return api.get(`/games/results?limit=${limit}`);
}

export async function saveGameResult(payload) {
  return api.post('/games/results', payload);
}

export async function autofillTerm(ru, extra = {}) {
  return api.post('/terms/autofill', { ru, ...extra });
}

export async function previewImport(deckId, file) {
  const form = new FormData();
  form.append('file', file);
  return api.post(`/decks/${deckId}/import/preview`, form);
}

export async function confirmImport(deckId, rows) {
  return api.post(`/decks/${deckId}/import`, { rows });
}

export async function downloadTemplate(deckId, format = 'csv') {
  await downloadFile(
    `/decks/${deckId}/import/template?format=${format}`,
    `linguflow-template.${format}`,
  );
}

export async function exportDeck(deckId, format = 'csv') {
  await downloadFile(`/decks/${deckId}/export?format=${format}`, `deck-${deckId}.${format}`);
}

export { downloadFile };
