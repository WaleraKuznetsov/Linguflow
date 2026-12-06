import { useCallback, useState } from 'react';
import { isMuted, playSfx, toggleMuted, unlockSfx } from './sfx';

export function useSound() {
  const [muted, setMutedState] = useState(isMuted());

  const toggle = useCallback(() => {
    unlockSfx();
    const next = toggleMuted();
    setMutedState(next);
    if (!next) playSfx('click');
  }, []);

  return { muted, toggle, play: playSfx };
}
