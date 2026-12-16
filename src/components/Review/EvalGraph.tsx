import React, { useMemo } from 'react';
import type { AnalyzedMove } from '../../types/review';
import type { NormalizedScore } from '../../types/engine';
import { scoreToWinPercent } from '../../analysis/winProbability';
import { CLASSIFICATION_META } from '../../analysis/moveClassifier';

interface EvalGraphProps {
  analyzedMoves: AnalyzedMove[];
  initialScore?: NormalizedScore | null;
  totalPlies: number;
  activePly: number;
  onSelectPly: (ply: number) => void;
}

export const EvalGraph: React.FC<EvalGraphProps> = ({
  analyzedMoves,
  initialScore,
  totalPlies,
  activePly,
  onSelectPly,
}) => {
  const width = 400;
  const height = 96;

  const points = useMemo(() => {
    const startWin = initialScore ? scoreToWinPercent(initialScore, 'w') : 50;
    const pts: Array<{
      ply: number;
      x: number;
      y: number;
      dotColor?: string;
    }> = [];

    const denom = Math.max(1, totalPlies);

    pts.push({
      ply: 0,
      x: 0,
      y: height - (startWin / 100) * height,
    });

    for (const m of analyzedMoves) {
      const winW = scoreToWinPercent(m.evalAfter, 'w');
      const x = (m.ply / denom) * width;
      const y = height - (winW / 100) * height;
      const highlight =
        m.classification === 'blunder' ||
        m.classification === 'mistake' ||
        m.classification === 'brilliant' ||
        m.classification === 'great';
      pts.push({
        ply: m.ply,
        x,
        y,
        dotColor: highlight ? CLASSIFICATION_META[m.classification].color : undefined,
      });
    }

    return pts;
  }, [analyzedMoves, initialScore, totalPlies]);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (totalPlies <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ply = Math.round(relX * totalPlies);
    onSelectPly(ply);
  };

  const linePath = useMemo(() => {
    if (points.length === 0) return '';
    return points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  }, [points]);

  const whiteAreaPath = useMemo(() => {
    if (points.length < 2) return '';
    const last = points[points.length - 1];
    return `${linePath} L ${last.x.toFixed(1)} ${height} L 0 ${height} Z`;
  }, [linePath, points]);

  const cursorX = totalPlies > 0 ? (activePly / totalPlies) * width : 0;

  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/90 p-2.5">
      <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-neutral-400">
        <span>Evaluation Graph</span>
        <span>Click to jump to move</span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        onClick={handleSvgClick}
        className="h-20 w-full cursor-pointer overflow-hidden rounded bg-neutral-950 ring-1 ring-neutral-800"
        role="img"
        aria-label="Game evaluation over time"
      >
        {/* Black background + White filled area below the curve */}
        <rect x="0" y="0" width={width} height={height} fill="#262626" />
        {whiteAreaPath && <path d={whiteAreaPath} fill="#e5e5e5" fillOpacity="0.9" />}

        {/* Equal 0.0 midline */}
        <line
          x1="0"
          y1={height / 2}
          x2={width}
          y2={height / 2}
          stroke="#737373"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {/* Curve stroke */}
        {linePath && (
          <path d={linePath} fill="none" stroke="#10b981" strokeWidth="1.5" strokeOpacity="0.6" />
        )}

        {/* Key moment markers (blunders, mistakes, great, brilliant) */}
        {points.map((p) =>
          p.dotColor ? (
            <circle
              key={p.ply}
              cx={p.x}
              cy={p.y}
              r="3.2"
              fill={p.dotColor}
              stroke="#0a0a0a"
              strokeWidth="1"
            />
          ) : null
        )}

        {/* Active ply vertical cursor */}
        <line
          x1={cursorX}
          y1="0"
          x2={cursorX}
          y2={height}
          stroke="#34d399"
          strokeWidth="2"
        />
      </svg>
    </div>
  );
};
