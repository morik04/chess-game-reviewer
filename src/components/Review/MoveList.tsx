import React, { useEffect, useRef } from 'react';
import type { ParsedMove } from '../../types/chess';
import type { AnalyzedMove } from '../../types/review';
import { CLASSIFICATION_META } from '../../analysis/moveClassifier';
import { ClassificationIcon } from './ClassificationIcon';

interface MoveListProps {
  moves: ParsedMove[];
  analyzedMoves: AnalyzedMove[];
  activePly: number;
  openingName?: string;
  onSelectPly: (ply: number) => void;
}

export const MoveList: React.FC<MoveListProps> = ({
  moves,
  analyzedMoves,
  activePly,
  openingName,
  onSelectPly,
}) => {
  const listRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const container = listRef.current;
    const activeEl = activeRef.current;
    if (!container || !activeEl) return;

    // Only scroll within the move list's own scroll box — never scroll the page window
    if (container.scrollHeight <= container.clientHeight) return;

    const containerRect = container.getBoundingClientRect();
    const elRect = activeEl.getBoundingClientRect();

    if (elRect.top < containerRect.top) {
      container.scrollTop += elRect.top - containerRect.top;
    } else if (elRect.bottom > containerRect.bottom) {
      container.scrollTop += elRect.bottom - containerRect.bottom;
    }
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
        className={`flex items-center justify-between gap-1.5 rounded-[3px] px-2.5 py-1 text-left text-[13px] transition ${
          isActive
            ? 'bg-[#48443e] font-bold text-white'
            : 'font-medium text-[#d5d3ce] hover:bg-white/[0.06] hover:text-white'
        }`}
      >
        <span>{move.san}</span>
        {analyzed && meta && (
          <ClassificationIcon
            classification={analyzed.classification}
            className="h-[18px] w-[18px]"
            title={meta.label}
          />
        )}
      </button>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#262421]">
      {openingName && (
        <div className="flex items-center justify-between border-b border-white/[0.06] bg-[#211f1c]/70 px-4 py-1.5 text-[11px] font-medium text-[#9e9b97]">
          <span className="truncate">{openingName}</span>
          {activePly > 0 && (
            <button
              type="button"
              onClick={() => onSelectPly(0)}
              className="ml-2 shrink-0 text-[11px] font-semibold text-[#bab7b2] hover:text-white"
            >
              Start
            </button>
          )}
        </div>
      )}

      <div ref={listRef} className="flex-1 overflow-y-auto">
        {rows.map((row) => (
          <div
            key={row.moveNumber}
            className="grid grid-cols-[40px_1fr_1fr] items-center gap-1 px-2 py-0.5 odd:bg-[#2b2926] even:bg-[#262421]"
          >
            <span className="pr-1.5 text-right text-xs font-medium text-[#8b8883]">
              {row.moveNumber}.
            </span>
            {renderMoveButton(row.white)}
            {renderMoveButton(row.black)}
          </div>
        ))}
      </div>
    </div>
  );
};
