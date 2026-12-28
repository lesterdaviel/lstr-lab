import { WORDMARK, MONOGRAM, type Mark } from './marks';

// Logotipo en trazados (no depende de ninguna fuente). Toma el color del texto: fill = currentColor.
export function Logo({ mark = WORDMARK, title = 'LSTR LAB', className }: { mark?: Mark; title?: string; className?: string }) {
  return (
    <svg viewBox={`0 0 ${mark.w} ${mark.h}`} role="img" aria-label={title} className={className} fill="currentColor" fillRule="evenodd">
      {mark.parts.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}

export const Monogram = (p: { className?: string }) => <Logo mark={MONOGRAM} title="LSTR" {...p} />;
