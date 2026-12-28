import { DOTA_STATS as S } from '../data/dota-stats';

// Panel de analítica real de Dota 2 Career Sim (itch.io), en grafito con acentos carmesí.
// Lo usan la vista ampliada del monitor 3D de la planta 02 y la sección «Resultados del proyecto».
export default function DotaStats({ compact = false }: { compact?: boolean }) {
  const main = S.metrics.filter((m) => m.primary);
  const rest = S.metrics.filter((m) => !m.primary);
  return (
    <div className={`rounded-[4px] bg-[#16181c] text-[#eceae4] ring-1 ring-white/10 ${compact ? 'p-4' : 'p-[clamp(20px,3vw,36px)]'}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-white/10 pb-3">
        <p className="font-display text-[clamp(15px,1.6vw,18px)] font-bold uppercase leading-tight tracking-[0.04em]">
          {S.title}
          <span className="block text-[#e0435a]">{S.subtitle}</span>
        </p>
        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-white/55">
          {S.source} · {S.dateShort}
        </p>
      </div>
      <dl className={`grid ${compact ? 'gap-2.5 pt-4' : 'gap-6 pt-6 sm:grid-cols-3'}`}>
        {main.map((m) => (
          <div key={m.label} className={`border-l-2 border-[#c0283f] pl-3 ${compact ? 'flex items-baseline justify-between gap-3' : ''}`}>
            <dt className="font-mono text-[10.5px] uppercase leading-tight tracking-[0.1em] text-white/60">{m.label}</dt>
            <dd className={`mt-1 font-mono font-semibold tabular-nums leading-none ${compact ? 'text-[28px]' : 'text-[clamp(40px,5vw,64px)]'}`}>{m.value}</dd>
            {!compact && m.note && <dd className="mt-2 text-[13px] leading-snug text-white/55">{m.note}</dd>}
          </div>
        ))}
      </dl>
      <dl className={`mt-5 grid grid-cols-2 gap-3 border-t border-dashed border-white/12 pt-4 ${compact ? '' : 'max-w-[520px]'}`}>
        {rest.map((m) => (
          <div key={m.label}>
            <dt className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-white/50">{m.label}</dt>
            <dd className="mt-1 font-mono text-[20px] font-medium tabular-nums leading-none">{m.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-[12px] leading-snug text-white/50">
        Fuente: {S.source}. Instantánea a fecha de {S.date}; no son datos en tiempo real. Las partidas en navegador son sesiones, no jugadores únicos.
      </p>
      {compact && (
      <a href={S.url} target="_blank" rel="noreferrer" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-[3px] bg-[#c0283f] px-4 text-[14px] font-semibold uppercase tracking-[0.04em] text-white transition-colors duration-200 hover:bg-[#e0435a]">
        Jugar en itch.io ↗
      </a>
      )}
    </div>
  );
}
