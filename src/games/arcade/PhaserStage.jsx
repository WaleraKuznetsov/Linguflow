import { useEffect, useMemo, useRef } from 'react';

export default function PhaserStage({
  sceneFactory,
  params,
  onEvent,
  onScene,
  className,
  resetKey = 0,
}) {
  const hostRef = useRef(null);
  const gameRef = useRef(null);
  const paramsRef = useRef(params);
  const eventRef = useRef(onEvent);
  const sceneRef = useRef(onScene);

  paramsRef.current = params;
  eventRef.current = onEvent;
  sceneRef.current = onScene;

  const bridge = useMemo(
    () => ({
      getParams: () => paramsRef.current || {},
      emit: (event) => eventRef.current?.(event),
      register: (scene) => sceneRef.current?.(scene),
    }),
    [],
  );

  useEffect(() => {
    let cancelled = false;
    const host = hostRef.current;
    if (!host) return undefined;

    (async () => {
      const module = await import('phaser');
      const Phaser = module.default || module;
      if (cancelled) return;

      const Scene = sceneFactory(Phaser, bridge);
      const game = new Phaser.Game({
        type: Phaser.AUTO,
        parent: host,
        transparent: true,
        scale: {
          mode: Phaser.Scale.RESIZE,
          width: '100%',
          height: '100%',
        },
        physics: {
          default: 'arcade',
          arcade: { gravity: { y: 0 }, debug: false },
        },
        scene: Scene,
        audio: { noAudio: true },
        banner: false,
      });
      gameRef.current = game;
    })();

    return () => {
      cancelled = true;
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
    };
  }, [sceneFactory, bridge, resetKey]);

  return <div ref={hostRef} className={className} />;
}
