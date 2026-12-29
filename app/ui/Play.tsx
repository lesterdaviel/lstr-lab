'use client';
import { useEffect, useRef, useState } from 'react';

type Game = { src: string; title: string };

// Abre un juego dentro de la página. Cualquier botón lo pide con un evento; el visor es uno solo.
export function PlayButton({ src, title, ghost, children }: Game & { ghost?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      className={`btn ${ghost ? 'btn-ghost' : ''}`}
      onClick={() => window.dispatchEvent(new CustomEvent<Game>('play', { detail: { src, title } }))}
    >
      <span aria-hidden className="key">▶</span>
      {children}
      <span className="sr-only"> · {title}</span>
    </button>
  );
}

export function GameViewer() {
  const ref = useRef<HTMLDialogElement>(null);
  const [game, setGame] = useState<Game | null>(null);

  useEffect(() => {
    const open = (e: Event) => {
      setGame((e as CustomEvent<Game>).detail);
      ref.current?.showModal();
    };
    window.addEventListener('play', open);
    return () => window.removeEventListener('play', open);
  }, []);

  // Dentro del juego, Escape es suyo (menús, mapa). Dos pulsaciones seguidas salen del visor: sin esto, quien navega con
  // teclado quedaba atrapado en el juego. Los juegos se sirven desde el propio sitio, así que se puede escuchar su ventana.
  const escTwice = (e: React.SyntheticEvent<HTMLIFrameElement>) => {
    let last = 0;
    e.currentTarget.contentWindow?.addEventListener('keydown', (k) => {
      if (k.key !== 'Escape' || k.repeat) return;
      if (k.timeStamp - last < 700) ref.current?.close();
      last = k.timeStamp;
    }, true);
  };

  return (
    <dialog
      ref={ref}
      onClose={() => setGame(null)}
      aria-label={game?.title ?? 'Juego'}
      className="m-0 h-[100dvh] max-h-none w-screen max-w-none bg-night p-0 text-ink backdrop:bg-black/80"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-4 border-b border-edge px-4 py-2">
          <p className="font-pixel text-sm">{game?.title}</p>
          <div className="flex items-center gap-2">
            {game && (
              <a href={game.src} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center px-3 text-sm text-mute hover:text-ink">
                Abrir en pestaña ↗
              </a>
            )}
            <button type="button" aria-label="Cerrar el juego (Escape dos veces)" onClick={() => ref.current?.close()} className="min-h-11 whitespace-nowrap px-3 text-sm font-semibold">
              <span className="key mr-2 max-sm:hidden">Esc ×2</span>Cerrar
            </button>
          </div>
        </div>
        {game && <iframe onLoad={escTwice} src={game.src} title={game.title} className="w-full flex-1 border-0" allow="fullscreen; autoplay" />}
      </div>
    </dialog>
  );
}
