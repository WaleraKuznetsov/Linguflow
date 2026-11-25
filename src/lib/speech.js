export function speechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function playTermAudio(term) {
  if (!term) return false;
  if (term.audio_url) {
    try {
      const audio = new Audio(term.audio_url);
      audio.play().catch(() => {});
      return true;
    } catch {
      // fallback ниже
    }
  }
  return speakRussian(term.ru);
}

export function speakRussian(text) {
  if (!speechSupported() || !text) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ru-RU';
    utterance.rate = 0.85;
    const voices = window.speechSynthesis.getVoices();
    const russian = voices.find((voice) => voice.lang?.toLowerCase().startsWith('ru'));
    if (russian) utterance.voice = russian;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
