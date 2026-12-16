interface RoundPoint { date: string; minScore: number; demo: boolean }

const short = (iso: string): string => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** Lowest invited score of each recent round, oldest on the left. The dashed line is the pass mark, if the system has one. */
export function RoundsChart({ rounds, passMark, title }: { rounds: RoundPoint[]; passMark: number | null; title: string }) {
  const data = [...rounds].reverse().slice(-8);
  const W = 360, H = 190, L = 34, B = 26, T = 16;
  const top = Math.max(1, ...data.map((d) => d.minScore), passMark ?? 0) * 1.15;
  const bw = Math.min(34, (W - L - 8) / data.length - 10);
  const y = (v: number): number => T + (H - T - B) * (1 - v / top);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
      <title>{title}</title>
      {[0, 0.5, 1].map((f) => <g key={f}><line x1={L} x2={W} y1={y(top * f / 1.15)} y2={y(top * f / 1.15)} stroke="var(--line)" /><text x={L - 6} y={y(top * f / 1.15) + 4} textAnchor="end">{Math.round(top * f / 1.15)}</text></g>)}
      {data.map((d, i) => {
        const x = L + 8 + i * ((W - L - 8) / data.length) + ((W - L - 8) / data.length - bw) / 2;
        return (
          <g key={d.date + i}>
            <rect className={`pcbar${d.demo ? ' demo' : ''}`} x={x} y={y(d.minScore)} width={bw} height={Math.max(2, H - B - y(d.minScore))} rx={4} />
            <text className="val" x={x + bw / 2} y={y(d.minScore) - 5} textAnchor="middle">{d.minScore}</text>
            <text x={x + bw / 2} y={H - 8} textAnchor="middle">{short(d.date)}</text>
          </g>
        );
      })}
      {passMark !== null ? <line className="mark" x1={L} x2={W} y1={y(passMark)} y2={y(passMark)} /> : null}
    </svg>
  );
}

/** How many students scored in each band. The dashed line is the pass mark, if there is one. */
export function Histogram({ values, passMark, max, title }: { values: number[]; passMark: number | null; max: number; title: string }) {
  const bands = 6;
  const size = max / bands;
  const counts = Array.from({ length: bands }, (_, i) => values.filter((v) => v >= i * size && (i === bands - 1 ? v <= max : v < (i + 1) * size)).length);
  const peak = Math.max(1, ...counts);
  const W = 360, H = 170, L = 8, B = 26, T = 16;
  const bw = (W - L) / bands - 10;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
      <title>{title}</title>
      <line x1={L} x2={W} y1={H - B} y2={H - B} stroke="var(--line)" />
      {counts.map((c, i) => {
        const x = L + i * ((W - L) / bands) + 5;
        const h = ((H - B - T) * c) / peak;
        return (
          <g key={i}>
            <rect className="pcbar" x={x} y={H - B - h} width={bw} height={Math.max(c ? 2 : 0, h)} rx={4} />
            {c ? <text className="val" x={x + bw / 2} y={H - B - h - 5} textAnchor="middle">{c}</text> : null}
            <text x={x + bw / 2} y={H - 8} textAnchor="middle">{Math.round(i * size)}+</text>
          </g>
        );
      })}
      {passMark !== null ? <line className="mark" x1={L + (passMark / max) * (W - L)} x2={L + (passMark / max) * (W - L)} y1={T - 6} y2={H - B} /> : null}
    </svg>
  );
}

/** A score against the scale of its system, with a marker at the pass mark. */
export function ScoreBar({ score, max, passMark }: { score: number; max: number; passMark: number | null }) {
  return (
    <div className="pc-bar" role="img" aria-label={`Score ${score}${passMark !== null ? `, pass mark ${passMark}` : ''}`}>
      <i className={passMark !== null && score < passMark ? 'warn' : ''} style={{ width: `${Math.min(100, (score / max) * 100)}%` }} />
      {passMark !== null ? <b style={{ left: `${Math.min(100, (passMark / max) * 100)}%` }} /> : null}
    </div>
  );
}
