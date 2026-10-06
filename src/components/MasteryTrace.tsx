import { useState } from 'react';
import { BKT, COUNTS, FADE } from '../engine/config';
import { HELP_NAME } from '../labels';
import type { PracticeRecord } from '../state/session';

const W = 360;
const H = 168;
const M = { top: 12, right: 58, bottom: 26, left: 30 };
const PW = W - M.left - M.right;
const PH = H - M.top - M.bottom;

const x = (i: number) => M.left + (i / COUNTS.practice) * PW;
const y = (p: number) => M.top + (1 - p) * PH;

/**
 * P(learned) after each practice problem, against the two fade thresholds.
 * Filled dot: the answer counted as clean evidence. Hollow: it didn't.
 */
export function MasteryTrace({ records }: { records: PracticeRecord[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const pts = [{ p: BKT.pInit, rec: null as PracticeRecord | null }, ...records.map((r) => ({ p: r.pAfter, rec: r }))];
  const path = pts.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.p).toFixed(1)}`).join(' ');
  const h = hover !== null ? pts[hover] : null;

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Estimated mastery after each practice problem">
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={M.left} x2={M.left + PW} y1={y(t)} y2={y(t)} stroke="var(--rule)" strokeWidth={1} />
            <text x={M.left - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={10} fill="var(--muted)">
              {t === 0 ? '0' : t === 1 ? '1' : '.5'}
            </text>
          </g>
        ))}

        {[
          { p: FADE.hintAt, label: 'hints' },
          { p: FADE.noHelpAt, label: 'AI off' },
        ].map((t) => (
          <g key={t.label}>
            <line x1={M.left} x2={M.left + PW} y1={y(t.p)} y2={y(t.p)} stroke="var(--accent)" strokeWidth={1} opacity={0.7} />
            <text x={M.left + PW + 6} y={y(t.p)} dy="0.32em" fontSize={10} fill="var(--ink-2)">
              {t.label} {t.p.toFixed(2)}
            </text>
          </g>
        ))}

        {[0, 4, 8, 12].map((i) => (
          <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize={10} fill="var(--muted)">
            {i === 0 ? 'start' : `#${i}`}
          </text>
        ))}

        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={M.top} y2={M.top + PH} stroke="var(--muted)" strokeWidth={1} />}

        <path d={path} fill="none" stroke="var(--blue)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

        {pts.map((d, i) => (
          <circle
            key={i}
            cx={x(i)}
            cy={y(d.p)}
            r={hover === i ? 5.5 : 4.5}
            fill={d.rec && !d.rec.clean ? 'var(--sheet)' : 'var(--blue)'}
            stroke={d.rec && !d.rec.clean ? 'var(--blue)' : 'var(--sheet)'}
            strokeWidth={2}
          />
        ))}

        {pts.map((_, i) => (
          <rect
            key={i}
            x={x(i) - PW / COUNTS.practice / 2}
            y={M.top}
            width={PW / COUNTS.practice}
            height={PH}
            fill="transparent"
            onPointerEnter={() => setHover(i)}
            onPointerLeave={() => setHover(null)}
          />
        ))}
      </svg>

      {h && hover !== null && (
        <div className="chart-tip" style={{ left: `${(x(hover) / W) * 100}%` }}>
          <strong>{h.p.toFixed(3)}</strong> {hover === 0 ? 'before practice' : `after problem ${hover}`}
          {h.rec && (
            <>
              <br />
              {h.rec.clean ? 'counted as clean' : h.rec.reasons.join(', ')} · {HELP_NAME[h.rec.help].toLowerCase()}
            </>
          )}
        </div>
      )}

      <div className="chart-key">
        <span>
          <i className="filled" /> counted as clean
        </span>
        <span>
          <i /> didn't count
        </span>
        {records.length === 0 && <span>Fills in as practice problems are finished.</span>}
      </div>
    </div>
  );
}
