import { useState } from 'react';
import { Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/context/LanguageContext';
import { playTermAudio, speechSupported } from '@/lib/speech';

export default function AudioButton({ term, label, className = '' }) {
  const { t } = useLanguage();
  const [playing, setPlaying] = useState(false);

  if (!speechSupported()) return null;

  const play = () => {
    const ok = playTermAudio(term);
    if (!ok) return;
    setPlaying(true);
    window.setTimeout(() => setPlaying(false), 1000);
  };

  return (
    <Button
      type="button"
      variant="outline"
      onClick={play}
      className={`h-11 rounded-xl font-bold ${className}`}
    >
      <Volume2 size={18} className="mr-2" />
      {playing ? '…' : label || t('common.playAudio') || 'Прослушать'}
    </Button>
  );
}
