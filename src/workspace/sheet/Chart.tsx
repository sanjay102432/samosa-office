import { forwardRef } from 'react';

export type ChartType = 'bar' | 'line' | 'area' | 'pie';
export interface ChartData { labels: string[]; series: { name: string; values: number[] }[]; }
export const PALETTE = ['#e8731a', '#1c7ed6', '#12a170', '#a13fb5', '#e5484d', '#d4a017', '#0aa2b5', '#5b5bd6'];

const W = 680; const H = 380; const P = { t: 40, r: 24, b: 56, l: 64 };

function niceStep(range: number, ticks = 4) {
  const raw = Math.max(range, 1e-9) / ticks;
  const exp = 10 ** Math.floor(Math.log10(raw));
  const f = raw / exp;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * exp;
}
const short = (n: number) => (Math.abs(n) >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : Math.abs(n) >= 1e3 ? `${+(n / 1e3).toFixed(1)}k` : `${+n.toFixed(2)}`);

const Chart = forwardRef<SVGSVGElement, { data: ChartData; type: ChartType; title: string }>(function Chart({ data, type, title }, ref) {
  const { labels, series } = data;
  const values = series.flatMap(s => s.values);
  const step = niceStep(Math.max(0, ...values) - Math.min(0, ...values));
  const max = Math.ceil(Math.max(0, ...values) / step) * step || step;
  const min = Math.floor(Math.min(0, ...values) / step) * step;
  const range = max - min || 1;
  const iw = W - P.l - P.r; const ih = H - P.t - P.b;
  const y = (v: number) => P.t + ih - ((v - min) / range) * ih;
  const n = Math.max(1, labels.length);
  const band = iw / n;

  if (type === 'pie') {
    const s = series[0];
    const total = s?.values.reduce((a, b) => a + Math.max(0, b), 0) || 1;
    let angle = -Math.PI / 2;
    const cx = 250; const cy = H / 2 + 10; const r = 130;
    return (
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} xmlns="http://www.w3.org/2000/svg" className="chart-svg" role="img" aria-label={title}>
        <rect width={W} height={H} fill="#ffffff" />
        <text x={24} y={28} fontSize="16" fontWeight="700" fill="#1f1b16" fontFamily="system-ui, sans-serif">{title}</text>
        {s?.values.map((v, i) => {
          const a = (Math.max(0, v) / total) * Math.PI * 2;
          const x1 = cx + r * Math.cos(angle); const y1 = cy + r * Math.sin(angle);
          angle += a;
          const x2 = cx + r * Math.cos(angle); const y2 = cy + r * Math.sin(angle);
          const d = a >= Math.PI * 2 - 1e-6 ? `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0` : `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${a > Math.PI ? 1 : 0} 1 ${x2} ${y2} Z`;
          return <path key={i} d={d} fill={PALETTE[i % PALETTE.length]} stroke="#fff" strokeWidth="2" />;
        })}
        {labels.slice(0, 12).map((l, i) => (
          <g key={i} transform={`translate(440 ${70 + i * 24})`} fontFamily="system-ui, sans-serif">
            <rect width="12" height="12" rx="3" fill={PALETTE[i % PALETTE.length]} />
            <text x="20" y="11" fontSize="12" fill="#3d3832">{l.slice(0, 22)} · {((Math.max(0, s?.values[i] ?? 0) / total) * 100).toFixed(1)}%</text>
          </g>
        ))}
      </svg>
    );
  }

  const ticks = Array.from({ length: Math.round(range / step) + 1 }, (_, i) => min + step * i);
  const barW = Math.min(48, (band * 0.72) / Math.max(1, series.length));
  return (
    <svg ref={ref} viewBox={`0 0 ${W} ${H}`} xmlns="http://www.w3.org/2000/svg" className="chart-svg" role="img" aria-label={title}>
      <rect width={W} height={H} fill="#ffffff" />
      <text x={24} y={28} fontSize="16" fontWeight="700" fill="#1f1b16" fontFamily="system-ui, sans-serif">{title}</text>
      <g fontFamily="system-ui, sans-serif" fontSize="11" fill="#7a736a">
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="#ece6de" />
            <text x={P.l - 8} y={y(t) + 4} textAnchor="end">{short(t)}</text>
          </g>
        ))}
        {labels.map((l, i) => (i % Math.ceil(n / 14) === 0 ? <text key={i} x={P.l + band * i + band / 2} y={H - P.b + 18} textAnchor="middle">{l.length > 11 ? `${l.slice(0, 10)}…` : l}</text> : null))}
      </g>
      <line x1={P.l} x2={W - P.r} y1={y(0)} y2={y(0)} stroke="#b9b1a6" />
      {type === 'bar' && series.map((s, si) => s.values.map((v, i) => {
        const x = P.l + band * i + (band - barW * series.length) / 2 + si * barW;
        const top = y(Math.max(0, v)); const h = Math.abs(y(v) - y(0));
        return <rect key={`${si}-${i}`} x={x} y={top} width={barW - 3} height={Math.max(1, h)} rx="3" fill={PALETTE[si % PALETTE.length]} />;
      }))}
      {(type === 'line' || type === 'area') && series.map((s, si) => {
        const pts = s.values.map((v, i) => [P.l + band * i + band / 2, y(v)] as const);
        const line = pts.map((p, i) => `${i ? 'L' : 'M'} ${p[0]} ${p[1]}`).join(' ');
        const color = PALETTE[si % PALETTE.length];
        return (
          <g key={si}>
            {type === 'area' && pts.length > 0 && <path d={`${line} L ${pts[pts.length - 1][0]} ${y(0)} L ${pts[0][0]} ${y(0)} Z`} fill={color} opacity="0.18" />}
            <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
            {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="3.5" fill="#fff" stroke={color} strokeWidth="2" />)}
          </g>
        );
      })}
      {series.length > 1 && (
        <g fontFamily="system-ui, sans-serif" fontSize="12" fill="#3d3832">
          {series.map((s, i) => <g key={i} transform={`translate(${W - P.r - (series.length - i) * 120} 22)`}><rect width="12" height="12" rx="3" y="-10" fill={PALETTE[i % PALETTE.length]} /><text x="18">{s.name.slice(0, 14)}</text></g>)}
        </g>
      )}
    </svg>
  );
});

export default Chart;
