import React, { useEffect, useRef } from 'react';
import type { ParsedMove } from '../../types/chess';
import type { AnalyzedMove } from '../../types/review';
import { CLASSIFICATION_META } from '../../analysis/moveClassifier';

interface MoveListProps {
  moves: ParsedMove[];
  analyzedMoves: AnalyzedMove[];
  activePly: number;
  onSelectPly: (ply: number) => void;
}

export const MoveList: React.FC<MoveListProps> = ({
  moves,
  analyzedMoves,
  activePly,
  onSelectPly,
}) => {
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [activePly]);

  const analyzedByPly = new Map<number, AnalyzedMove>();
  for (const am of analyzedMoves) {
    analyzedByPly.set(am.ply, am);
  }

  const rows: Array<{ moveNumber: number; white?: ParsedMove; black?: ParsedMove }> = [];
  for (let i = 0; i < moves.length; i += 2) {
    rows.push({
      moveNumber: moves[i].moveNumber,
      white: moves[i],
      black: moves[i + 1],
    });
  }

  const renderMoveButton = (move?: ParsedMove) => {
    if (!move) return <div />;
    const analyzed = analyzedByPly.get(move.ply);
    const meta = analyzed ? CLASSIFICATION_META[analyzed.classification] : null;
    const isActive = activePly === move.ply;

    return (
      <button
        key={move.ply}
        ref={isActive ? activeRef : null}
        type="button"
        onClick={() => onSelectPly(move.ply)}
        className={`flex items-center justify-between gap-1.5 rounded px-2 py-1 text-left font-mono text-xs transition ${
          isActive
            ? 'bg-emerald-500/25 font-bold text-emerald-200 ring-1 ring-emerald-500/50'
            : 'text-neutral-200 hover:bg-neutral-800'
        }`}
      >
        <span>{move.san}</span>
        {meta && (
          <span
            className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-extrabold text-white"
            style={{ backgroundColor: meta.color }}
            title={meta.label}
          >
            {meta.symbol}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col rounded-lg border border-neutral-800 bg-neutral-900/90">
      <div className="flex items-center justify-between border-b border-neutral-800 px-3 py-2 text-xs font-semibold text-neutral-400">
        <span>Moves ({moves.length} plies)</span>
        <button
          type="button"
          onClick={() => onSelectPly(0)}
          className={`rounded px-1.5 py-0.5 text-[11px] transition ${
            activePly === 0
              ? 'bg-emerald-500/25 text-emerald-300'
              : 'text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200'
          }`}
        >
          Start
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-1.5">
        <div className="space-y-0.5">
          {rows.map((row) => (
            <div
              key={row.moveNumber}
              className="grid grid-cols-[34px_1fr_1fr] items-center gap-1 rounded px-1 py-0.5 odd:bg-neutral-950/35"
            >
              <span className="text-right font-mono text-[11px] text-neutral-500">
                {row.moveNumber}.
              </span>
              {renderMoveButton(row.white)}
              {renderMoveButton(row.black)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
