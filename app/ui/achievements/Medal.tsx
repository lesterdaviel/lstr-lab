import { useId, type ReactNode } from 'react';
import type { Icon, Rarity } from './catalog';

// Iconos originales en una rejilla de 24, de trazo fino. Ningún emoji ni marca ajena.
const P = (d: string) => <path d={d} />;
export const ICONS: Record<Icon | 'secret' | 'lock', ReactNode> = {
  building: P('M5 21V5l7-2v18M12 8h7v13M3 21h18M8 8h1M8 11h1M8 14h1M8 17h1M15 11h1M15 14h1M15 17h1'),
  sun: (
    <>
      <circle cx="12" cy="12" r="4.2" />
      {P('M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8')}
    </>
  ),
  folder: P('M3 7.5A1.5 1.5 0 0 1 4.5 6h4l2 2h9A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5zM3 11h18M10 14.5h4'),
  city: P('M3 21V11h5v10M8 21V5h6v16M14 21v-9h7v9M2 21h20M10.5 8h1M10.5 11h1M10.5 14h1M10.5 17h1M5 14h1M5 17h1M17 15h1M17 18h1'),
  people: (
    <>
      <circle cx="9" cy="8" r="3" />
      <circle cx="16.5" cy="9" r="2.4" />
      {P('M3.5 20a5.5 5.5 0 0 1 11 0M15 14.3a4.6 4.6 0 0 1 6 4.7')}
    </>
  ),
  trophy: P('M8 4h8v5a4 4 0 0 1-8 0zM8 5.5H5.2a2.8 2.8 0 0 0 3 4.4M16 5.5h2.8a2.8 2.8 0 0 1-3 4.4M12 13v3.5M9.5 16.5h5l.8 3.5H8.7zM7.5 20h9'),
  gamepad: P('M7.5 8.5h9a4.2 4.2 0 0 1 4.1 5.1l-.7 3.1a2 2 0 0 1-3.5.9L15 16H9l-1.4 1.6a2 2 0 0 1-3.5-.9l-.7-3.1a4.2 4.2 0 0 1 4.1-5.1zM8 11v3.4M6.3 12.7h3.4M15.6 12h.01M17.8 13.8h.01'),
  network: (
    <>
      {[[5, 6], [5, 18], [12, 12], [19, 6], [19, 18], [12, 3.5], [12, 20.5]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.6" />)}
      {P('M6.4 6.8l4.2 4.4M6.4 17.2l4.2-4.4M13.4 11.2l4.2-4.4M13.4 12.8l4.2 4.4M12 5.1v5.3M12 13.6v5.3M6.6 6l3.8-2M17.4 6l-3.8-2M6.6 18l3.8 2M17.4 18l-3.8 2')}
    </>
  ),
  flask: P('M9 3h6M10 3v6.2L4.8 18a2 2 0 0 0 1.7 3h11a2 2 0 0 0 1.7-3L14 9.2V3M7.3 14.5h9.4M10 17.5h.01M13.5 16.5h.01'),
  moon: (
    <>
      {P('M19.5 14.8A7.8 7.8 0 1 1 9.2 4.5a6.2 6.2 0 0 0 10.3 10.3z')}
      {P('M17 3.5v2M16 4.5h2M20.5 8v1.4M19.8 8.7h1.4')}
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="4.5" r="1.7" />
      {P('M11.1 6L6.5 20.5M12.9 6l4.6 14.5M8.4 14.5a9 9 0 0 0 7.2 0M12 2.8V1.5')}
    </>
  ),
  goldBuilding: P('M8 21V8.5l4-4.5 4 4.5V21M5 21h14M12 4V1.8M10.4 11h3.2M10.4 14h3.2M10.4 17h3.2M3.5 21v-6l4.5-2M20.5 21v-6L16 13'),
  briefcase: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      {P('M9 7V5.2A1.2 1.2 0 0 1 10.2 4h3.6A1.2 1.2 0 0 1 15 5.2V7M3 12.5h18M10.8 11.5h2.4v2.4h-2.4z')}
    </>
  ),
  inspect: (
    <>
      {P('M5.5 3h8l4 4v5M13.5 3v4h4M5.5 3v18h6M8.5 10h5.5M8.5 13h3')}
      <circle cx="16" cy="16.5" r="3.2" />
      {P('M18.4 18.9l2.6 2.6')}
    </>
  ),
  laurel: (
    <>
      {P('M8 20.5C3.8 17.6 2.6 12 4.6 6.5M16 20.5c4.2-2.9 5.4-8.5 3.4-14')}
      {P('M4.2 16.5c1.6-.1 2.6.5 3 1.7M3.2 12.6c1.5.3 2.3 1.2 2.4 2.5M3.6 8.8c1.3.6 1.9 1.7 1.7 2.9M19.8 16.5c-1.6-.1-2.6.5-3 1.7M20.8 12.6c-1.5.3-2.3 1.2-2.4 2.5M20.4 8.8c-1.3.6-1.9 1.7-1.7 2.9')}
      {P('M8.6 7.4v4.1h2.3M15.4 8a1.7 1.2 0 0 0-1.5-.6c-.9 0-1.5.5-1.5 1.1 0 1.5 3 .8 3 2.3 0 .6-.6 1.1-1.5 1.1a1.9 1.2 0 0 1-1.6-.7M8.4 13.3h3.2M10 13.3v4.2M12.8 17.5v-4.2h1.5a1.2 1.2 0 0 1 0 2.4h-1.5m1.3 0 1.4 1.8')}
    </>
  ),
  secret: P('M9.2 9.2a2.9 2.9 0 1 1 4.2 2.6c-.9.5-1.4 1.1-1.4 2.1v.6M12 17.6h.01'),
  lock: (
    <>
      <rect x="6" y="11" width="12" height="9" rx="1.8" />
      {P('M8.5 11V8.5a3.5 3.5 0 0 1 7 0V11')}
    </>
  ),
};

// Acabados por rareza: [aro, cara (radial), color del icono].
const FINISH: Record<Rarity, { rim: string[]; face: string[]; ink: string }> = {
  common: { rim: ['#f4f6f8', '#9aa1ab', '#e6e9ed', '#7b828c'], face: ['#e3e6ea', '#b3b9c1', '#8d949d'], ink: '#353a42' },
  uncommon: { rim: ['#d7dbe1', '#6b7179', '#c6cbd2', '#4a4f56'], face: ['#3fd895', '#0f6a43', '#06291b'], ink: '#dcffee' },
  rare: { rim: ['#e7eef8', '#6f819b', '#d5dfec', '#4b5a70'], face: ['#8fcbff', '#1f62d8', '#08205a'], ink: '#eef6ff' },
  epic: { rim: ['#d9ccff', '#7a5cff', '#63d7e3', '#ff9bd6', '#9c74ff'], face: ['#cfa8ff', '#6a2fd1', '#230b4f'], ink: '#f8f1ff' },
  legendary: { rim: ['#fff6cf', '#e0a637', '#fff1b3', '#9c6614'], face: ['#ffe79a', '#d99a2b', '#7d500f'], ink: '#4d3205' },
  mythic: { rim: ['#ffffff', '#9ba2ad', '#f3f4f6', '#6c7380'], face: ['#34343b', '#141417', '#060607'], ink: '#f2cf72' },
};

type Props = { rarity: Rarity; icon: Icon; state?: 'on' | 'off' | 'secret'; size?: number; className?: string };

export function Medal({ rarity, icon, state = 'on', size = 64, className = '' }: Props) {
  const id = useId().replace(/:/g, '');
  const f = FINISH[rarity];
  const on = state === 'on';
  const stops = (c: string[]) => c.map((col, i) => <stop key={i} offset={i / (c.length - 1)} stopColor={col} />);
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden className={className} style={on ? undefined : { filter: 'grayscale(1) brightness(.55)', opacity: state === 'secret' ? 0.9 : 0.55 }}>
      <defs>
        <linearGradient id={`r${id}`} x1="0" y1="0" x2="1" y2="1">
          {stops(f.rim)}
        </linearGradient>
        <radialGradient id={`f${id}`} cx="38%" cy="30%" r="75%">
          {stops(f.face)}
        </radialGradient>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          {stops(['#fff8d9', '#e0a637', '#fff1b3', '#9c6614'])}
        </linearGradient>
      </defs>
      {/* Cinta corta detrás: solo en épico, legendario y mítico. */}
      {['epic', 'legendary', 'mythic'].includes(rarity) && (
        <path d="M30 70 L22 96 L33 90 L39 99 L46 76 M70 70 L78 96 L67 90 L61 99 L54 76" fill={rarity === 'mythic' ? '#121216' : rarity === 'legendary' ? '#7d1f2a' : '#3b1f7a'} stroke="#00000044" strokeWidth=".8" />
      )}
      <circle cx="50" cy="50" r="46" fill={`url(#r${id})`} stroke="#00000055" strokeWidth=".8" />
      {rarity === 'legendary' && Array.from({ length: 28 }, (_, i) => <circle key={i} cx={50 + 42.6 * Math.cos((i / 28) * 6.283)} cy={50 + 42.6 * Math.sin((i / 28) * 6.283)} r="1.25" fill="#fff6cf" stroke="#9c6614" strokeWidth=".4" />)}
      {rarity === 'mythic' && (
        <>
          <circle cx="50" cy="50" r="40.5" fill={`url(#g${id})`} />
          {Array.from({ length: 72 }, (_, i) => {
            const a = (i / 72) * 6.283;
            return <line key={i} x1={50 + 37.2 * Math.cos(a)} y1={50 + 37.2 * Math.sin(a)} x2={50 + 40 * Math.cos(a)} y2={50 + 40 * Math.sin(a)} stroke="#6b4a10" strokeWidth=".55" />;
          })}
        </>
      )}
      <circle cx="50" cy="50" r={rarity === 'mythic' ? 36.5 : 37} fill={state === 'secret' ? '#1b1d22' : `url(#f${id})`} stroke="#00000066" strokeWidth=".8" />
      {(rarity === 'rare' || rarity === 'epic') && on && <ellipse cx="42" cy="30" rx="20" ry="9" fill="#ffffff" opacity=".18" transform="rotate(-18 42 30)" />}
      <g transform="translate(26 26) scale(2)" fill="none" stroke={state === 'secret' ? '#8d929b' : f.ink} strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round">
        {ICONS[state === 'secret' ? 'secret' : icon]}
      </g>
    </svg>
  );
}
