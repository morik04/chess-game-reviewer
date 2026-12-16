import React from 'react';
import type { PieceColor, PieceType } from '../../types/chess';
import { PieceSvg } from '../Board/PieceSvg';

interface PlayerBarProps {
  name: string;
  elo?: string;
  color: PieceColor;
  capturedPieces: PieceType[];
  materialAdvantage: number;
  accuracy?: number;
  isTurn: boolean;
}

export const PlayerBar: React.FC<PlayerBarProps> = ({
  name,
  elo,
  color,
  capturedPieces,
  materialAdvantage,
  accuracy,
  isTurn,
}) => {
  const capturedColor: PieceColor = color === 'w' ? 'b' : 'w';

  return (
    <div className="flex items-center justify-between gap-2 py-1">
      <div className="flex min-w-0 items-center gap-2.5">
        {/* Chess.com-style square player avatar */}
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] bg-[#e6e3dd] p-1 ring-1 ring-black/15 ${
            isTurn ? 'outline-2 outline-[#81b64c] outline-offset-1' : ''
          }`}
        >
          <PieceSvg color={color} type="k" className="h-full w-full" />
        </div>

        <div className="min-w-0">
          <div className="flex items-baseline gap-1.5">
            <span className="truncate text-[13px] font-bold text-white">{name}</span>
            {elo && <span className="text-xs font-medium text-[#9e9b97]">({elo})</span>}
          </div>

          {/* Captured pieces + material advantage row */}
          <div className="flex min-h-[16px] items-center gap-1">
            {capturedPieces.length > 0 && (
              <div className="flex items-center -space-x-1.5">
                {capturedPieces.map((p, idx) => (
                  <div key={`${p}-${idx}`} className="h-3.5 w-3.5">
                    <PieceSvg color={capturedColor} type={p} />
                  </div>
                ))}
              </div>
            )}
            {materialAdvantage > 0 && (
              <span className="text-[11px] font-semibold text-[#bab7b2]">+{materialAdvantage}</span>
            )}
          </div>
        </div>
      </div>

      {accuracy !== undefined && (
        <div
          className={`shrink-0 rounded-[4px] px-2.5 py-1 text-xs font-extrabold tracking-tight ${
            color === 'w'
              ? 'bg-white text-[#262421]'
              : 'bg-[#1b1a18] text-white ring-1 ring-white/15'
          }`}
          title={`${color === 'w' ? 'White' : 'Black'} Accuracy`}
        >
          {accuracy.toFixed(1)}
        </div>
      )}
    </div>
  );
};
